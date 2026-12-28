// Régénère les images de la page d'accueil du site (public/assets/accueil/) à partir de l'app réelle.
//   npm run captures:accueil               → tout
//   npm run captures:accueil -- ile        → les étapes de l'île (jour et nuit)
//   npm run captures:accueil -- journee    → les morceaux de l'app de « Une journée »

import { createServer } from "vite";
import puppeteer from "puppeteer-core";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { demoData } from "./demo-data.mjs";

const OUT = resolve(import.meta.dirname, "../public/assets/accueil");
mkdirSync(OUT, { recursive: true });
const CHROME = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error("Chrome introuvable : définis CHROME_PATH.");

// Les 14 éléments du moins cher au plus cher : c'est l'ordre d'achat montré sur la page.
const ORDER = [
  ["bambou", "0,0"], ["lanterne", "4,4"], ["pin", "5,5"], ["cerisier", "1,5"], ["karesansui", "4,5"], ["potager", "5,4"], ["torii", "1,3"],
  ["the", "4,1"], ["minka", "5,3"], ["cloche", "1,1"], ["sanctuaire", "0,3"], ["pagode", "0,1"], ["chateau", "5,0"], ["bouddha", "0,5"],
];
const island = (n, light) => ({ N: 6, bricks: 0, earned: 0, light, tiles: Object.fromEntries(ORDER.slice(0, n).map(([id, k]) => [k, { id, r: "bouddha sanctuaire pagode torii".includes(id) ? 1 : 0 }])) });

const only = process.argv.slice(2), want = (n) => !only.length || only.includes(n);
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Un navigateur par lot : les lots tournent en même temps sans se gêner.
async function open({ h = 10, m = 42, theme = "light", viewport, patch }) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader", "--hide-scrollbars"] });
  const page = (await browser.pages())[0];
  const now = new Date(); now.setHours(h, m, 0, 0);
  const data = JSON.parse(JSON.stringify(demoData(now)).replaceAll(" — ", " : ")); if (patch) patch(data, now);
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.evaluateOnNewDocument((fake, items, theme) => {
    const Real = Date, t0 = Real.now();
    window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(fake + (Real.now() - t0)); } static now() { return fake + (Real.now() - t0); } };
    // hasard et horloge maîtrisés : d'une étape à l'autre, seul le nouvel élément change
    let s = 7; window.__seed = () => { s = 7; }; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const pn = performance.now.bind(performance); let stop = 0; performance.now = () => stop || pn(); window.__freeze = () => { stop = pn(); };
    localStorage.clear(); for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
    localStorage.setItem("hashprojects_theme_v1", theme); localStorage.setItem("hp_open_app", "1");
  }, now.getTime(), Object.fromEntries(Object.entries(data).map(([k, v]) => [k, JSON.stringify(v)])), theme);
  await page.goto(base + "/app/", { waitUntil: "load", timeout: 60000 });
  return { browser, page };
}

async function ile(light, suffix, viewport) {
  const { browser, page } = await open({ viewport });
  await page.addStyleTag({ content: ".isl-ov:not([hidden]){display:block!important;padding:0!important}.isl-stage{position:absolute!important;inset:0;border-radius:0!important}.isl-side,.isl-chip,.toast{display:none!important}" });
  await page.evaluate((i) => { window.switchModule("focus"); window.islandImport(i); }, island(0, light));
  await wait(1500); await page.click("#isl-card"); await wait(6000);
  await page.evaluate(() => window.__freeze());
  const steps = process.env.ETAPES ? process.env.ETAPES.split(",").map(Number) : [...Array(15).keys()];
  for (const n of steps) {
    await page.evaluate((i) => { window.__seed(); window.islandImport(i); }, island(n, light));
    await wait(1300);
    await page.screenshot({ path: resolve(OUT, `ile-${suffix}-${n}.webp`), type: "webp", quality: 80 });
  }
  await browser.close(); console.log("✓ île", suffix);
}

// Une journée type : des séances à venir le matin, puis chaque module à son heure.
const jour = (data, now) => { const t = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0"); let i = 0;
  const j = [["08:30", "Analyse : intégrales", 90], ["10:30", "Physique : cours ondes", 75], ["14:00", "Algo : projet", 120]], p = data.hashprojects_planner_v1;
  p.sessions = p.sessions.filter((x) => x.date !== t).concat(j.map(([time, name, duration]) => ({ id: "j" + i++, name, date: t, time, duration, status: "planned", doneAt: null, created: i }))); };
// Chaque morceau est photographié à la largeur exacte où la page l'affiche : même taille de texte partout,
// et un fond identique à celui de la page (webp qualité 100 = sans perte, donc sans différence de couleur).
const TAILLES = {
  "": { viewport: { width: 1212, height: 1000, deviceScaleFactor: 2 }, semaine: 1148, taches: 591, moyenne: 404, notes: 404, habitudes: 591, focus: 420 },
  "-tel": { viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, semaine: 358, taches: 318, moyenne: 318, notes: 318, habitudes: 318, focus: 318 },
};
async function journee(theme) {
  await Promise.all(Object.entries(TAILLES).map(async ([ecran, T]) => {
    const suf = ecran + (theme === "dark" ? "-nuit" : ""), tel = !!ecran;
    const { browser, page } = await open({ h: 8, m: 12, theme, patch: jour, viewport: tel ? T.viewport : { ...T.viewport, width: 860 } });
    const photo = async (nom, clip) => { await page.screenshot({ path: resolve(OUT, nom + suf + ".webp"), type: "webp", quality: 100, clip }); console.log(nom + suf, Math.round(clip.width) + "x" + Math.round(clip.height)); };
    const aller = async (m) => { await page.evaluate((m) => { window.switchModule(m); scrollTo(0, 0); }, m); await wait(400); };
    const haut = (sel) => page.$eval(sel, (e) => e.getBoundingClientRect().top + scrollY), bas = (sel) => page.$eval(sel, (e) => e.getBoundingClientRect().bottom + scrollY);
    // écran Aujourd'hui, du haut jusqu'aux chiffres du jour (ou jusqu'à la semaine sur téléphone)
    // en sombre, l'image de l'app est plus claire que le fond de la page (#0f1a14)
    const clair = theme === "dark" && await page.addStyleTag({ content: ":root,html,body{--bg:#18251d!important;--glass:#18251d!important}html,body,.topnav{background:#18251d!important}" });
    await wait(5000); await photo("h-accueil", { x: 0, y: 0, width: tel ? 390 : 860, height: Math.round(await bas(tel ? "#hm-week" : "#hm-stats")) + (tel ? 10 : 20) });
    if (clair) await clair.evaluate((e) => e.remove());
    await page.setViewport({ ...T.viewport, height: 2400 });
    await page.addStyleTag({ content: ".toast,.topnav,.hm-pastebtn,#fo-widget,.fo-modes,#fo-prep{display:none!important}.week .day{min-height:0!important}#plWeekGrid,.weeknav{width:" + T.semaine + "px!important}" });
    // isole un bloc à la largeur voulue, sans cadre ni marge
    const bloc = async (nom, sel, largeur, fin, bord = 0) => {
      await page.$eval(sel, (e, l) => { e.style.cssText += ";width:" + l + "px!important;max-width:none!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;box-sizing:border-box;justify-self:start"; }, largeur);
      await wait(300); const b = await page.$eval(sel, (e) => { const b = e.getBoundingClientRect(); return { x: b.left + scrollX, y: b.top + scrollY, h: b.height }; });
      await photo(nom, { x: b.x - bord, y: b.y, width: largeur + 2 * bord, height: Math.round(fin ? (await fin()) - b.y : b.h) });
    };
    // la semaine est posée sur le vert le plus sombre de la page : même fond, et titres clairs
    const vert = await page.addStyleTag({ content: "html,body{background:#0f1a14!important}" + (theme === "dark" ? ".week .day{background:#1e3a2b!important;--muted:#c3cfc0}.week .sess:not(.pause){background:#2b4c3a!important}" : "") + ".weeknav,.events-row{--bg:#0f1a14;--fg:#f4efe6;--fg2:#e3e4d8;--muted:#c3cfc0;--line:rgba(244,239,230,.28);--surface:transparent;--surface2:transparent;--accent:#f4efe6;--accent-soft:rgba(244,239,230,.16);color:#f4efe6}" });
    await aller("sessions"); await page.evaluate(() => document.querySelectorAll(".week .day button, .week .day form").forEach((e) => { if (/^\+ /.test(e.textContent.trim())) e.remove(); })); await wait(200); const y = await haut(".weeknav"), x = await page.$eval(".weeknav", (e) => e.getBoundingClientRect().left);
    await photo("h-semaine", { x: Math.round(x) - 2, y: Math.round(y), width: T.semaine + 4, height: Math.round((await bas(tel ? ".week .day" : "#plWeekGrid .week")) - y) + 3 });
    await vert.evaluate((e) => e.remove());
    await aller("tasks"); await bloc("j-taches", "#module-tasks main.panel", T.taches, () => page.$$eval("#module-tasks main.panel input[type=checkbox], #module-tasks main.panel li, #module-tasks main.panel .task", (l) => l[Math.min(2, l.length - 1)].getBoundingClientRect().bottom + scrollY - 1));
    await aller("carnet"); await page.addStyleTag({ content: "#module-carnet aside.panel > .hint:last-child{display:none!important}" }); await bloc("j-moyenne", "#module-carnet aside.panel", T.moyenne);
    await aller("notes"); await page.addStyleTag({ content: ".nt-main{background:var(--surface)!important}#notesArea{background:var(--surface)!important;resize:none!important;min-height:0!important;height:" + (tel ? 200 : 354) + "px!important;overflow:hidden!important}" }); await bloc("j-notes", "#notesArea", T.notes);
    await aller("habits"); await bloc("j-habitudes", "#habit-list", T.habitudes, () => page.$$eval("#habit-list > *", (l) => l[Math.min(4, l.length - 1)].getBoundingClientRect().bottom + scrollY - 1));
    await aller("focus"); await page.evaluate(() => window.focusFromSession("j0")); await wait(300); await page.click("#fo-start"); await wait(3500); await page.evaluate(() => document.activeElement.blur());
    await page.addStyleTag({ content: "html,body,#module-focus,.fo-timer{background:#1e3a2b!important}#module-focus{--surface:#1e3a2b;--muted:#c3cfc0}#fo-stop{border-color:rgba(244,239,230,.32)!important}" }); // le vert de l'encadré de la page
    await bloc("j-focus", ".fo-timer", T.focus, () => bas(".fo-controls"), 4);
    await browser.close();
  }));
  console.log("✓ journée", theme);
}

try {
  const jobs = [];
  for (const [nom, light] of [["jour", "morning"], ["nuit", "night"]]) if (want("ile") || only.includes("ile-" + nom)) jobs.push(ile(light, nom, { width: 900, height: 900 }));
  if (want("journee")) jobs.push(journee("light"), journee("dark"));
  await Promise.all(jobs);
} finally { await server.close(); }
process.exit(0);
