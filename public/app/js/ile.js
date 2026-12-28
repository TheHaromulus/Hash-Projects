/* ============================================================================
   ÎLE ZEN — le monde du module Focus.
   Les pomodoros rapportent des briques (1 min = 1 brique, bonus de série et de cycle).
   On les dépense dans l'île : vitrine sous les réglages, éditeur plein écran au clic.
   ============================================================================ */
(function(){
"use strict";
var $ = function(id){ return document.getElementById(id); };
var KEY = "hashprojects_island_v1";
var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
function rnd(a, b){ return a + Math.random() * (b - a); }
function fmt(n){ return Math.floor(n).toLocaleString("fr-FR"); }
function toast(m){ if (window.showToast) window.showToast(m); }

/* ---------- catalogue (prix en briques = minutes de focus) ---------- */
var CAT = [
  { id:"bambou", name:"Bambous", cost:60 }, { id:"lanterne", name:"Lanterne", cost:75 }, { id:"pin", name:"Pin bonsaï", cost:90 },
  { id:"cerisier", name:"Cerisier", cost:120 }, { id:"karesansui", name:"Jardin sec", cost:150 }, { id:"potager", name:"Potager", cost:180 },
  { id:"torii", name:"Torii", cost:240 }, { id:"the", name:"Maison de thé", cost:360 }, { id:"minka", name:"Minka", cost:480 },
  { id:"cloche", name:"Cloche", cost:600 }, { id:"sanctuaire", name:"Sanctuaire", cost:900 }, { id:"pagode", name:"Pagode", cost:1400 },
  { id:"chateau", name:"Château", cost:2200 }, { id:"bouddha", name:"Grand Bouddha", cost:3000 } ];
var BY = {}; CAT.forEach(function(b){ BY[b.id] = b; });
var GROW = { 6:500, 7:900, 8:1400 };   // prix pour agrandir l'île (6×6 → 9×9)

/* ---------- état ---------- */
function norm(d){ d = (d && typeof d === "object") ? d : {};
  var tiles = {}; Object.keys(d.tiles || {}).forEach(function(k){ var v = d.tiles[k]; if (v && BY[v.id]) tiles[k] = { id:v.id, r:+v.r || 0 }; });
  return { N:Math.min(9, Math.max(6, +d.N || 6)), bricks:Math.max(0, +d.bricks || 0), earned:Math.max(0, +d.earned || 0), tiles:tiles,
           light:["auto","morning","golden","night"].indexOf(d.light) >= 0 ? d.light : "auto" }; }
var S;
try { S = JSON.parse(localStorage.getItem(KEY) || "null"); } catch(e) { S = null; }
if (!S) { // reprise des briques gagnées avec l'ancienne île en cubes
  var old = null; try { old = JSON.parse(localStorage.getItem("hashprojects_world_v1") || "null"); } catch(e) {}
  S = norm(old ? { bricks:old.total, earned:old.total } : null);
} else S = norm(S);
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} }

/* ---------- gains : appelé à la fin de chaque pomodoro ---------- */
function streak(){ var h = (window.focusExportState ? window.focusExportState().history : {}) || {}, d = new Date(), n = 0;
  function k(x){ return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"); }
  if (!(h[k(d)] && h[k(d)].n)) d.setDate(d.getDate()-1);
  while (h[k(d)] && h[k(d)].n) { n++; d.setDate(d.getDate()-1); } return n; }
function mult(){ return 1 + 0.1 * Math.min(5, Math.max(0, streak() - 1)); }
window.worldAward = function(min, cycleDone){
  var gain = Math.round(min * mult()) + (cycleDone ? 10 : 0);
  S.bricks += gain; S.earned += gain; save(); labels();
  setTimeout(function(){ toast("+" + gain + " briques pour ton île" + (cycleDone ? " (dont +10 cycle complet)" : "")); }, 900);
};
// persist : true pour un import de fichier. La synchro, elle, a déjà écrit le localStorage
// (réenregistrer ici la ferait renvoyer l'île au serveur).
window.islandImport = function(d, persist){ S = norm(d); if (persist) save(); labels(); if (ready) { rebuildAll(); if (!$("isl-ov").hidden) renderShop(); } };
window.islandExportState = function(){ return JSON.parse(JSON.stringify(S)); };

function labels(){
  var st = streak(), m = mult();
  $("isl-bal").textContent = fmt(S.bricks); $("isl-bal2").textContent = fmt(S.bricks);
  $("isl-earn").textContent = "1 minute de focus = 1 brique" + (st > 1 ? " · série de " + st + " jours : ×" + m.toFixed(1).replace(".", ",") : "") + " · " + fmt(S.earned) + " gagnées au total";
  var g = GROW[S.N]; $("isl-grow").textContent = g ? "Agrandir l'île en " + (S.N+1) + "×" + (S.N+1) + " · " + fmt(g) + " briques" : "Île à sa taille maximale";
  $("isl-grow").disabled = !g;
}

/* ---------- mode lumière (auto = selon l'heure) ---------- */
function lightMode(){ if (S.light !== "auto") return S.light; var h = new Date().getHours(); return h >= 6 && h < 16 ? "morning" : h >= 16 && h < 20 ? "golden" : "night"; }
function skyClass(){ var m = lightMode(); ["isl-card","isl-stage"].forEach(function(id){ var el = $(id); el.classList.toggle("morning", m === "morning"); el.classList.toggle("night", m === "night"); }); }

/* ---------- interface hors 3D (fonctionne même sans réseau) ---------- */
var ready = false, inBig = false, mode = null, selected = null, demoArm = false;
$("isl-card").addEventListener("click", openIsland);
$("isl-close").addEventListener("click", closeIsland);
document.addEventListener("keydown", function(e){
  if (e.key !== "Escape" || $("isl-ov").hidden) return;
  if (mode || selected) { mode = null; selected = null; overview(); renderShop(); renderChip(); return; }
  closeIsland(); });
function openIsland(){
  if (!window.THREE) { toast("L'île a besoin d'internet pour s'afficher"); return; }
  $("isl-ov").hidden = false; document.body.style.overflow = "hidden"; init(); inBig = true; mount(); startIntro(); renderShop(); renderChip(); labels(); skyClass();
  setTimeout(function(){ $("isl-close").focus(); }, 30); }
function closeIsland(){ $("isl-ov").hidden = true; document.body.style.overflow = ""; inBig = false; intro = null; mode = null; selected = null; renderChip(); if (ready) mount(); }
$("isl-grow").addEventListener("click", function(){ var g = GROW[S.N]; if (!g) return;
  if (S.bricks < g) { toast("Il te manque " + fmt(g - S.bricks) + " briques"); return; }
  S.bricks -= g; S.N++; save(); near = true; overview(); buildIsland(); relocate(); syncSheep(); labels(); renderShop(); toast("Ton île passe à " + S.N + "×" + S.N); });
(function(){ var box = $("isl-light"); [["auto","Auto"],["morning","Matin"],["golden","Golden"],["night","Nuit"]].forEach(function(o){
  var b = document.createElement("button"); b.type = "button"; b.dataset.v = o[0]; b.textContent = o[1]; b.onclick = function(){ S.light = o[0]; save(); applyLight(); }; box.appendChild(b); }); })();
function applyLight(){ document.querySelectorAll("#isl-light button").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.v === S.light)); }); skyClass(); if (ready) setMode(lightMode()); }
labels(); applyLight();
if (!window.THREE) $("isl-mini").innerHTML = '<span class="isl-off">L\'île s\'affiche quand tu es connecté à internet. Tes briques sont bien comptées.</span>';

/* ============================================================================
   3D (Three.js) — initialisée la première fois que le module Focus s'affiche
   ============================================================================ */
var renderer, scene, camera, controls, hemi, sun, sc, clock, cur, tgt = {}, PRE, C;
var island = null, placed = {}, clouds = [], koi = [], drifters = [], cranes = [], sheep = [], petals = [], puffs = [], flies = [];
var river = {}, riverPath = [], bridgeKey = null, lip = null, fall = null, bank = null, marker, ring;
var M, mesh, prism, hip, windowMat, shojiMat, lampMat, waterMat, bedMat, softTex, makers, mistCol, white, tmp, ray, ndc, plane, hit;
var miniAngle = .8, visibleMini = false;
// couche « cinéma » : ciel peint, rayons, poussières, reflets, halos, ombres de contact, étalonnage final
var sky, cloudMat, shafts = [], motes = null, glints = [], haloMat, shadowMat, shadowGeo, decorG = null, fillL, post = null, intro = null, lastTouch = -99;

/* ---------- bruit déterministe (relief, couleurs, décor qui ne saute pas d'un rendu à l'autre) ---------- */
function hash3(x, y, z){ var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, z){ var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  function L(a, b, t){ return a + (b - a) * t; }
  return L(L(L(hash3(X,Y,Z), hash3(X+1,Y,Z), fx), L(hash3(X,Y+1,Z), hash3(X+1,Y+1,Z), fx), fy),
           L(L(hash3(X,Y,Z+1), hash3(X+1,Y,Z+1), fx), L(hash3(X,Y+1,Z+1), hash3(X+1,Y+1,Z+1), fx), fy), fz); }
function seeded(seed){ var s = seed >>> 0 || 1; return function(a, b){ s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  var r = ((t ^ t >>> 14) >>> 0) / 4294967296; return a + r * (b - a); }; }
function canvasTex(w, h, paint){ var c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h);
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1; return t; }

function init(){
  if (ready || !window.THREE) return; ready = true;
  C = function(hex){ return new THREE.Color(hex).convertSRGBToLinear(); };
  renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(C(0xf0b487), 17, 38);
  camera = new THREE.PerspectiveCamera(27, 1, .1, 200); camera.position.set(10, 7.6, 10.5);
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false; controls.minDistance = 3.4; controls.maxDistance = 52;
  controls.maxPolarAngle = 1.36; controls.target.set(0, -.2, 0); controls.enabled = false;
  hemi = new THREE.HemisphereLight(C(0xffcf9a), C(0x5a3a2c), .6); scene.add(hemi);
  sun = new THREE.DirectionalLight(C(0xffa75a), 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  sc = sun.shadow.camera; sc.near = .5; sc.far = 50; scene.add(sun); scene.add(sun.target);
  clock = new THREE.Clock(); mistCol = new THREE.Color(); white = new THREE.Color(1,1,1); tmp = new THREE.Vector3();
  fillL = new THREE.DirectionalLight(C(0x9db4ff), .2); scene.add(fillL);   // contre-jour froid : détache les volumes à l'ombre
  // ciel (couleurs écran, sRGB) : zénith, horizon, dessous ; rayons de soleil et teinte des nuages
  PRE = {
    morning:{ sun:[6,10,5],   sunC:0xfff0d6, sunI:1.45, hs:0xc4d8ff, hg:0x5f6640, hi:.5, exp:.92, fog:0xdcebf3, fall:0xeaf7ff, night:0,
              skyT:0x5fa3d8, skyH:0xcfe5ee, skyB:0xe9efe6, shaft:.015, cloud:0xffffff },
    golden: { sun:[8,4.3,-4.6], sunC:0xffb27a, sunI:2.35, hs:0xb4bfee, hg:0x6a5040, hi:.72, exp:1.06, fog:0xf0b487, fall:0xffe2c2, night:.12,
              skyT:0x7282ba, skyH:0xf6bd92, skyB:0xf7dcc0, shaft:.05, cloud:0xfff1e4 },
    night:  { sun:[-6,9,4],   sunC:0xc3cdf2, sunI:.62,  hs:0x6b7cab, hg:0x2c3040, hi:.55, exp:1.0,  fog:0x1b2446, fall:0xa7bbef, night:1,
              skyT:0x070d1c, skyH:0x223152, skyB:0x1a2844, shaft:0, cloud:0x4c5f80 } };
  var p0 = PRE[lightMode()];
  cur = { sun:new THREE.Vector3().fromArray(p0.sun), sunC:C(p0.sunC), sunI:p0.sunI, hs:C(p0.hs), hg:C(p0.hg), hi:p0.hi, exp:p0.exp, fog:C(p0.fog), fall:C(p0.fall), night:p0.night,
          skyT:new THREE.Color(p0.skyT), skyH:new THREE.Color(p0.skyH), skyB:new THREE.Color(p0.skyB), shaft:p0.shaft, cloud:C(p0.cloud) };
  setMode(lightMode());
  materials(); makers = buildMakers(); makeSky(); makePost();
  marker = new THREE.Mesh(new THREE.RingGeometry(.4, .47, 4, 1).rotateZ(Math.PI/4).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:C(0x6fcf6a), transparent:true, opacity:.9, depthTest:false }));
  marker.renderOrder = 9; marker.visible = false; scene.add(marker);
  ring = new THREE.Mesh(new THREE.RingGeometry(.44, .5, 4, 1).rotateZ(Math.PI/4).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:C(0xffffff), transparent:true, opacity:.9, depthTest:false }));
  ring.renderOrder = 9; ring.visible = false; scene.add(ring);
  ray = new THREE.Raycaster(); ndc = new THREE.Vector2(); plane = new THREE.Plane(new THREE.Vector3(0,1,0), 0); hit = new THREE.Vector3();
  buildIsland(); relocate(); makeCranes(); makeFlies(); makeShafts(); makeMotes(); rebuildAll(); pointer();
  if (window.ResizeObserver) { var ro = new ResizeObserver(resize); ro.observe($("isl-card")); ro.observe($("isl-big")); } window.addEventListener("resize", resize);
  if (window.IntersectionObserver) new IntersectionObserver(function(es){ visibleMini = es[0].isIntersecting; }).observe($("isl-card")); else visibleMini = true;
  mount(); requestAnimationFrame(frame);
}
function setMode(m){ var p = PRE[m];
  tgt = { sun:new THREE.Vector3().fromArray(p.sun), sunC:C(p.sunC), sunI:p.sunI, hs:C(p.hs), hg:C(p.hg), hi:p.hi, exp:p.exp, fog:C(p.fog), fall:C(p.fall), night:p.night,
          skyT:new THREE.Color(p.skyT), skyH:new THREE.Color(p.skyH), skyB:new THREE.Color(p.skyB), shaft:p.shaft, cloud:C(p.cloud) }; }
function mount(){ if (!ready) return; wakeHome(4000); var host = inBig ? $("isl-big") : $("isl-mini"); if (renderer.domElement.parentNode !== host) host.appendChild(renderer.domElement);
  controls.enabled = inBig; if (!inBig) { marker.visible = false; ring.visible = false; } resize();
  if (inBig) { camera.position.setLength(camDist()); controls.update(); } }
// entrée en scène : la caméra descend du ciel en tournant et se pose sur l'île (on peut l'interrompre d'un clic)
function startIntro(){ if (!ready) return; lastTouch = clock.elapsedTime; if (reduce) return;
  var to = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); to.radius = camDist(); to.phi = 1.12;
  var from = new THREE.Spherical(to.radius * 1.4, .5, to.theta - 1.1);
  intro = { t0:clock.elapsedTime, from:from, to:to, tFrom:new THREE.Vector3(0, -1.6, 0), tTo:new THREE.Vector3(0, -.7, 0) }; controls.enabled = false; }
function stepIntro(t){ var u = Math.min(1, (t - intro.t0) / 3.2), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, s = new THREE.Spherical(
    intro.from.radius + (intro.to.radius - intro.from.radius) * e, intro.from.phi + (intro.to.phi - intro.from.phi) * e, intro.from.theta + (intro.to.theta - intro.from.theta) * e);
  controls.target.lerpVectors(intro.tFrom, intro.tTo, e); camera.position.setFromSpherical(s).add(controls.target); camera.lookAt(controls.target);
  if (u >= 1) endIntro(); }
function stepGlide(dt){ var a = reduce ? 1 : 1 - Math.exp(-3.6 * dt), v = camera.position.clone().sub(controls.target), s = new THREE.Spherical().setFromVector3(v); s.radius += (glide.r - s.radius) * a; s.phi += (1.17 - s.phi) * a;
  controls.target.lerp(glide.t, a); camera.position.setFromSpherical(s).add(controls.target); if (Math.abs(s.radius - glide.r) < .02 && controls.target.distanceTo(glide.t) < .01) glide = null; }
function endIntro(){ intro = null; lastTouch = clock.elapsedTime; if (inBig) { controls.enabled = true; controls.update(); } }
// recul de la caméra : plus loin sur un écran étroit pour que l'île entière reste visible
function camDist(){ return (13 + S.N * 1.08) * Math.max(1, 1.28 / (camera.aspect || 1)); }
var homeUntil = 0; function wakeHome(ms){ homeUntil = Math.max(homeUntil, performance.now() + ms); }
function resize(){ if (!ready) return; wakeHome(1500); var host = renderer.domElement.parentNode; if (!host) return; var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix();
  if (post) { var pr = renderer.getPixelRatio(); post.rt.setSize(Math.round(w * pr), Math.round(h * pr)); post.mat.uniforms.res.value.set(w * pr, h * pr); var bw = Math.max(2, Math.round(w * pr / 4)), bh = Math.max(2, Math.round(h * pr / 4)); post.b1.setSize(bw, bh); post.b2.setSize(bw, bh); post.bs = [1 / bw, 1 / bh]; } }

/* ---------- ciel peint (dôme) : dégradé, halo du soleil ou de la lune, étoiles ---------- */
function makeSky(){
  sky = new THREE.Mesh(new THREE.SphereGeometry(90, 40, 20), new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, fog:false,
    uniforms:{ top:{ value:cur.skyT.clone() }, hor:{ value:cur.skyH.clone() }, bot:{ value:cur.skyB.clone() }, sunDir:{ value:new THREE.Vector3(0,1,0) },
               sunCol:{ value:new THREE.Color(1,1,1) }, night:{ value:0 }, time:{ value:0 } },
    vertexShader:"varying vec3 vDir; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader:[
      "uniform vec3 top, hor, bot, sunCol; uniform vec3 sunDir; uniform float night, time; varying vec3 vDir;",
      "float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }",
      "void main(){ vec3 d = normalize(vDir); float y = d.y;",
      "  float yy = y + 0.36;",
      "  vec3 c = yy > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 0.5, yy), 0.8)) : mix(hor, bot, smoothstep(0.0, -0.4, yy));",
      "  float s = max(dot(d, normalize(sunDir)), 0.0);",
      "  c += sunCol * (pow(s, 5.0) * 0.2 + pow(s, 48.0) * 0.32 + smoothstep(0.9982, 0.9992, s) * 0.55);",
      "  vec3 g = floor(d * 210.0); float st = h3(g);",
      "  c += step(0.992, st) * smoothstep(0.02, 0.35, y) * night * (0.55 + 0.45 * sin(time * 2.0 + st * 80.0));",
      "  gl_FragColor = vec4(c, 1.0); }"].join("\n") }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
}

/* ---------- étalonnage final : contraste doux, ombres froides et lumières chaudes, vignette, grain ---------- */
function makePost(){
  try {
    var gl2 = renderer.capabilities.isWebGL2, RT = gl2 && THREE.WebGLMultisampleRenderTarget ? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget;
    var rt = new RT(4, 4, { encoding:THREE.sRGBEncoding }); rt.texture.encoding = THREE.sRGBEncoding; if (gl2) rt.samples = 4;
    var mat = new THREE.ShaderMaterial({ depthTest:false, depthWrite:false,
      uniforms:{ tex:{ value:rt.texture }, res:{ value:new THREE.Vector2(4, 4) }, time:{ value:0 }, night:{ value:0 } },
      vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader:[
        "uniform sampler2D tex, blur; uniform vec2 res; uniform float time, night, dof; varying vec2 vUv;",
        "void main(){ vec3 c = texture2D(tex, vUv).rgb, bl = texture2D(blur, vUv).rgb;",
        "  float f = abs(vUv.y - 0.5); c = mix(c, bl, smoothstep(0.30, 0.54, f) * 0.6 * dof);",                 // flou de maquette, haut et bas
        "  vec3 hot = max(bl - mix(0.80, 0.34, night), 0.0); c += hot * mix(0.35, 0.95, night);",                 // halo des hautes lumières
        "  c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);",                                   // contraste en S, léger
        "  float l = dot(c, vec3(0.299, 0.587, 0.114));",
        "  c += mix(vec3(-0.006, 0.0, 0.018), vec3(0.016, 0.006, -0.012), smoothstep(0.15, 0.85, l)) * (1.0 - night * 0.6);",
        "  vec2 q = vUv - 0.5; q.x *= res.x / res.y * 0.82; float v = smoothstep(0.92, 0.28, length(q));",
        "  c *= mix(0.74 - night * 0.08, 1.0, v);",                                           // vignette
        "  c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))), night * 0.24);",
        "  float g = fract(sin(dot(floor(vUv * res) + fract(time) * 97.0, vec2(12.9898, 78.233))) * 43758.5453);",
        "  c += (g - 0.5) * 0.022;",                                                         // grain de pellicule
        "  gl_FragColor = vec4(c, 1.0); }"].join("\n") });
    var sc2 = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; sc2.add(quad);
    var b1 = new THREE.WebGLRenderTarget(4, 4), b2 = new THREE.WebGLRenderTarget(4, 4), bm = new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:{ tex:{ value:null }, dir:{ value:new THREE.Vector2() } }, vertexShader:mat.vertexShader,
      fragmentShader:"uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv; void main(){ vec3 c = texture2D(tex, vUv).rgb * 0.227; c += (texture2D(tex, vUv + dir * 1.385).rgb + texture2D(tex, vUv - dir * 1.385).rgb) * 0.316; c += (texture2D(tex, vUv + dir * 3.231).rgb + texture2D(tex, vUv - dir * 3.231).rgb) * 0.0705; gl_FragColor = vec4(c, 1.0); }" });
    mat.uniforms.blur = { value:b1.texture }; mat.uniforms.dof = { value:1 };
    post = { rt:rt, mat:mat, scene:sc2, quad:quad, b1:b1, b2:b2, bm:bm, cam:new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  } catch(e) { post = null; }
}

/* ---------- matières et formes ---------- */
function materials(){
  var cache = {};
  function lin(m){ m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); return m; }
  M = function(c, o){ var k = c + JSON.stringify(o || {}); if (!cache[k]) cache[k] = lin(new THREE.MeshStandardMaterial(Object.assign({ color:c, roughness:.85, metalness:0, flatShading:true }, o || {}))); return cache[k]; };
  windowMat = lin(new THREE.MeshStandardMaterial({ color:0xd9cdb2, roughness:.6, emissive:0xffb35c, emissiveIntensity:0 }));
  shojiMat = lin(new THREE.MeshStandardMaterial({ color:0xf4ecda, roughness:.9, emissive:0xffb35c, emissiveIntensity:0, flatShading:true }));
  lampMat = lin(new THREE.MeshStandardMaterial({ color:0xfff0c4, emissive:0xffc061, emissiveIntensity:.25 }));
  waterMat = lin(new THREE.MeshStandardMaterial({ color:0x4f9fbd, roughness:.12, metalness:.1, transparent:true, opacity:.9, emissive:0x2c7896, emissiveIntensity:.18 }));
  bedMat = lin(new THREE.MeshStandardMaterial({ color:0xb7aa8c, roughness:1, flatShading:true }));
  mesh = function(g, m, x, y, z){ var e = new THREE.Mesh(g, m); e.position.set(x || 0, y || 0, z || 0); e.castShadow = true; e.receiveShadow = true; return e; };
  prism = function(w, h, d, m){ var s = new THREE.Shape(); s.moveTo(-w/2, 0); s.lineTo(w/2, 0); s.lineTo(0, h); s.lineTo(-w/2, 0);
    var g = new THREE.ExtrudeGeometry(s, { depth:d, bevelEnabled:false }); g.translate(0, 0, -d/2); return mesh(g, m); };
  hip = function(w, d, h, c){ var g = new THREE.ConeGeometry(Math.SQRT1_2, h, 4, 1); g.rotateY(Math.PI/4); g.scale(w, 1, d); return mesh(g, M(c)); };
  softTex = (function(){ var c = document.createElement("canvas"); c.width = c.height = 64; var x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.45, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c); })();
  poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI/2); poolMat = new THREE.MeshBasicMaterial({ map:softTex, color:C(0xff8a35), transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });   // lueur chaude au sol, la nuit
  haloMat = new THREE.SpriteMaterial({ map:softTex, color:C(0xffb766), transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  shadowMat = new THREE.MeshBasicMaterial({ map:softTex, color:0x1d130c, transparent:true, opacity:.2, depthWrite:false, fog:false });
  shadowGeo = new THREE.PlaneGeometry(1.08, 1.08).rotateX(-Math.PI/2);
}
/* ---------- outils des bâtiments ---------- */
// Fusionne toutes les pièces fixes d'un bâtiment en un objet par matière (bien plus léger à afficher).
// Les parties animées (userData.live) restent à part.
var vcMats = {};
function tinted(m){ if (m.vertexColors) return m; if (m === windowMat || m === shojiMat || m === lampMat || m === waterMat) return null; if (!vcMats[m.uuid]) { var c = m.clone(); c.vertexColors = true; vcMats[m.uuid] = c; } return vcMats[m.uuid]; }
function bakeRaw(g){ return bake(g, true); }
function bake(g, raw){ g.updateMatrixWorld(true); var inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), buckets = {}, order = [];
  g.traverse(function(o){ if (o === g || !o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.live) return;
    for (var p = o.parent; p && p !== g; p = p.parent) if (p.userData.live) return;
    var k = o.material.uuid + (o.castShadow ? "s" : "n"); if (!buckets[k]) { buckets[k] = { m:o.material, cast:o.castShadow, list:[] }; order.push(k); } buckets[k].list.push(o); });
  var piece = 0; order.forEach(function(k){ var b = buckets[k], pos = [], nor = [], uv = [], col = [], mtx = new THREE.Matrix4(), tm = tinted(b.m);
    b.list.forEach(function(o){ var gg = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); gg.applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld));
      var P = gg.attributes.position, Nn = gg.attributes.normal, U = gg.attributes.uv, K = gg.attributes.color, j = K ? 1 : .92 + hash3(piece++, 3, 7) * .16;
      for (var i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); if (Nn) nor.push(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); else nor.push(0, 1, 0); if (U) uv.push(U.getX(i), U.getY(i)); else uv.push(0, 0);
        var ao = raw ? 1 : .68 + .32 * clamp01((P.getY(i) + .01) / .2); if (K) col.push(K.getX(i) * ao, K.getY(i) * ao, K.getZ(i) * ao); else col.push(j * ao, j * ao, j * ao * .99); }
      o.parent.remove(o); });
    var mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); mg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (tm) mg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    var m = new THREE.Mesh(mg, tm || b.m); if (b.m.userData.depth) m.customDepthMaterial = b.m.userData.depth; m.castShadow = b.cast; m.receiveShadow = true; g.add(m); });
  return g; }
// textures de toit : tuiles en rangées, ou chaume en mèches
var roofTex = {};
function getRoofTex(kind){ if (roofTex[kind]) return roofTex[kind];
  var t = canvasTex(64, 64, function(x, w, h){ var R = seeded(kind === "thatch" ? 3 : 9); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
    if (kind === "thatch") { for (var i = 0; i < 140; i++) { x.strokeStyle = "rgba(" + (R(0,1) < .5 ? "60,40,20," + R(.12,.3).toFixed(2) : "255,240,200," + R(.15,.35).toFixed(2)) + ")";
        x.lineWidth = R(.6, 1.6); var px = R(0, w); x.beginPath(); x.moveTo(px, 0); x.lineTo(px + R(-2, 2), h); x.stroke(); }
      for (var r = 0; r < 4; r++) { x.fillStyle = "rgba(60,40,20,.18)"; x.fillRect(0, r * 16 + 14, w, 2); } }
    else { for (var c = 0; c < 4; c++) { x.fillStyle = "rgba(0,0,0,.24)"; x.fillRect(0, c * 16 + 13, w, 3); x.fillStyle = "rgba(255,255,255,.5)"; x.fillRect(0, c * 16, w, 1); }
      for (var v = 0; v < 8; v++) { x.fillStyle = "rgba(0,0,0,.2)"; x.fillRect(v * 8 + 6, 0, 2, h); x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(v * 8, 0, 1, h); } } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; roofTex[kind] = t; return t; }
var roofMats = {};
function roofMat(c, thatch){ var k = c + (thatch ? "t" : "r"); if (!roofMats[k]) roofMats[k] = new THREE.MeshStandardMaterial({ color:new THREE.Color(c).convertSRGBToLinear(), map:getRoofTex(thatch ? "thatch" : "tile"),
  roughness:thatch ? 1 : .72, flatShading:true, side:THREE.DoubleSide }); return roofMats[k]; }
// Toit japonais : versants concaves (plats aux avant-toits, raides au sommet), coins relevés, faîtage, arêtes, dessous en bois.
// o : lift (coins relevés), ridge (longueur du faîtage, 0 = pyramide), pw (courbure), th (épaisseur), thatch (chaume), trim, under
function roofJ(w, d, h, col, o){ o = o || {}; var g = new THREE.Group(), thatch = !!o.thatch, lift = o.lift != null ? o.lift : (thatch ? 0 : .06), ridge = o.ridge || 0,
    pw = o.pw || (thatch ? 1.12 : 1.75), th = o.th || (thatch ? .08 : .03), SEG = 8, RG = 7, trim = M(o.trim || (thatch ? 0x6e5434 : 0x30353b), { side:THREE.DoubleSide });
  function P(t, a, dy){ var s = Math.floor(t) % 4, f = t - Math.floor(t), x, z;
    if (s === 0) { x = 1; z = -1 + 2*f; } else if (s === 1) { x = 1 - 2*f; z = 1; } else if (s === 2) { x = -1; z = 1 - 2*f; } else { x = -1 + 2*f; z = -1; }
    var hx = w/2 * ((1 - a) + a * ridge), hz = d/2 * (1 - a), c = Math.pow(Math.abs(x * z), 4);
    return new THREE.Vector3(x * hx, h * Math.pow(a, pw) + lift * c * (1 - a) * (1 - a) + (dy || 0), z * hz); }
  function geo(quads){ var pos = [], uv = []; quads.forEach(function(q){ [0,1,2,0,2,3].forEach(function(i){ pos.push(q.v[i].x, q.v[i].y, q.v[i].z); uv.push(q.u[i][0], q.u[i][1]); }); });
    var bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); bg.computeVertexNormals(); return bg; }
  function surf(dy){ var q = [], us = (w + d) * (thatch ? 3 : 2.6), vs = thatch ? 2.2 : 2.4;
    for (var i = 0; i < 4 * SEG; i++) for (var j = 0; j < RG; j++) { var t0 = i/SEG, t1 = (i+1)/SEG, a0 = j/RG, a1 = (j+1)/RG;
      q.push({ v:[P(t0,a0,dy), P(t1,a0,dy), P(t1,a1,dy), P(t0,a1,dy)], u:[[t0*us,a0*vs],[t1*us,a0*vs],[t1*us,a1*vs],[t0*us,a1*vs]] }); } return geo(q); }
  var topS = mesh(surf(0), roofMat(col, thatch)); topS.castShadow = false; g.add(topS);   // le dessous porte l'ombre : pas de moirage sur les tuiles
  g.add(mesh(surf(-th), M(o.under || 0x3d2d24, { side:THREE.DoubleSide })));
  var sk = []; for (var i = 0; i < 4 * SEG; i++) { var t0 = i/SEG, t1 = (i+1)/SEG; sk.push({ v:[P(t0,0,0), P(t1,0,0), P(t1,0,-th), P(t0,0,-th)], u:[[0,0],[1,0],[1,1],[0,1]] }); }
  g.add(mesh(geo(sk), trim));
  if (!thatch) { for (var k = 0; k < 4; k++) { var pts = []; for (var a = 0; a <= 6; a++) pts.push(P(k, a/6, .012));
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .011 + w * .006, 5, false), trim)); } }
  if (ridge > 0) { var rl = ridge * w, rt = thatch ? .07 : .035;
    g.add(mesh(new THREE.BoxGeometry(rl + .04, rt, thatch ? .13 : .045), trim, 0, h + rt/2 - .005, 0));
    if (!thatch) [-1, 1].forEach(function(s){ g.add(mesh(new THREE.BoxGeometry(.035, .07, .06), trim, s * (rl/2 + .02), h + .03, 0)); }); }
  else g.add(mesh(new THREE.CylinderGeometry(.018, .028, .05, 6), trim, 0, h + .015, 0));
  return g; }

function lampion(g, x, y, z, r){ var b = mesh(new THREE.SphereGeometry(r, 10, 7), lampMat, x, y, z); b.scale.y = 1.25; g.add(b); [-1, 1].forEach(function(s){ g.add(mesh(new THREE.CylinderGeometry(r * .5, r * .5, r * .22, 8), M(0x2b2220), x, y + s * r * 1.22, z)); }); g.add(mesh(new THREE.CylinderGeometry(.003, .003, r * 1.6, 4), M(0x2b2220), x, y + r * 2, z)); }
function buildMakers(){
  var ROOF = 0x66707b, RED = 0xc2402c, WOOD = 0x7d5638, DARKWOOD = 0x3d2d24, STONE = 0xb7b0a3, STONE2 = 0x989184, PLASTER = 0xf1ece0, STRAW = 0xd8c387;
  var gold = M(0xd8b24a, { metalness:.6, roughness:.35 }), dark = M(DARKWOOD), red = M(RED);
  // petits constructeurs : boîte / cylindre posés sur le sol (y = bas), boule, tube effilé, corde, papiers sacrés
  function B(g, w, h, d, m, x, y, z){ var e = mesh(new THREE.BoxGeometry(w, h, d), m, x || 0, (y || 0) + h/2, z || 0); g.add(e); return e; }
  function Cy(g, rt, rb, h, seg, m, x, y, z){ var e = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x || 0, (y || 0) + h/2, z || 0); g.add(e); return e; }
  function Sp(g, r, det, m, x, y, z, sx, sy, sz){ var e = mesh(new THREE.IcosahedronGeometry(r, det), m, x, y, z); e.scale.set(sx || 1, sy || 1, sz || 1); g.add(e); return e; }
  function Tt(g, pts, r0, r1, m, seg){ seg = seg || 12; var c = new THREE.CatmullRomCurve3(pts.map(function(p){ return new THREE.Vector3(p[0], p[1], p[2]); })),
      tg = new THREE.TubeGeometry(c, seg, r0, 6, false), P = tg.attributes.position, ctr = new THREE.Vector3(), v = new THREE.Vector3();
    for (var i = 0; i <= seg; i++) { c.getPointAt(i / seg, ctr); var f = 1 + (r1 / r0 - 1) * (i / seg);
      for (var j = 0; j <= 6; j++) { var ix = i * 7 + j; v.fromBufferAttribute(P, ix).sub(ctr).multiplyScalar(f).add(ctr); P.setXYZ(ix, v.x, v.y, v.z); } }
    tg.computeVertexNormals(); var e = mesh(tg, m); g.add(e); return e; }
  function rope(g, x0, x1, y, z, sag, r, m){ var pts = []; for (var i = 0; i <= 8; i++) { var u = i/8; pts.push([x0 + (x1 - x0) * u, y - Math.sin(u * Math.PI) * sag, z]); }
    return Tt(g, pts, r, r, m || M(STRAW), 14); }
  function shide(g, x, y, z){ var p = M(0xfbf8f0); for (var i = 0; i < 3; i++) B(g, .022, .028, .004, p, x + (i % 2 ? .012 : 0), y - (i + 1) * .028, z); }
  function stones(g, list){ list.forEach(function(s){ var e = mesh(new THREE.CylinderGeometry(s[2], s[2] * 1.12, .022, 7), M(STONE2), s[0], .011, s[1]); e.rotation.y = s[0] * 7; g.add(e); }); }
  function moss(){}   // la mousse en disque est remplacée par l'herbe du pré
  return {
  // Bosquet de bambous : tiges à nœuds, gaines, feuilles en lames, pousses et mousse au pied
  bambou:function(){ var g = new THREE.Group(), st = []; moss(g, .37);
    [[.2,.18,.05],[-.24,-.12,.04],[.05,-.27,.035]].forEach(function(p){ Sp(g, p[2], 0, M(0x8d877d), p[0], .015, p[1], 1.2, .6, 1); });
    for (var i = 0; i < 7; i++) { var h = rnd(.8, 1.3), s = new THREE.Group(); s.position.set(rnd(-.24,.24), 0, rnd(-.24,.24));
      Cy(s, .022, .03, h, 6, M(0x8bbb5c)); Cy(s, .034, .037, .07, 6, M(0xa8995a));
      for (var y = .16; y < h - .05; y += .17) Cy(s, .032, .032, .016, 6, M(0x5f8f42), 0, y, 0);
      for (var l = 0; l < 6; l++) { var bl = new THREE.ConeGeometry(.016, .17, 3); bl.translate(0, .085, 0); bl.scale(1, 1, .28);
        var lf = mesh(bl, M(l % 2 ? 0x6fa84d : 0x82b85a), 0, h * .5 + l * h * .085, 0); lf.rotation.set(0, rnd(0, 6), (l % 2 ? 1 : -1) * rnd(1.05, 1.4)); s.add(lf); }
      foliage(s, "leaf", [[.03, h * .62, .02, .1, .09, .1], [-.03, h * .8, 0, .13, .1, .13], [.01, h * .98, 0, .09, .1, .09]], [0x4f7f37, 0x86b655, 0xc2d880], 11, .05);
      bake(s); s.userData.live = true; s.userData.ph = rnd(0, 6); st.push(s); g.add(s); }
    [[.28,-.05],[-.1,.3]].forEach(function(p){ g.add(mesh(new THREE.ConeGeometry(.024, .13, 5), M(0x9a8a4a), p[0], .065, p[1])); });
    g.userData.tick = function(t){ st.forEach(function(s){ s.rotation.z = Math.sin(t*1.2 + s.userData.ph) * .045; s.rotation.x = Math.cos(t + s.userData.ph) * .03; }); }; return bake(g); },
  // Pin taillé : tronc tordu effilé, branches, plateaux d'aiguilles, béquille de soutien, rocher
  pin:function(){ var g = new THREE.Group(), bark = M(0x6b4a33); moss(g, .3);
    g.add(mesh(new THREE.ConeGeometry(.12, .12, 7), bark, 0, .06, 0));
    Tt(g, [[0,0,0],[.07,.2,.02],[-.03,.42,0],[.06,.62,-.03],[0,.84,0]], .068, .022, bark, 16);
    Tt(g, [[0,.45,0],[-.15,.52,.02],[-.31,.55,.04]], .032, .012, bark, 8); Tt(g, [[.05,.58,-.02],[.2,.63,.02],[.33,.63,.06]], .028, .01, bark, 8);
    Tt(g, [[0,.72,0],[-.08,.81,-.1],[-.12,.86,-.16]], .02, .008, bark, 8); Tt(g, [[.03,.3,0],[.15,.33,.1],[.23,.35,.19]], .026, .01, bark, 8);
    [[-.31,.59,.04,.19],[.33,.67,.06,.17],[-.12,.9,-.16,.14],[.0,.93,.01,.19],[.23,.39,.19,.14]].forEach(function(p){
      foliage(g, "needle", [[p[0], p[1] + .02, p[2], p[3] * 1.3, p[3] * .42, p[3] * 1.15]], [0x1f3f2b, 0x3f6b3a, 0x86a552], 74, .05); });
    Cy(g, .009, .009, .55, 5, M(0xb89a6a), -.3, 0, .04); B(g, .06, .012, .012, M(0xb89a6a), -.3, .53, .04);
    Sp(g, .09, 0, M(0x8d877d), .2, .04, -.15, 1.2, .6, 1); return bake(g); },
  // Cerisier : tronc et branches effilés, grappes de fleurs de plusieurs roses, tapis et pétales au sol
  cerisier:function(){ var g = new THREE.Group(), bark = M(0x4e3427), pinks = [0xf3b3c7, 0xf8cad7, 0xec9ab5, 0xfbe0e8];
    Tt(g, [[0,0,0],[.04,.25,0],[-.02,.48,.02],[.02,.6,0]], .07, .035, bark, 12);
    [[.28,.78,.05],[-.26,.8,.08],[.06,.82,-.26],[-.04,1.0,.02],[.1,.9,.25]].forEach(function(e, i){
      Tt(g, [[0,.5,0],[e[0]*.5, (e[1] + .5) / 2 + .04, e[2]*.5],[e[0], e[1], e[2]]], .03, .01, bark, 8);
      foliage(g, "petal", [[e[0], e[1] + .02, e[2], .2, .13, .2], [e[0] * .55, e[1] + .07, e[2] * .55, .17, .12, .17]], [0xb8587a, 0xf09ab4, 0xffdbe4], 60, .036); });
    for (var p = 0; p < 70; p++) { var a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * .5, pe = mesh(new THREE.CircleGeometry(rnd(.01, .019), 5).rotateX(-Math.PI/2), M(p % 3 ? 0xf6c3d2 : 0xfbe3ea), Math.cos(a) * r, .012, Math.sin(a) * r); pe.castShadow = false; g.add(pe); }
    bake(g); g.userData.cherry = true; return g; },
  // Lanterne de pierre : socle, fût bagué, plateau, foyer lumineux à six montants, chapeau aux coins enroulés, joyau, mousse
  lanterne:function(){ var g = new THREE.Group(), st = M(STONE), st2 = M(STONE2), ms = M(0x6f9a4a);
    Cy(g, .17, .2, .05, 6, st2); Cy(g, .12, .15, .05, 6, st, 0, .05, 0); Cy(g, .05, .06, .26, 8, st, 0, .1, 0); Cy(g, .066, .066, .025, 8, st2, 0, .21, 0);
    Cy(g, .15, .11, .055, 6, st2, 0, .36, 0); Cy(g, .07, .07, .12, 6, lampMat, 0, .415, 0);
    for (var k = 0; k < 6; k++) { var a = k/6 * Math.PI * 2 + Math.PI/6; B(g, .024, .12, .024, st, Math.sin(a) * .1, .415, Math.cos(a) * .1); }
    Cy(g, .125, .125, .02, 6, st2, 0, .535, 0); g.add(mesh(new THREE.ConeGeometry(.25, .13, 6), st, 0, .62, 0));
    for (var c = 0; c < 6; c++) { var b = c/6 * Math.PI * 2; Sp(g, .022, 0, st, Math.sin(b) * .245, .572, Math.cos(b) * .245, 1, 1.4, 1); }
    Cy(g, .045, .05, .04, 8, st2, 0, .68, 0); Sp(g, .045, 1, st, 0, .76, 0, 1, 1.1, 1); g.add(mesh(new THREE.ConeGeometry(.02, .05, 6), st, 0, .82, 0));
    Sp(g, .06, 0, ms, .08, .64, .06, 1, .35, 1); Sp(g, .05, 0, ms, -.12, .055, .1, 1, .4, 1); stones(g, [[.25,.28,.07],[.06,.37,.06]]);
    g.userData.glow = [[0,.475,0,.95]]; return bake(g); },
  // Jardin sec : gravier ratissé (lignes droites qui contournent les rochers, cercles autour), bordure de pierre, rochers moussus
  karesansui:function(){ var g = new THREE.Group(), edge = M(0x8f8678), line = M(0xd3c7ad);
    [-1, 1].forEach(function(s){ B(g, .9, .05, .04, edge, 0, 0, s * .43); B(g, .04, .05, .82, edge, s * .43, 0, 0); });
    B(g, .82, .03, .82, M(0xe9e1cf, { flatShading:false }));
    var R = [[-.16,-.08,.12,1.35],[.2,.17,.085,.8],[.15,-.23,.06,.7]];
    R.forEach(function(r){ for (var i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(r[2] * 1.4 + i * .045, .006, 3, 28).rotateX(Math.PI/2), line, r[0], .032, r[1]));
      var rk = mesh(new THREE.DodecahedronGeometry(r[2], 0), M(0x77716a), r[0], r[2] * r[3] * .5 + .02, r[1]); rk.scale.y = r[3]; rk.rotation.y = r[0] * 9; g.add(rk);
      Cy(g, r[2] * 1.2, r[2] * 1.3, .012, 12, M(0x6c9748), r[0], .03, r[1]); });
    Sp(g, .05, 0, M(0x6c9748), -.17, .19, -.08, 1.2, .3, 1);
    for (var z = -.37; z <= .375; z += .05) { var x = -.4, s0 = null;
      for (; x <= .405; x += .01) { var free = R.every(function(r){ return Math.hypot(x - r[0], z - r[1]) > r[2] * 1.4 + .12; });
        if (free && s0 === null) s0 = x; if ((!free || x > .4) && s0 !== null) { var e = free ? x : x - .01; if (e - s0 > .03) B(g, e - s0, .006, .008, line, (s0 + e) / 2, .03, z); s0 = null; } } }
    return bake(g); },
  // Potager : deux carrés surélevés (choux, poireaux, carottes), épouvantail au chapeau de paille, seau, clôture
  potager:function(){ var g = new THREE.Group(), wood = M(0x7a5636), soil = M(0x5a3d29), straw = M(0xc6ad6b);
    [[-.2, .3], [.15, .26]].forEach(function(b){ var cx = b[0], bw = b[1]; [-1, 1].forEach(function(s){ B(g, bw + .03, .07, .03, wood, cx, 0, s * .37); B(g, .03, .07, .74, wood, cx + s * bw/2, 0, 0); }); B(g, bw, .06, .72, soil, cx, 0, 0); });
    for (var r = 0; r < 4; r++) for (var c = 0; c < 2; c++) { var x = -.27 + c * .14, z = -.27 + r * .18; Sp(g, .062, 1, M(0x7fb75a), x, .1, z, 1, .72, 1); Sp(g, .04, 1, M(0xa9d17f), x, .125, z, 1, .8, 1); }
    for (var i = 0; i < 6; i++) { var z2 = -.3 + i * .12; Cy(g, .013, .015, .17, 5, M(0x5e9a45), .09, .06, z2); Cy(g, .016, .016, .05, 5, M(0xf1ece0), .09, .06, z2);
      g.add(mesh(new THREE.ConeGeometry(.018, .05, 5).rotateX(Math.PI), M(0xe07a2e), .21, .075, z2)); for (var f = 0; f < 3; f++) { var lf = mesh(new THREE.ConeGeometry(.012, .1, 3), M(0x6fae4f), .21, .14, z2); lf.rotation.z = (f - 1) * .5; g.add(lf); } }
    Cy(g, .012, .012, .5, 5, wood, .39, 0, -.3); B(g, .26, .016, .016, wood, .39, .37, -.3); B(g, .1, .14, .06, M(0x4a6a8a), .39, .22, -.3);
    Sp(g, .042, 1, M(0xe6d6a8), .39, .44, -.3); g.add(mesh(new THREE.ConeGeometry(.085, .05, 10), straw, .39, .49, -.3));
    [-1, 1].forEach(function(s){ var a = mesh(new THREE.ConeGeometry(.015, .06, 4), straw, .39 + s * .14, .36, -.3); a.rotation.z = s * 1.57; g.add(a); });
    Cy(g, .04, .034, .065, 8, M(0x8a6a44), .4, 0, .22); Cy(g, .042, .042, .01, 8, dark, .4, .045, .22);
    for (var k = 0; k < 9; k++) Cy(g, .012, .012, .18, 5, straw, -.42 + k * .105, 0, .46);
    g.add(mesh(new THREE.CylinderGeometry(.008, .008, .86, 4).rotateZ(Math.PI/2), straw, 0, .15, .46)); return bake(g); },
  // Torii : linteau noir courbé aux bouts relevés, poutres rouges, plaque dorée, piliers sur socles noirs, corde sacrée et papiers
  torii:function(){ var g = new THREE.Group(), blk = M(0x2a2624);
    [-.3, .3].forEach(function(x){ Cy(g, .036, .044, .88, 10, red, x, 0, 0); Cy(g, .056, .058, .07, 10, blk, x, 0, 0); Cy(g, .046, .046, .02, 10, blk, x, .86, 0); });
    B(g, .84, .05, .045, red, 0, .62, 0); B(g, .9, .05, .07, red, 0, .82, 0);
    B(g, .05, .15, .04, red, 0, .67, 0); B(g, .11, .14, .02, blk, 0, .675, .03); B(g, .085, .115, .022, gold, 0, .688, .03); B(g, .07, .1, .024, blk, 0, .695, .03);
    var sh = new THREE.Shape(), pts = []; for (var i = 0; i <= 20; i++) { var x = -.56 + i * .056, u = Math.abs(x) / .56; pts.push([x, .87 + .1 * Math.pow(u, 3)]); }
    sh.moveTo(pts[0][0], pts[0][1]); pts.forEach(function(p){ sh.lineTo(p[0], p[1]); }); for (var j = pts.length - 1; j >= 0; j--) sh.lineTo(pts[j][0] * (j === 0 || j === pts.length - 1 ? .985 : 1), pts[j][1] + .07);
    var kg = new THREE.ExtrudeGeometry(sh, { depth:.11, bevelEnabled:false }); kg.translate(0, 0, -.055); g.add(mesh(kg, blk));
    rope(g, -.27, .27, .58, .0, .06, .017); [-.14, 0, .14].forEach(function(x){ shide(g, x, .55 - Math.cos(x / .27 * Math.PI / 2) * .06 + .02, .02); });
    g.scale.setScalar(.88); return bake(g); },
  // Maison de thé : socle de pierre, véranda en planches, shoji quadrillés, toit de tuiles courbé, rideau bleu, bassin et pas japonais
  the:function(){ var g = new THREE.Group();
    B(g, .84, .05, .76, M(STONE2)); B(g, .76, .05, .68, M(WOOD), 0, .05, 0);
    for (var i = 0; i < 7; i++) B(g, .1, .012, .15, M(i % 2 ? 0x8a6040 : 0x7d5638), -.33 + i * .11, .1, .28);
    B(g, .56, .3, .42, shojiMat, 0, .1, -.04);
    for (var x = -.21; x <= .22; x += .07) B(g, .012, .3, .008, dark, x, .1, .175);
    [.18, .26, .34].forEach(function(y){ B(g, .56, .01, .008, dark, 0, y, .175); B(g, .008, .01, .42, dark, .282, y, -.04); });
    for (var z = -.2; z <= .14; z += .085) B(g, .008, .3, .012, dark, .282, .1, z);
    [[-.3,.24],[.3,.24],[-.3,-.3],[.3,-.3],[0,.24]].forEach(function(p){ B(g, .04, .36, .04, dark, p[0], .1, p[1]); Cy(g, .032, .036, .02, 6, M(STONE2), p[0], .08, p[1]); });
    B(g, .16, .07, .006, M(0x2f4a6b), -.09, .33, .18); B(g, .006, .05, .007, M(0xf1ece0), -.09, .34, .184);
    var rf = roofJ(1.0, .88, .26, ROOF, { lift:.075, ridge:.34 }); rf.position.y = .44; g.add(rf);
    Cy(g, .07, .078, .08, 8, M(STONE), .33, 0, .37); g.add(mesh(new THREE.CircleGeometry(.052, 12).rotateX(-Math.PI/2), waterMat, .33, .081, .37));
    var sp = mesh(new THREE.CylinderGeometry(.01, .01, .15, 6), M(0x9bb860), .25, .13, .37); sp.rotation.z = 1.25; g.add(sp); Cy(g, .012, .012, .13, 6, M(0x9bb860), .19, 0, .37);
    stones(g, [[-.12,.41,.065],[.05,.44,.055],[-.28,.43,.05]]);
    g.userData.glow = [[0,.25,.24,1.1],[.33,.25,0,.8]]; return bake(g); },
  // Minka : maison paysanne, soubassement en planches sombres, enduit blanc et colombages, toit de chaume épais, bois empilé, tonneau
  minka:function(){ var g = new THREE.Group();
    B(g, .76, .06, .66, M(STONE2)); B(g, .7, .14, .6, M(0x3b2c22), 0, .06, 0); B(g, .7, .22, .6, M(0xeee5d2), 0, .2, 0); B(g, .84, .035, .14, M(WOOD), 0, .05, .37); [-.4, 0, .4].forEach(function(x){ B(g, .022, .34, .022, dark, x, .06, .42); });
    [-.34, -.12, .12, .34].forEach(function(x){ B(g, .03, .3, .012, dark, x, .06, .302); }); B(g, .7, .03, .012, dark, 0, .2, .302); B(g, .7, .03, .012, dark, 0, .33, .302);
    [-.28, 0, .28].forEach(function(z){ B(g, .012, .3, .03, dark, .352, .06, z); }); B(g, .012, .03, .6, dark, .352, .2, 0);
    B(g, .17, .27, .01, M(0x5a4030), -.23, .06, .306); for (var s = 0; s < 4; s++) B(g, .006, .27, .004, dark, -.29 + s * .04, .06, .312);
    B(g, .42, .25, .01, shojiMat, .11, .08, .306); for (var w = 0; w < 7; w++) B(g, w % 3 ? .005 : .012, .25, .006, dark, -.1 + w * .07, .08, .313); for (var w2 = 0; w2 < 4; w2++) B(g, .42, .005, .006, dark, .11, .1 + w2 * .062, .313); [-.14, .14].forEach(function(z){ B(g, .01, .13, .2, windowMat, .353, .2, z); for (var q = -2; q <= 2; q++) B(g, .014, .13, .006, dark, .354, .2, z + q * .04); }); lampion(g, .3, .3, .42, .032);
    var rf = roofJ(1.04, .98, .42, 0xb8925c, { thatch:true, ridge:.38, under:0x4a3828 }); rf.position.y = .4; g.add(rf);
    B(g, .44, .05, .12, M(0x5a4632), 0, .8, 0);
    for (var k = 0; k < 4; k++) [-1, 1].forEach(function(sg){ var a = mesh(new THREE.BoxGeometry(.012, .13, .012), dark, -.18 + k * .12, .87, 0); a.rotation.x = sg * .5; g.add(a); });
    for (var r = 0; r < 2; r++) for (var c = 0; c < 3; c++) g.add(mesh(new THREE.CylinderGeometry(.022, .022, .2, 6).rotateX(Math.PI/2), M(c % 2 ? 0x9a7550 : 0x8a6744), .41, .025 + r * .044, -.1 + c * .046 + r * .022));
    Cy(g, .046, .05, .11, 10, M(WOOD), -.38, 0, .25); [.025, .08].forEach(function(y){ Cy(g, .052, .052, .01, 10, dark, -.38, y, .25); });
    g.userData.glow = [[.1,.24,.4,1.1],[.42,.26,0,.8]]; return bake(g); },
  // Clocher : plateforme, piliers rouges contreventés, toit courbé, cloche de bronze (bagues, picots, anse), tronc pour sonner
  cloche:function(){ var g = new THREE.Group(), bronze = M(0x7a6a3c, { metalness:.55, roughness:.4, side:THREE.DoubleSide });
    B(g, .72, .1, .72, M(STONE)); B(g, .3, .05, .1, M(STONE2), 0, 0, .41);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(p){ B(g, .045, .6, .045, red, p[0] * .24, .1, p[1] * .24); Cy(g, .036, .04, .02, 6, M(STONE2), p[0] * .24, .1, p[1] * .24); });
    [-1, 1].forEach(function(s){ B(g, .52, .035, .04, red, 0, .6, s * .24); B(g, .04, .035, .52, red, s * .24, .6, 0); }); B(g, .58, .04, .58, dark, 0, .7, 0);
    var rf = roofJ(.94, .94, .3, ROOF, { lift:.09 }); rf.position.y = .74; g.add(rf);
    var piv = new THREE.Group(); piv.position.y = .7; piv.add(mesh(new THREE.TorusGeometry(.02, .006, 4, 10), bronze, 0, -.02, 0));
    var prof = [[.001,0],[.04,0],[.06,-.015],[.07,-.05],[.072,-.16],[.08,-.21],[.095,-.235],[.093,-.248],[.07,-.243]].map(function(p){ return new THREE.Vector2(p[0], p[1] - .03); });
    piv.add(mesh(new THREE.LatheGeometry(prof, 16), bronze));
    [-.14, -.22].forEach(function(y){ piv.add(mesh(new THREE.TorusGeometry(.073, .006, 4, 20).rotateX(Math.PI/2), bronze, 0, y, 0)); });
    for (var row = 0; row < 2; row++) for (var k = 0; k < 8; k++) { var a = k/8 * Math.PI * 2 + row * .4; piv.add(mesh(new THREE.IcosahedronGeometry(.008, 0), bronze, Math.cos(a) * .072, -.07 - row * .03, Math.sin(a) * .072)); }
    bake(piv); piv.userData.live = true; g.add(piv);
    var str = new THREE.Group(); str.position.set(-.2, .7, 0);
    [-.07, .07].forEach(function(x){ str.add(mesh(new THREE.CylinderGeometry(.004, .004, .2, 4), M(STRAW), x, -.1, 0)); });
    str.add(mesh(new THREE.CylinderGeometry(.026, .026, .22, 8).rotateZ(Math.PI/2), M(0xa88a5a), 0, -.2, 0)); bake(str); str.userData.live = true; g.add(str);
    g.userData.tick = function(t){ piv.rotation.x = Math.sin(t*1.1) * .05; str.rotation.z = Math.sin(t * .9) * .1; }; [-1, 1].forEach(function(s){ lampion(g, s * .24, .5, .3, .034); }); g.userData.glow = [[0,.45,.2,1.1]]; return bake(g); },
  // Sanctuaire : marches, estrade, piliers rouges, toit de cuivre vert à faîtage (bois croisés, rondins), corde sacrée, grelot, tronc à offrandes, gardiens
  sanctuaire:function(){ var g = new THREE.Group(), cu = 0x5a8a79, cuD = M(0x3e5f54), st = M(STONE);
    B(g, .72, .12, .56, M(WOOD), 0, 0, -.06);
    B(g, .34, .04, .08, st, 0, 0, .42); B(g, .34, .08, .08, st, 0, 0, .34); B(g, .34, .12, .06, st, 0, 0, .27);
    B(g, .5, .3, .38, shojiMat, 0, .12, -.08);
    for (var x = -.18; x <= .19; x += .06) B(g, .01, .3, .008, dark, x, .12, .113); [.2, .3].forEach(function(y){ B(g, .5, .01, .008, dark, 0, y, .113); });
    [[-.27,.13],[.27,.13],[-.27,-.27],[.27,-.27]].forEach(function(p){ B(g, .045, .32, .045, red, p[0], .12, p[1]); });
    [-1, 1].forEach(function(s){ B(g, .2, .018, .015, red, s * .25, .2, .19); B(g, .02, .09, .02, red, s * .35, .12, .19); B(g, .015, .018, .4, red, s * .35, .2, -.02); });
    var rf = roofJ(.92, .76, .3, cu, { lift:.05, ridge:.55, trim:0x3e5f54 }); rf.position.set(0, .44, -.06); g.add(rf);
    [-1, 1].forEach(function(s){ [-1, 1].forEach(function(v){ var c = mesh(new THREE.BoxGeometry(.02, .17, .05), cuD, s * .25, .8, -.06); c.rotation.z = v * .45; g.add(c); }); });
    [-.1, 0, .1].forEach(function(x){ g.add(mesh(new THREE.CylinderGeometry(.018, .018, .12, 8).rotateX(Math.PI/2), M(0x3e3a30), x, .77, -.06)); });
    rope(g, -.27, .27, .44, .17, .045, .017); [-.13, 0, .13].forEach(function(x){ shide(g, x, .42 - Math.cos(x / .27 * Math.PI / 2) * .045 + .01, .18); });
    Sp(g, .03, 1, gold, .0, .36, .19); Tt(g, [[0,.34,.19],[.01,.25,.2],[0,.17,.21]], .008, .008, red, 6);
    B(g, .18, .07, .08, M(0x6b4a33), 0, .12, .17); for (var k = 0; k < 4; k++) B(g, .18, .006, .008, dark, 0, .19, .14 + k * .02);
    [-1, 1].forEach(function(s){ var x = s * .31; B(g, .08, .06, .08, M(STONE2), x, 0, .38); Sp(g, .036, 0, st, x, .1, .37, 1, 1.15, 1.3); Sp(g, .028, 0, st, x, .145, .4); });
    g.userData.glow = [[0,.27,.13,.9]]; return bake(g); },
  // Pagode : cinq étages enduits blancs aux poteaux rouges, consoles, toits courbés, clochettes aux coins, flèche dorée à neuf anneaux
  pagode:function(){ var g = new THREE.Group(); B(g, .66, .08, .66, M(STONE)); B(g, .3, .04, .08, M(STONE2), 0, 0, .37);
    var y = .08; for (var k = 0; k < 5; k++) { var w = .36 - k * .045, h = .16, rw = w + .24;
      B(g, w, h, w, M(PLASTER), 0, y, 0); [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(p){ B(g, .03, h, .03, red, p[0] * w/2, y, p[1] * w/2); });
      for (var sd = 0; sd < 4; sd++) { var fc = new THREE.Group(); fc.rotation.y = sd * Math.PI / 2; B(fc, w * .28, h * .7, .01, M(0x6b2f25), 0, y + .012, w/2 + .002); B(fc, .005, h * .7, .013, dark, 0, y + .012, w/2 + .002);
        [-1, 1].forEach(function(s){ B(fc, w * .19, h * .42, .01, windowMat, s * w * .3, y + .055, w/2 + .002); for (var br = -1; br <= 1; br++) B(fc, .006, h * .42, .014, dark, s * w * .3 + br * w * .055, y + .055, w/2 + .002); B(fc, w * .22, .008, .014, dark, s * w * .3, y + .05, w/2 + .002); });
        if (k) { var bw = w + .09; B(fc, bw, .008, .008, red, 0, y + .05, bw/2); B(fc, bw, .006, .006, red, 0, y + .028, bw/2); for (var po = -2; po <= 2; po++) B(fc, .008, .058, .008, red, po * bw / 4, y, bw/2); } g.add(fc); }
      if (k) B(g, w + .1, .012, w + .1, dark, 0, y - .012, 0); B(g, w + .06, .035, w + .06, dark, 0, y + h, 0);
      var rf = roofJ(rw, rw, .08, ROOF, { lift:.05, th:.025 }); rf.position.y = y + h + .035; g.add(rf);
      [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(p){ Cy(g, .008, .013, .026, 6, gold, p[0] * rw/2 * .97, y + h + .035 + .05 - .045, p[1] * rw/2 * .97); });
      y += h + .09; }
    Cy(g, .012, .016, .42, 6, gold, 0, y - .02, 0); for (var i = 0; i < 9; i++) g.add(mesh(new THREE.TorusGeometry(.032 - i * .0018, .006, 4, 14).rotateX(Math.PI/2), gold, 0, y + .06 + i * .03, 0));
    Sp(g, .024, 1, gold, 0, y + .42, 0); g.add(mesh(new THREE.ConeGeometry(.014, .05, 6), gold, 0, y + .46, 0)); [-1, 1].forEach(function(s){ lampion(g, s * .2, .2, .27, .03); lampion(g, .27, .2, s * .2, .03); }); g.userData.glow = [[0,.2,.3,.8],[.3,.2,0,.8],[0,.62,0,.9]]; return bake(g); },
  // Château : base de pierre en talus, trois étages blancs à bandeau sombre, fenêtres, toits courbés, pignon décoratif, poissons dorés au faîte
  chateau:function(){ var g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.34, .47, .3, 4).rotateY(Math.PI/4), M(0x9b958a), 0, .15, 0));
    for (var b = 0; b < 3; b++) g.add(mesh(new THREE.CylinderGeometry(.35 + b * .043, .352 + b * .043, .008, 4).rotateY(Math.PI/4), M(0x847e74), 0, .27 - b * .09, 0));
    var y = .3; [[.52,.25,.74],[.41,.22,.6],[.31,.2,.48]].forEach(function(t, k){ var w = t[0], h = t[1];
      B(g, w, h, w, M(0xf3f0e8), 0, y, 0); B(g, w + .006, h * .2, w + .006, M(0x3a3436), 0, y, 0);
      [0, 1, 2, 3].forEach(function(sd){ var a = sd * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a);
        [-1, 1].forEach(function(s){ var off = s * w * .22, win = mesh(new THREE.BoxGeometry(.05, .055, .012), windowMat, nx * (w/2 + .002) + nz * off, y + h * .62, nz * (w/2 + .002) - nx * off);
          win.rotation.y = a; g.add(win); var fr = mesh(new THREE.BoxGeometry(.06, .008, .014), dark, win.position.x, y + h * .62 - .032, win.position.z); fr.rotation.y = a; g.add(fr); }); });
      var rf = roofJ(t[2], t[2], .14, 0x5a6470, { lift:.07, ridge:k === 2 ? .32 : 0, th:.03 }); rf.position.y = y + h; g.add(rf);
      if (k === 0) { var gb = prism(.2, .11, .1, M(0xf3f0e8)); gb.position.set(0, y + h + .025, w/2 + .07); g.add(gb); var gr = prism(.25, .135, .12, M(0x3c434b)); gr.position.set(0, y + h + .03, w/2 + .065); gr.scale.z = .5; g.add(gr); }
      y += h + (k === 2 ? .14 : .1); });
    [-1, 1].forEach(function(s){ var x = s * .085; Sp(g, .022, 0, gold, x, y + .015, 0, 1, 1.4, .8); var tl = mesh(new THREE.ConeGeometry(.018, .05, 4), gold, x - s * .012, y + .055, 0); tl.rotation.z = s * .5; g.add(tl); });
    B(g, .15, .2, .03, M(0x3a2a22), 0, 0, .4); B(g, .2, .03, .05, dark, 0, .2, .4); [-1, 1].forEach(function(s){ B(g, .02, .2, .05, dark, s * .085, 0, .4); lampion(g, s * .13, .13, .43, .028); }); [.05, .13].forEach(function(yy){ B(g, .14, .008, .036, gold, 0, yy, .4); });
    g.userData.glow = [[0,.14,.46,.8],[0,.6,.2,1.1]]; return bake(g); },
  // Grand Bouddha : socle octogonal, lotus à double rangée, corps drapé, tête bouclée, auréole dorée, brûle-parfum fumant, vases fleuris
  bouddha:function(){ var g = new THREE.Group(), br = M(0x7d8a68, { metalness:.45, roughness:.5, side:THREE.DoubleSide }), lotus = M(0x8d9a74, { metalness:.4, roughness:.5 });
    Cy(g, .4, .42, .07, 8, M(STONE)); Cy(g, .34, .36, .06, 8, M(STONE2), 0, .07, 0);
    for (var r = 0; r < 2; r++) for (var i = 0; i < 14; i++) { var a = i/14 * Math.PI * 2 + r * .22, R = .24 - r * .05, pe = mesh(new THREE.IcosahedronGeometry(.07, 0), lotus, Math.cos(a) * R, .17 + r * .04, Math.sin(a) * R);
      pe.scale.set(.6, .45, 1); pe.rotation.order = "YXZ"; pe.rotation.y = Math.PI/2 - a; pe.rotation.x = -.5; g.add(pe); }
    Sp(g, .2, 1, br, 0, .27, .04, 1.25, .45, 1);
    var tor = mesh(new THREE.LatheGeometry([[.001,0],[.17,0],[.18,.06],[.16,.16],[.15,.24],[.1,.3],[.05,.32],[.001,.33]].map(function(p){ return new THREE.Vector2(p[0], p[1]); }), 14), br, 0, .3, 0); tor.scale.z = .8; g.add(tor);
    [-1, 1].forEach(function(s){ Sp(g, .1, 1, br, s * .1, .55, 0, .9, .6, .8); B(g, .02, .075, .03, br, s * .086, .6, 0); });
    Sp(g, .05, 1, br, 0, .37, .12, 1.4, .5, .9);
    Sp(g, .085, 1, br, 0, .7, 0, 1, 1.12, 1); Sp(g, .05, 1, br, 0, .79, -.005);
    for (var c = 0; c < 14; c++) { var ca = c * 2.4, cy = .73 + (c % 3) * .025; Sp(g, .014, 0, br, Math.cos(ca) * .07, cy, Math.sin(ca) * .07); }
    Sp(g, .008, 0, gold, 0, .72, .084);
    g.add(mesh(new THREE.TorusGeometry(.2, .012, 6, 32), gold, 0, .7, -.12)); g.add(mesh(new THREE.CircleGeometry(.19, 24), M(0xc9a64a, { metalness:.5, roughness:.45, side:THREE.DoubleSide }), 0, .7, -.135));
    Cy(g, .05, .042, .05, 10, br, 0, .13, .3); [0, 2.1, 4.2].forEach(function(a){ Cy(g, .006, .006, .02, 4, br, Math.cos(a) * .035, .11, .3 + Math.sin(a) * .035); });
    [-.012, 0, .012].forEach(function(x){ var stc = mesh(new THREE.CylinderGeometry(.003, .003, .1, 4), M(0xb04a2e), x, .23, .3); stc.rotation.z = x * 8; g.add(stc); });
    [-1, 1].forEach(function(s){ Cy(g, .025, .035, .08, 8, br, s * .25, .13, .22); Sp(g, .035, 1, M(0xf3b3c7), s * .25, .23, .22); Sp(g, .025, 1, M(0x6fae4f), s * .25 + .02, .21, .2); });
    [-1, 1].forEach(function(s){ Cy(g, .03, .045, .1, 8, M(STONE2), s * .33, .07, .12); Sp(g, .026, 1, lampMat, s * .33, .185, .12, 1, 1.3, 1); }); g.userData.glow = [[-.33,.2,.14,.6],[.33,.2,.14,.6]];
    bake(g);
    var smoke = []; for (var k = 0; k < 4; k++) { var sm = new THREE.Sprite(new THREE.SpriteMaterial({ map:softTex, color:0xeae5dc, transparent:true, opacity:0, depthWrite:false })); sm.scale.setScalar(.04); sm.position.set(0, .3, .3); g.add(sm); smoke.push(sm); }
    g.userData.tick = function(t){ smoke.forEach(function(sm, k){ var u = (t * .22 + k / 4) % 1; sm.position.set(Math.sin(t * .7 + k * 2) * .04 * u * 2, .29 + u * .5, .3); sm.scale.setScalar(.04 + u * .2); sm.material.opacity = Math.sin(u * Math.PI) * .32; }); };
    return g; }
  };
}

/* ---------- rivière ---------- */
function computeRiver(){ river = {}; riverPath = []; var N = S.N, x0 = Math.floor(N/2) - 1, mid = Math.floor(N/2);
  for (var j = 0; j <= mid; j++) riverPath.push(x0 + "," + j);
  riverPath.push((x0 + 1) + "," + mid);
  for (var j2 = mid + 1; j2 < N; j2++) riverPath.push((x0 + 1) + "," + j2);
  riverPath.forEach(function(k){ river[k] = true; }); bridgeKey = (x0 + 1) + "," + Math.min(N - 2, mid + 1); }
computeRiverPlain();
function computeRiverPlain(){ var N = S.N, x0 = Math.floor(N/2) - 1, mid = Math.floor(N/2); river = {};
  for (var j = 0; j <= mid; j++) river[x0 + "," + j] = true; river[(x0 + 1) + "," + mid] = true; for (var j2 = mid + 1; j2 < N; j2++) river[(x0 + 1) + "," + j2] = true; }
function tilePos(k){ var p = k.split(","), o = (S.N - 1)/2; return new THREE.Vector3(+p[0] - o, 0, +p[1] - o); }
function inside(k){ var p = k.split(","); return +p[0] >= 0 && +p[1] >= 0 && +p[0] < S.N && +p[1] < S.N; }
function freeTiles(){ var out = [], o = (S.N - 1)/2; for (var i = 0; i < S.N; i++) for (var j = 0; j < S.N; j++) { var k = i + "," + j; if (!S.tiles[k] && !river[k]) out.push(k); }
  return out.sort(function(a, b){ var A = a.split(","), B = b.split(","); return (Math.abs(A[0]-o) + Math.abs(A[1]-o)) - (Math.abs(B[0]-o) + Math.abs(B[1]-o)); }); }
function relocate(){ Object.keys(S.tiles).forEach(function(k){ if (river[k] || !inside(k)) { var v = S.tiles[k]; delete S.tiles[k]; var f = freeTiles()[0]; if (f) S.tiles[f] = v; else S.bricks += Math.floor(BY[v.id].cost / 2); } }); save(); if (ready) rebuildAll(); }

/* ---------- construction de l'île ---------- */
function soft(size, op){ var s = new THREE.Sprite(new THREE.SpriteMaterial({ map:softTex, color:0xffffff, transparent:true, opacity:op, depthWrite:false, fog:true })); s.scale.setScalar(size); return s; }
function clamp01(v){ return v < 0 ? 0 : v > 1 ? 1 : v; }
function sstep(a, b, v){ v = clamp01((v - a) / (b - a)); return v * v * (3 - 2 * v); }
function makeKoi(i){ var g = new THREE.Group(), cols = [0xf2772a, 0xf6efe4, 0xe8442e];
  var body = mesh(new THREE.IcosahedronGeometry(.035, 1), M(cols[i % 3]), 0, 0, 0); body.scale.set(2.3, .5, .95); g.add(body);
  var tail = mesh(new THREE.ConeGeometry(.025, .05, 4).rotateZ(Math.PI/2), M(cols[i % 3]), -.09, 0, 0); tail.scale.z = .3; g.add(tail); g.userData.tail = tail; return g; }

/* contour de l'île : un galet irrégulier qui contient toujours toute la grille */
function rimR(th){ var c = Math.cos(th), s = Math.sin(th), n = 4.4, a = S.N / 2 + .6;
  return a / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), 1 / n) - .04 + vnoise(c * 1.9 + 7, s * 1.9 + 3, S.N) * .55; }
function rimAt(th, out){ var r = rimR(th) + (out || 0), e = .02, a = rimR(th - e), b = rimR(th + e),
    tx = Math.cos(th + e) * b - Math.cos(th - e) * a, tz = Math.sin(th + e) * b - Math.sin(th - e) * a, l = Math.hypot(tx, tz);
  return { x:Math.cos(th) * r, z:Math.sin(th) * r, nx:tz / l, nz:-tx / l }; }

/* rivière : une courbe souple au lieu de cases à angle droit. rs = points réguliers { x, z, w (demi-largeur) } */
var rs = [], rCurve = null, WL = -.055;
function shapeRiver(){ var c = riverPath.map(tilePos), pts = [new THREE.Vector3(c[0].x, 0, c[0].z - .42), c[0].clone()];
  for (var i = 1; i < c.length; i++) pts.push(c[i - 1].clone().lerp(c[i], .5));
  var last = c[c.length - 1], z = last.z; pts.push(last.clone()); while (Math.hypot(last.x, z) < rimR(Math.atan2(z, last.x))) z += .02;
  pts.push(new THREE.Vector3(last.x, 0, z)); lip = { x:last.x, z:z };
  rCurve = new THREE.CatmullRomCurve3(pts, false, "centripetal"); var L = rCurve.getLength(), n = Math.ceil(L / .1); rs = [];
  for (var k = 0; k <= n; k++) { var p = rCurve.getPointAt(k / n), s = k / n * L, head = s < .84 ? Math.sqrt(Math.max(0, 1 - Math.pow((s - .42) / .42, 2))) * .4 : 0;
    var w = .235 + (vnoise(s * 1.3, 4, 1) - .5) * .07 + sstep(L - 1.2, L, s) * .05; rs.push({ x:p.x, z:p.z, w:s < .42 ? head : Math.max(head, w), s:s }); } }
function riverSD(x, z){ var b = 9; for (var i = 0; i < rs.length; i++) { var d = Math.hypot(x - rs[i].x, z - rs[i].z) - rs[i].w; if (d < b) b = d; } return b; }
function riverPoint(s){ return rCurve.getPointAt(Math.min(1, .06 + s * .94)); }

/* relief : creusé sous l'eau, bosses douces sur les cases libres et au bord, parfaitement plat sous les bâtiments */
function busyDist(x, z){ var o = (S.N - 1) / 2, I = Math.round(x + o), J = Math.round(z + o), m = 1;
  for (var i = I - 1; i <= I + 1; i++) for (var j = J - 1; j <= J + 1; j++) if (S.tiles[i + "," + j]) m = Math.min(m, Math.max(Math.abs(x + o - i), Math.abs(z + o - j)) - .5); return m; }
function heightAt(x, z, sd){ if (sd == null) sd = riverSD(x, z); var r = Math.hypot(x, z), out = Math.max(Math.abs(x), Math.abs(z)) - S.N / 2, bank = sstep(.02, .6, sd), dE = rimR(Math.atan2(z, x)) - r;
  var h = (vnoise(x * .8 + 3, 1, z * .8) - .42) * .2 * sstep(0, .5, busyDist(x, z)) * bank;
  h += vnoise(x * 1.1, 5, z * 1.1) * .34 * sstep(-.05, .6, out) * bank;
  h -= .19 * sstep(.1, -.1, sd); var q = 1 - clamp01(dE / .32); return h - .15 * q * q; }

/* ---------- eau : rivière et cascade d'un seul tenant, courant et écume calculés par la carte graphique ---------- */
var flowMat = null, windU = { value:0 };
var GLSL_N = "float nh(vec2 p){ vec3 q = fract(vec3(mod(p, 289.0).xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float nv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0); return mix(mix(nh(i), nh(i+vec2(1,0)), f.x), mix(nh(i+vec2(0,1)), nh(i+vec2(1,1)), f.x), f.y); }\n";
function makeFlowMat(){ flowMat = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:.22, metalness:0, transparent:true, side:THREE.DoubleSide });
  flowMat.onBeforeCompile = function(sh){ sh.uniforms.uT = windU;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aw; varying vec4 vAw;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAw = aw;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uT; varying vec4 vAw;\n" + GLSL_N).replace("#include <map_fragment>", [
      "float e = (1.0 - abs(vAw.x)) * vAw.w, fl = smoothstep(0.0, 0.12, vAw.z);",
      "vec2 q = vec2(vAw.x * vAw.w * 9.0, vAw.y * 1.7 - uT * 0.75);",
      "float n1 = nv(q * vec2(1.0, 1.0)), n2 = nv(q * vec2(2.3, 1.7) + 7.0), nn = n1 * 0.62 + n2 * 0.38;",
      "vec3 wc = mix(vec3(0.17, 0.40, 0.36), vec3(0.025, 0.150, 0.165), smoothstep(0.02, 0.26, e));",
      "wc += vec3(0.05, 0.09, 0.09) * smoothstep(0.42, 0.75, nn);",
      "float foam = smoothstep(0.66, 0.74, nn) * 0.35 * (1.0 - fl) + smoothstep(0.050, 0.012, e + (n2 - 0.5) * 0.045) * 0.75 + smoothstep(0.38, 0.68, nn) * fl * 0.85;",
      "foam += smoothstep(0.0, 0.05, vAw.z) * smoothstep(0.17, 0.07, vAw.z) * 0.6;",
      "diffuseColor.rgb = mix(wc, vec3(0.74, 0.82, 0.80), clamp(foam, 0.0, 0.95));",
      "diffuseColor.a = mix(0.93, 0.97, foam) * (1.0 - smoothstep(0.55 + (n1 - 0.5) * 0.35, 1.0, vAw.z));"].join("\n")); }; }
function buildWater(){ if (!flowMat) makeFlowMat(); var pos = [], aw = [], idx = [], nor = [], n = 0;
  var fc = new THREE.CatmullRomCurve3([[0,WL,-.06],[0,WL - .02,.04],[0,WL - .2,.2],[0,WL - .85,.34],[0,-2,.44],[0,-3.4,.5],[0,-5,.54]].map(function(p){ return new THREE.Vector3(lip.x + p[0], p[1], lip.z + p[2]); }));
  function row(x, y, z, sx, sz, w, v, f){ for (var i = 0; i <= 8; i++) { var u = i / 4 - 1, bulge = f > 0 ? (1 - u * u) * .05 : 0; pos.push(x + sx * u * w, y, z + sz * u * w + bulge); aw.push(u, v, f, w); nor.push(0, f > .02 ? .35 : 1, f > .02 ? .94 : 0); }
    if (n) for (var j = 0; j < 8; j++) { var a = (n - 1) * 9 + j, b = n * 9 + j; idx.push(a, b, a + 1, a + 1, b, b + 1); } n++; }
  var v = 0; for (var k = 0; k < rs.length - 1; k++) { var A = rs[Math.max(0, k - 1)], B = rs[Math.min(rs.length - 1, k + 1)], tx = B.x - A.x, tz = B.z - A.z, l = Math.hypot(tx, tz) || 1; v = rs[k].s;
    row(rs[k].x, WL, rs[k].z, tz / l, -tx / l, rs[k].w * .97 + .012, v, 0); }
  var w0 = rs[rs.length - 1].w, FL = fc.getLength(); for (var m = 0; m <= 40; m++) { var f = m / 40, p = fc.getPointAt(f); row(p.x, p.y, p.z, 1, 0, w0 * (1 - .1 * f) + .02 * Math.sin(f * 20), v + .1 + f * FL * .55, f + .0001); }
  var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aw", new THREE.Float32BufferAttribute(aw, 4)); g.setIndex(idx);
  var me = new THREE.Mesh(g, flowMat); me.receiveShadow = true; me.renderOrder = 2; island.add(me); fall = { curve:fc, swirls:[] };
  for (var sw = 0; sw < 12; sw++) { var s2 = soft(.2, 0); island.add(s2); fall.swirls.push({ s:s2, u:rnd(0, 1), sp:rnd(.12, .22), dx:rnd(-.22, .22) }); } }

/* ---------- feuillages : des centaines de petites feuilles orientées, au lieu de boules ---------- */
var leafMats = {};
function leafMat(kind){ if (leafMats[kind]) return leafMats[kind];
  var tex = canvasTex(64, 64, function(x, w, h){ var R = seeded(kind.length * 31); x.fillStyle = x.strokeStyle = "#fff"; x.lineCap = "round";
    if (kind === "needle") for (var i = 0; i < 26; i++) { var a = R(0, 6.28), l = R(20, 30); x.lineWidth = R(2.4, 3.6); x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l); x.stroke(); }
    else for (var j = 0; j < 9; j++) { var b = j / 9 * 6.28 + R(-.3, .3), d = j ? R(13, 20) : 0; x.save(); x.translate(32 + Math.cos(b) * d, 32 + Math.sin(b) * d); x.rotate(b); x.beginPath(); x.ellipse(0, 0, kind === "leaf" ? 11 : 9, kind === "leaf" ? 5.5 : 8, 0, 0, 7); x.fill(); x.restore(); } });
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  var m = new THREE.MeshStandardMaterial({ map:tex, alphaTest:.45, vertexColors:true, roughness:.95, side:THREE.DoubleSide });
  m.onBeforeCompile = function(sh){ sh.uniforms.uT = windU;   // feuilles éclairées comme un volume, et qui frémissent
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvec3 wp = (modelMatrix * vec4(position, 1.0)).xyz; transformed.xz += vec2(sin(uT * 1.6 + wp.x * 5.0 + wp.y * 7.0), cos(uT * 1.3 + wp.z * 6.0)) * 0.007;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;"); };
  m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, map:tex, alphaTest:.45, side:THREE.DoubleSide }); return leafMats[kind] = m; }
// blobs : [x, y, z, rx, ry, rz] ; cols : [ombre, milieu, lumière]
function foliage(g, kind, blobs, cols, per, size, R){ R = R || rnd; var pos = [], nor = [], uv = [], col = [], cc = cols.map(C), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), nq = new THREE.Vector3(), c = new THREE.Color();
  blobs.forEach(function(bl){ var tint = R(-.12, .12); for (var i = 0; i < per; i++) { var y = R(-.75, 1), th = R(0, 6.283), r = Math.sqrt(1 - y * y); d.set(Math.cos(th) * r, y, Math.sin(th) * r);
      var sh = R(.62, 1), px = bl[0] + d.x * bl[3] * sh, py = bl[1] + d.y * bl[4] * sh, pz = bl[2] + d.z * bl[5] * sh;
      nq.set(d.x + R(-.6,.6), d.y + R(-.4,.8), d.z + R(-.6,.6)).normalize(); a.set(R(-1,1), R(-1,1), R(-1,1)).cross(nq).normalize(); b.crossVectors(nq, a);
      var sz = size * R(.7, 1.2), t = clamp01(.42 + d.y * .5 + (sh - .85) * .8 + tint + R(-.14, .14)); if (t < .5) c.copy(cc[0]).lerp(cc[1], t * 2); else c.copy(cc[1]).lerp(cc[2], t * 2 - 1);
      var nx = d.x, ny = d.y + .45, nz = d.z, nl = Math.hypot(nx, ny, nz) || 1;
      [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]].forEach(function(q){ pos.push(px + (a.x*q[0] + b.x*q[1]) * sz, py + (a.y*q[0] + b.y*q[1]) * sz, pz + (a.z*q[0] + b.z*q[1]) * sz); nor.push(nx/nl, ny/nl, nz/nl); uv.push(q[0]*.5+.5, q[1]*.5+.5); col.push(c.r, c.g, c.b); }); } });
  var bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); bg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); bg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  var m = mesh(bg, leafMat(kind)); m.customDepthMaterial = m.material.userData.depth; g.add(m); return m; }
function boulder(r, seed, moss){ var g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, col = [], a = C(0x6f6a66), b = C(0xa39b8f), m = C(0x64833f), c = new THREE.Color();
  for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = .72 + vnoise(x / r * 1.1 + seed, y / r * 1.1, z / r * 1.1 + seed) * .6; p.setXYZ(i, x * f * 1.15, Math.max(-r * .3, y * f * .8), z * f);
    c.copy(a).lerp(b, clamp01(.5 + y / r * .5)); if (moss && y / r > .35) c.lerp(m, .8); col.push(c.r, c.g, c.b); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }

/* ---------- roche : une montagne à l'envers, d'un seul bloc, en couches et en arêtes ---------- */
var rockMat = null;
function rockGeo(r, h, seed){ return crag(function(){ return r; }, h, seed, 14, 9, h * .5); }
function crag(Rf, D, seed, NA, NL, y0){ var pos = [], col = [], idx = [], soil = C(0x4a3527), ochre = C(0x9a7350), rock = C(0x9a8b7e), low = C(0x6d646c), moss = C(0x5f7f42), c = new THREE.Color();
  for (var j = 0; j <= NL; j++) { var t = Math.pow(j / NL, 1.15); for (var i = 0; i <= NA; i++) { var th = (i % NA) / NA * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      var deep = .72 + vnoise(cs * 1.4 + seed, 2, sn * 1.4) * .56, y = -t * D * (j === NL ? 1.05 : deep), taper = 1 - .04 * Math.min(1, t / .1) - .96 * Math.pow(clamp01((t - .06) / .94), 1.15);
      var rd = 1 - Math.abs(2 * vnoise(cs * 3.2 + seed, y * .45, sn * 3.2 + seed) - 1), f = 1 + ((rd - .55) * .42 + (vnoise(cs * 8 + seed, y * 1.6, sn * 8) - .5) * .16) * sstep(.02, .3, t);
      var ledge = Math.sin(y * 5.2 + vnoise(cs * 2, 1, sn * 2) * 5) * .035 * sstep(.03, .15, t), rr = Math.max(0, Rf(th) * (taper * f + ledge * (1 - t))); if (j === NL) rr = 0;
      pos.push(cs * rr, y0 + y, sn * rr);
      if (t < .1) c.copy(soil).lerp(ochre, sstep(.02, .07, t)); else c.copy(ochre).lerp(rock, sstep(.1, .22, t)).lerp(low, sstep(.35, .95, t));
      var st = Math.sin(y * 11 + vnoise(cs * 3, y, sn * 3) * 6); c.multiplyScalar(.9 + st * .1 + (rd - .5) * .28); var ms = vnoise(cs * 5 + 2, y * 1.3, sn * 5 + seed); if (t > .03 && t < .62) c.lerp(moss, sstep(.56, .74, ms) * .75); col.push(c.r, c.g, c.b); } }
  for (var a = 0; a < NL; a++) for (var b = 0; b < NA; b++) { var q = a * (NA + 1) + b, w = q + NA + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
  var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }

/* ---------- mer de nuages : une nappe calculée par la carte graphique, sous l'île ---------- */
var cloudSea = null;
function makeCloudSea(){ cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI/2), new THREE.ShaderMaterial({ transparent:true, depthWrite:false, fog:false,
    uniforms:{ uT:windU, lit:{ value:new THREE.Color() }, shd:{ value:new THREE.Color() }, sd:{ value:new THREE.Vector2(1, 0) } },
    vertexShader:"varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader:"uniform float uT; uniform vec3 lit, shd; uniform vec2 sd; varying vec2 vP;\n" + GLSL_N + [
      "float bw(vec2 p){ return 1.0 - abs(nv(p) * 2.0 - 1.0); } float fb(vec2 p){ return nv(p) * 0.5 + bw(p * 1.9 + 3.7) * 0.2 + bw(p * 3.9 + 9.1) * 0.13 + bw(p * 8.3) * 0.08 + nv(p * 17.0) * 0.05; }",
      "void main(){ vec2 p = vP * 0.24 + vec2(uT * 0.012, uT * 0.006); p += (vec2(nv(p + 5.0), nv(p + 11.0)) - 0.5) * 0.35; float d = fb(p), d2 = fb(p + sd * 0.13);",
      "  float l = clamp(0.5 + (d - d2) * 4.0 + (d - 0.55) * 1.5, 0.0, 1.0); float r = length(vP);",
      "  float a = smoothstep(0.34, 0.58, d) * (1.0 - smoothstep(16.0, 52.0, r)); gl_FragColor = vec4(mix(shd, lit, l), a * 0.96); }"].join("\n") }));
  cloudSea.renderOrder = -5; cloudSea.frustumCulled = false; scene.add(cloudSea); }

function buildIsland(){
  if (island) scene.remove(island);
  computeRiver(); koi = []; drifters = []; glints = []; shapeRiver();
  island = new THREE.Group(); var N = S.N, Rn = seeded(N * 977), g0 = new THREE.Group();
  if (!rockMat) rockMat = new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, roughness:.95 });
  island.add(mesh(crag(function(th){ return rimR(th) - .04; }, N * .66, 3.1, 150, 34, -.2), rockMat));
  // pitons et pierres arrachées qui flottent dessous
  for (var sp = 0; sp < 6; sp++) { var an = sp / 6 * 6.283 + Rn(-.3, .3), rad = N * Rn(.22, .33), h = Rn(1.2, 2.4); island.add(mesh(crag(function(){ return h * .3; }, h, sp * 5.7, 12, 8, 0), rockMat, Math.cos(an) * rad, -N * .16, Math.sin(an) * rad)); }
  // îlots flottants : roche, herbe bombée, et un petit monde sur chacun
  [[1.2,-1.7,.1,.5,"pin"],[1.22,-2.9,2.75,.46,"lanterne"],[1.12,-3.7,4.2,.34],[1.3,-.7,3.75,.26],[1.1,-4.2,1.25,.3]].forEach(function(p, ix){ var r0 = rimR(p[2]) * p[0] + .3, r = new THREE.Group(), s = p[3]; r.position.set(Math.cos(p[2]) * r0, p[1], Math.sin(p[2]) * r0);
    function rf(th){ return s * (.86 + vnoise(Math.cos(th) * 1.5 + ix * 4, 1, Math.sin(th) * 1.5) * .35); } r.add(mesh(crag(rf, s * 2.5, ix * 3.3, 16, 10, 0), rockMat));
    var cap = new THREE.SphereGeometry(1, 20, 6, 0, 6.2832, 0, 1.5708), cp = cap.attributes.position; for (var i = 0; i < cp.count; i++) { var th = Math.atan2(cp.getZ(i), cp.getX(i)), f = rf(th) * 1.04; cp.setXYZ(i, cp.getX(i) * f, cp.getY(i) * s * .22 - .03, cp.getZ(i) * f); } cap.computeVertexNormals();
    r.add(mesh(cap, M(0x6f9a4c, { flatShading:false }))); if (p[4]) { var o = makers[p[4]](); foliage(r, "leaf", [[s * .5, s * .2, s * .35, s * .22, s * .17, s * .22], [-s * .45, s * .2, s * .4, s * .16, s * .13, s * .16]], [0x35572f, 0x5f8a43, 0x9cbd63], 30, .05, Rn); o.scale.setScalar(s * 1.05); o.position.y = s * .17; r.add(o); }
    else foliage(r, "leaf", [[0, s * .3, 0, s * .4, s * .3, s * .4]], [0x35572f, 0x5f8a43, 0x9cbd63], 40, .07, Rn);
    r.userData.base = p[1]; r.userData.ph = Rn(0, 6); island.add(r); });
  // lisière : arbustes, azalées et rochers sur le pourtour, jamais sur une case
  var greens = [[0x2f5230, 0x54803f, 0x93b65c], [0x37592f, 0x688f42, 0xaac468]], azalea = [[0x5b3040, 0xc95f79, 0xf0a5b0], [0x3d5b32, 0xd9694f, 0xf3a284]], nb = Math.round(N * 3.4);
  for (var b = 0; b < nb; b++) { var tb = (b + Rn(-.35, .35)) / nb * 6.283, q = rimAt(tb, -Rn(.22, .4)), out = Math.max(Math.abs(q.x), Math.abs(q.z)) - N/2, sd = riverSD(q.x, q.z); if (out < .1 || sd < .28) continue; var y = heightAt(q.x, q.z, sd), kind = Rn(0, 1);
    if (kind < .3) { for (var k = 0; k < 3; k++) { var br = Rn(.06, .17) * (k ? .7 : 1); g0.add(mesh(boulder(br, b * 3 + k, Rn(0, 1) < .6), rockMat, q.x + Rn(-.2, .2), heightAt(q.x, q.z, sd) + br * .15, q.z + Rn(-.2, .2))); } }
    else { var s3 = Rn(.12, .22), az = Rn(0, 1) < .24; foliage(g0, "leaf", [[q.x, y + s3 * .6, q.z, s3 * 1.15, s3 * .85, s3 * 1.15], [q.x + Rn(-.2, .2), y + s3 * .4, q.z + Rn(-.2, .2), s3 * .8, s3 * .6, s3 * .8]], az ? azalea[b % 2] : greens[b % 2], 46, .062, Rn); } }
  // galets et roseaux le long de l'eau
  for (var i2 = 0; i2 < rs.length - 6; i2 += 1) { if (Rn(0, 1) < .42) continue; var a0 = rs[Math.max(0, i2 - 1)], b0 = rs[i2 + 1], l = Math.hypot(b0.x - a0.x, b0.z - a0.z) || 1, side = Rn(0, 1) < .5 ? -1 : 1, off = rs[i2].w + Rn(.015, .07), px = rs[i2].x + (b0.z - a0.z) / l * side * off, pz = rs[i2].z - (b0.x - a0.x) / l * side * off;
    var bp0 = tilePos(bridgeKey); if (Math.hypot(px - bp0.x, pz - bp0.z) < .5) continue; var sr = Rn(.022, .06); g0.add(mesh(boulder(sr, i2, Rn(0, 1) < .25), rockMat, px, WL + sr * .25, pz)); }
  for (var rd = 0; rd < 16; rd++) { var ta = Rn(2.6, 6.8), rx = rs[4].x + Math.cos(ta) * Rn(.4, .47), rz = rs[4].z + Math.sin(ta) * Rn(.4, .47), hh = Rn(.14, .3), re = mesh(new THREE.ConeGeometry(.007, hh, 3), M(0x7fa04e), rx, hh/2 - .06, rz); re.rotation.set(Rn(-.15, .15), 0, Rn(-.15, .15)); g0.add(re); if (rd % 3 === 0) g0.add(mesh(new THREE.CylinderGeometry(.011, .011, .05, 5), M(0x6b4527), rx, hh - .06, rz)); }
  // lianes fleuries et racines
  for (var v = 0; v < 24; v++) { var tv = Rn(0, 6.283), qv = rimAt(tv, .03); if (qv.z > 0 && Math.abs(qv.x - lip.x) < .75) continue; var root = v % 3 === 0, Lv = root ? Rn(.5, 1.2) : Rn(.4, 1.5), pts = [], bl = [];
    for (var s2 = 0; s2 <= 5; s2++) { var f2 = s2 / 5, o2 = Math.sin(f2 * 3.1) * .05 - f2 * .16, sw = Math.sin(f2 * 4 + v) * .07, pp = new THREE.Vector3(qv.x + qv.nx * o2 - qv.nz * sw, -.16 - f2 * Lv, qv.z + qv.nz * o2 + qv.nx * sw); pts.push(pp); if (!root) bl.push([pp.x, pp.y, pp.z, .055 * (1.2 - f2), .07, .055 * (1.2 - f2)]); }
    g0.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, root ? .012 : .007, 4, false), M(root ? 0x5e4330 : 0x4c6f35))); if (!root) foliage(g0, "leaf", bl, v % 4 === 1 ? [0x6a5a8c, 0xa58fd0, 0xd8c8f0] : greens[v % 2], 7, .04, Rn); }
  bakeRaw(g0); island.add(g0); buildWater();
  // étang : carpes, nénuphars
  var pc = new THREE.Vector3(rs[4].x, 0, rs[4].z);
  [[.17,-.12,.06],[-.2,.04,.052],[.03,.21,.045],[-.08,-.2,.04]].forEach(function(l, i){ var pad = mesh(new THREE.CylinderGeometry(l[2], l[2], .008, 14, 1, false, i * 1.7, Math.PI*2 - .5), M(0x5f9a48), pc.x + l[0], WL + .008, pc.z + l[1]); pad.castShadow = false; island.add(pad);
    if (i % 2 === 0) for (var pe = 0; pe < 7; pe++) { var a7 = pe / 7 * 6.283, pt = mesh(new THREE.ConeGeometry(.009, .035, 4), M(0xf6cfd9), pc.x + l[0] + Math.cos(a7) * .012, WL + .024, pc.z + l[1] + Math.sin(a7) * .012); pt.rotation.set(Math.sin(a7) * .7, 0, -Math.cos(a7) * .7); island.add(pt); } });
  for (var f = 0; f < 4; f++) { var fish = makeKoi(f); island.add(fish); koi.push({ g:fish, c:pc.clone(), r:rnd(.13,.25), sp:rnd(.4,.75) * (f % 2 ? 1 : -1), ph:rnd(0,6) }); }
  var glintMat = new THREE.SpriteMaterial({ map:softTex, color:0xffffff, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  for (var gq = 0; gq < 26; gq++) { var gp = rs[Math.floor(rnd(2, rs.length - 2))], sg2 = new THREE.Sprite(glintMat.clone()); sg2.position.set(gp.x + rnd(-.8, .8) * gp.w, WL + .02, gp.z + rnd(-.1, .1)); sg2.scale.setScalar(rnd(.04, .09)); island.add(sg2); glints.push({ s:sg2, ph:rnd(0, 6), sp:rnd(1.5, 3) }); }
  // quelques bancs de brume qui s'accrochent à la pointe de la roche
  bank = { g:new THREE.Group(), items:[] }; for (var bk = 0; bk < 16; bk++) { var ab = bk / 16 * 6.283 * 2, rb = N * (.12 + (bk % 4) * .11), sz = rnd(1.8, 3.2), op = rnd(.2, .42), ms = soft(sz, op); ms.position.set(Math.cos(ab) * rb, -N * .62 + rnd(-.5, .7), Math.sin(ab) * rb); bank.g.add(ms); bank.items.push({ s:ms, base:ms.position.clone(), sz:sz, ph:rnd(0, 6), op:op }); } island.add(bank.g);
  // pont : arche continue, garde-corps galbés, poteaux coiffés de bronze
  var bp = tilePos(bridgeKey), br2 = new THREE.Group(), redM = M(0xb93a28), wood = M(0x9a6a42), wood2 = M(0x875a37); br2.position.copy(bp);
  function arc(x){ return .17 * (1 - Math.pow(x / .5, 2)) + .015; }
  for (var qq = 0; qq < 17; qq++) { var xq = -.48 + qq * .06, pl = mesh(new THREE.BoxGeometry(.056, .02, .4), qq % 2 ? wood : wood2, xq, arc(xq), 0); pl.rotation.z = -Math.atan(.17 * 2 * xq / .25); br2.add(pl); }
  [-1, 1].forEach(function(s){ [[0, .017, -.02], [.1, .01, 0], [.17, .015, 0]].forEach(function(l){ var c = []; for (var i = 0; i <= 10; i++) { var x = -.5 + i * .1; c.push(new THREE.Vector3(x, arc(x) + l[0] + l[2], s * .195)); } br2.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 16, l[1], 6, false), redM)); });
    [-.48, -.24, 0, .24, .48].forEach(function(x, i){ var end = i % 4 === 0, ph = end ? .25 : .2; br2.add(mesh(new THREE.CylinderGeometry(end ? .022 : .014, end ? .024 : .014, ph, 8), redM, x, arc(x) + ph/2 - .02, s * .195)); if (end || i === 2) br2.add(mesh(new THREE.SphereGeometry(.024, 8, 6), M(0xc79a45, { metalness:.5, roughness:.4 }), x, arc(x) + ph - .005, s * .195)); }); });
  island.add(bake(br2));
  for (var dd = 0; dd < 7; dd++) { var lf = mesh(petalGeo().clone().rotateX(-Math.PI/2), M(dd % 3 ? 0xf3b3c7 : 0xd9843f, { side:THREE.DoubleSide }), 0, WL, 0); lf.castShadow = false; island.add(lf); drifters.push({ g:lf, s:rnd(0, 1), sp:rnd(.03, .05), fall:0 }); }
  scene.add(island); if (!cloudSea) makeCloudSea(); cloudSea.position.y = -N * .74;
  var e = N * .86; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.updateProjectionMatrix();
}

/* ---------- nuages, grues, moutons, lucioles ---------- */
// nuages : amas de bouffées douces, éclairées par le haut, ombrées dessous
function makeClouds(){
  var tex = canvasTex(128, 128, function(x, w, h){ var R = seeded(5);
    for (var i = 0; i < 9; i++) { var px = R(30, 98), py = R(42, 86), r = R(20, 36), g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(.6, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    x.globalCompositeOperation = "source-atop"; var sh = x.createLinearGradient(0, 30, 0, 110); sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(175,165,195,.38)");
    x.fillStyle = sh; x.fillRect(0, 0, w, h); });
  cloudMat = new THREE.SpriteMaterial({ map:tex, color:0xffffff, transparent:true, opacity:.92, depthWrite:false, fog:true });
  for (var c = 0; c < 9; c++) { var g = new THREE.Group(), n = 4 + (c % 4), cm = cloudMat.clone(); g.userData.mat = cm;
    for (var i = 0; i < n; i++) { var s = new THREE.Sprite(cm), sz = rnd(1.1, 2.4) * (1 - Math.abs(i - n/2) / n * .6); s.scale.set(sz * 1.5, sz, 1); s.position.set((i - n/2) * .55, rnd(-.12, .2), rnd(-.3, .3)); g.add(s); }
    Object.assign(g.userData, { r:rnd(9, 14), a:rnd(0, 6.28), y:c < 3 ? rnd(-4.2, -2.6) : rnd(-1.5, 2.2), sp:rnd(.01, .025) }); scene.add(g); clouds.push(g); } }
// rayons de soleil : longues lames lumineuses, toujours tournées vers la caméra autour de leur axe
function makeShafts(){
  var tex = canvasTex(64, 256, function(x, w, h){ var gx = x.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "rgba(255,255,255,0)"); gx.addColorStop(.5, "rgba(255,255,255,1)"); gx.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gx; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "destination-in"; var gy = x.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, "rgba(0,0,0,0)"); gy.addColorStop(.3, "rgba(0,0,0,1)"); gy.addColorStop(.6, "rgba(0,0,0,.6)"); gy.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gy; x.fillRect(0, 0, w, h); });
  for (var i = 0; i < 7; i++) { var m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map:tex, color:0xffffff, transparent:true, opacity:0, depthWrite:false,
      blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false }));
    m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 5; m.userData = { b:new THREE.Vector3(rnd(-3, 3), rnd(-.2, .4), rnd(-3, 3)), w:rnd(.5, 1.3), L:rnd(5, 8), ph:rnd(0, 6) };
    scene.add(m); shafts.push(m); } }
// poussières dorées en suspension dans la lumière
function makeMotes(){ var n = 150, p = new Float32Array(n * 3), base = [];
  for (var i = 0; i < n; i++) { base.push([rnd(-5, 5), rnd(.1, 3.2), rnd(-5, 5), rnd(0, 6)]); }
  var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  motes = new THREE.Points(g, new THREE.PointsMaterial({ map:softTex, color:C(0xfff0cf), size:.07, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, sizeAttenuation:true }));
  motes.userData.base = base; motes.frustumCulled = false; scene.add(motes); }
function wing(sign, w, k){ var g = new THREE.Group(); g.position.set(-.01, .025, sign * .04);
  g.add(mesh(new THREE.BoxGeometry(.16,.012,.26), w, 0, 0, sign * .13)); g.add(mesh(new THREE.BoxGeometry(.13,.013,.12), k, -.01, 0, sign * .31)); return g; }
function makeCranes(){ for (var i = 0; i < 5; i++) { var g = new THREE.Group(), w = M(0xf7f3ec), k = M(0x2b2a2f);
    var body = mesh(new THREE.IcosahedronGeometry(.075, 1), w, 0, 0, 0); body.scale.set(2.1, .8, .85); g.add(body);
    var neck = mesh(new THREE.CylinderGeometry(.012,.018,.2,5), k, .2, .03, 0); neck.rotation.z = -1.3; g.add(neck);
    g.add(mesh(new THREE.IcosahedronGeometry(.026, 0), w, .3, .055, 0)); g.add(mesh(new THREE.BoxGeometry(.018,.01,.018), M(0xd23b2e), .302, .078, 0));
    g.add(mesh(new THREE.ConeGeometry(.01,.07,4).rotateZ(-Math.PI/2), M(0xb8963e), .35, .05, 0));
    var legs = mesh(new THREE.CylinderGeometry(.005,.005,.22,4), k, -.24, -.015, 0); legs.rotation.z = 1.45; g.add(legs);
    var wl = wing(1, w, k), wr = wing(-1, w, k); g.add(wl, wr); g.userData = { wl:wl, wr:wr, i:i, ph:rnd(0, 6) }; scene.add(g); cranes.push(g); } }
function makeSheep(){ var g = new THREE.Group(), wool = M(0xf5f0e4), dark = M(0x2f2b2a);
  var body = mesh(new THREE.IcosahedronGeometry(.1, 1), wool, 0, .12, 0); body.scale.set(1.3, .95, .95); g.add(body);
  [[.07,.055],[.07,-.055],[-.07,.055],[-.07,-.055]].forEach(function(p){ g.add(mesh(new THREE.CylinderGeometry(.013,.013,.08,5), dark, p[0], .04, p[1])); });
  var head = new THREE.Group(); head.position.set(.12, .15, 0); head.add(mesh(new THREE.BoxGeometry(.075,.065,.06), dark, .025, -.01, 0)); head.add(mesh(new THREE.IcosahedronGeometry(.042, 0), wool, -.005, .025, 0));
  [-1, 1].forEach(function(sgn){ var ear = mesh(new THREE.BoxGeometry(.02,.012,.04), dark, .01, .005, sgn * .045); ear.rotation.x = sgn * .4; head.add(ear); });
  g.add(head); g.userData.head = head; return g; }
function syncSheep(){ if (!ready) return; sheep.forEach(function(s){ scene.remove(s.g); }); sheep = [];
  Object.keys(S.tiles).forEach(function(k){ if (S.tiles[k].id !== "potager" || !inside(k)) return; var ij = k.split(",").map(Number), home = tilePos(k);
    var near = [[1,0],[-1,0],[0,1],[0,-1]].map(function(d){ return (ij[0]+d[0]) + "," + (ij[1]+d[1]); }).filter(function(n){ return inside(n) && !S.tiles[n] && !river[n]; })[0];
    if (near) home = tilePos(near).lerp(home, .35);
    for (var i = 0; i < 2 && sheep.length < 8; i++) { var g = makeSheep(); g.position.copy(home).add(new THREE.Vector3(rnd(-.25,.25), 0, rnd(-.25,.25))); g.rotation.y = rnd(0, 6.3); scene.add(g);
      sheep.push({ g:g, home:home.clone(), to:g.position.clone(), wait:rnd(0, 2), ph:rnd(0, 6) }); } }); }
function makeFlies(){ for (var i = 0; i < 34; i++) { var fl = new THREE.Sprite(new THREE.SpriteMaterial({ map:softTex, color:C(0xffe27a), transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }));
    fl.scale.setScalar(rnd(.1, .16)); scene.add(fl); flies.push({ g:fl, b:new THREE.Vector3(rnd(-3.6,3.6), rnd(.15,1), rnd(-3.6,3.6)), ph:rnd(0, 6) }); } }

/* ---------- objets posés ---------- */
var poolMat = null, poolGeo = null;
function place(k, pop){ if (placed[k]) { scene.remove(placed[k]); delete placed[k]; } var v = S.tiles[k]; if (!v) return;
  var o = new THREE.Group(), inner = makers[v.id](); inner.scale.setScalar(1.1); o.add(inner); o.userData = inner.userData; o.position.copy(tilePos(k)); o.rotation.y = (v.r || 0) * Math.PI / 2;
  var cs = new THREE.Mesh(shadowGeo, shadowMat); cs.position.y = .011; cs.renderOrder = 1; o.add(cs);   // ombre de contact : le bâtiment touche le sol
  (o.userData.glow || []).forEach(function(gl){ var h = new THREE.Sprite(haloMat); h.position.set(gl[0], gl[1], gl[2]); h.scale.setScalar(gl[3]); inner.add(h); var pl = new THREE.Mesh(poolGeo, poolMat); pl.position.set(gl[0] * 1.3, .035, gl[2] * 1.3); pl.scale.setScalar(gl[3] * 1.9); pl.renderOrder = 3; inner.add(pl); });
  if (pop) { o.userData.pop = clock.elapsedTime; o.scale.setScalar(.01); } scene.add(o); placed[k] = o; }
function rebuildAll(){ if (!ready) return; wakeHome(2500); Object.keys(placed).forEach(function(k){ scene.remove(placed[k]); }); placed = {};
  if (S.N !== currentN) { buildIsland(); }
  Object.keys(S.tiles).forEach(function(k){ if (inside(k) && !river[k]) place(k, false); }); syncSheep(); decor(); }
/* ---------- sentiers : chaque bâtiment est relié au pont par le chemin le plus court ---------- */
var PLANTS = { bambou:1, pin:1, cerisier:1 };
function findPaths(){ var br = bridgeKey.split(",").map(Number), lines = [], used = {};
  [-1, 1].forEach(function(side){ var root = (br[0] + side) + "," + br[1], cost = {}, prev = {}, open = [root]; cost[root] = 0; if (!inside(root) || river[root]) return;
    while (open.length) { open.sort(function(a, b){ return cost[a] - cost[b]; }); var k = open.shift(), p = k.split(",").map(Number); if (S.tiles[k] && k !== root && S.tiles[k].id !== "torii") continue;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){ var n = (p[0] + d[0]) + "," + (p[1] + d[1]); if (!inside(n) || river[n]) return; var q = cost[k] + 1 + hash3(p[0] + d[0], 3, p[1] + d[1]) * .5; if (cost[n] == null || q < cost[n]) { cost[n] = q; prev[n] = k; if (open.indexOf(n) < 0) open.push(n); } }); }
    var c0 = tilePos(bridgeKey); c0.x += side * .5;
    Object.keys(S.tiles).filter(function(k){ return cost[k] != null && !PLANTS[S.tiles[k].id]; }).sort(function(a, b){ return cost[b] - cost[a]; }).forEach(function(k){ var pts = [], cur = k, first = true;
      function at(t){ var p = tilePos(t), ij = t.split(",").map(Number); if (!S.tiles[t]) { p.x += (hash3(ij[0], 1, ij[1]) - .5) * .42; p.z += (hash3(ij[0], 2, ij[1]) - .5) * .42; } return p; }
      if (k === root) { lines.push([at(k).lerp(c0, .8), c0]); return; }
      while (cur) { var p = at(cur); if (first) { var nx = tilePos(prev[cur]); p.lerp(nx, .47); first = false; } pts.push(p); if (used[cur] && cur !== k) break; used[cur] = 1; if (cur === root) { pts.push(c0.clone()); break; } cur = prev[cur]; }
      if (pts.length > 1) lines.push(pts); }); });
  return lines.map(function(p){ var c = new THREE.CatmullRomCurve3(p, false, "centripetal"), n = Math.max(2, Math.ceil(c.getLength() / .06)); return c.getSpacedPoints(n); }); }

/* ---------- sol peint : prés, berges, sentiers, ombre au pied des bâtiments ---------- */
var turf = null, groundCv = null, groundTex = null;
function paintGround(span, lines){ var W = 2048, k = W / span, x;
  if (!turf) { turf = document.createElement("canvas"); turf.width = turf.height = 1024; x = turf.getContext("2d"); var R = seeded(7); x.fillStyle = "#6d984a"; x.fillRect(0, 0, 1024, 1024);
    ["#5c8a42", "#7ba552", "#557f3f", "#8bb05a", "#668f4c", "#96b562"].forEach(function(c, i){ for (var j = 0; j < 55; j++) { var px = R(0, 1024), py = R(0, 1024), r = R(30, 150), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, c); g.addColorStop(1, c + "00"); x.globalAlpha = R(.15, .42); x.fillStyle = g; x.fillRect(px - r, py - r, r*2, r*2); } });
    x.globalAlpha = 1; for (var b = 0; b < 9000; b++) { x.strokeStyle = R(0, 1) < .5 ? "rgba(48,84,38,.22)" : "rgba(176,205,118,.2)"; var bx = R(0, 1024), by = R(0, 1024); x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + R(-1.5, 1.5), by - R(2, 5)); x.stroke(); } }
  if (!groundCv) { groundCv = document.createElement("canvas"); groundCv.width = groundCv.height = W; groundTex = new THREE.CanvasTexture(groundCv); groundTex.encoding = THREE.sRGBEncoding; groundTex.anisotropy = 8; }
  x = groundCv.getContext("2d"); x.globalAlpha = 1; x.drawImage(turf, 0, 0, W, W); function X(v){ return (v + span/2) * k; }
  // un seul tracé par couche : le flou coûte cher, on ne l'applique qu'une fois
  function dots(pts, r, col, a){ x.fillStyle = col; x.globalAlpha = a; x.beginPath(); pts.forEach(function(p){ var q = Math.max(0, r + p.w) * k; x.moveTo(X(p.x) + q, X(p.z)); x.arc(X(p.x), X(p.z), q, 0, 7); }); x.fill(); x.globalAlpha = 1; }
  function strokes(w, col){ x.strokeStyle = col; x.lineWidth = w * k; x.lineCap = x.lineJoin = "round"; x.beginPath(); lines.forEach(function(l){ l.forEach(function(p, i){ x[i ? "lineTo" : "moveTo"](X(p.x), X(p.z)); }); }); x.stroke(); }
  // berges : herbe humide, sable, puis lit sombre
  x.filter = "blur(" + (k * .035).toFixed(1) + "px)"; dots(rs, .15, "#56793d", .75); dots(rs, .055, "#b9a57c", 1); x.filter = "blur(" + (k * .02).toFixed(1) + "px)"; dots(rs, -.015, "#6f7a5f", 1);
  x.filter = "blur(" + (k * .03).toFixed(1) + "px)"; strokes(.3, "#7d8a4e"); strokes(.2, "#b59d72"); strokes(.1, "#c4ad82"); x.filter = "none";
  Object.keys(S.tiles).forEach(function(t){ var p = tilePos(t), g = x.createRadialGradient(X(p.x), X(p.z), k * .2, X(p.x), X(p.z), k * .66); g.addColorStop(0, "rgba(38,52,24,.55)"); g.addColorStop(1, "rgba(38,52,24,0)"); x.fillStyle = g; x.fillRect(X(p.x) - k, X(p.z) - k, k*2, k*2); });
  var R2 = seeded(5); lines.forEach(function(l){ l.forEach(function(p){ for (var i = 0; i < 5; i++) { x.fillStyle = R2(0, 1) < .5 ? "rgba(90,72,46,.35)" : "rgba(226,208,170,.45)"; x.fillRect(X(p.x + R2(-.09, .09)), X(p.z + R2(-.09, .09)), R2(1.5, 4), R2(1.5, 3.5)); } }); });
  groundTex.needsUpdate = true; return groundTex; }

/* ---------- pré : relief, herbe qui ondule, fleurs en nappes, pas de pierre ---------- */
var bladeMat = null, groundMat = null, bladeGeo = null;
function decor(){ if (!ready) return; if (decorG) { scene.remove(decorG); decorG.traverse(function(o){ if (o.userData.own) o.geometry.dispose(); }); }
  decorG = new THREE.Group(); var N = S.N, span = N + 4, lines = findPaths(), pp = []; lines.forEach(function(l){ l.forEach(function(p){ pp.push(p); }); });
  // surface : anneaux du centre vers le bord, puis lèvre d'herbe qui retombe
  var NA = 200, NR = Math.round(N * 8), pos = [], uv = [], idx = [], hs = [], cx = 0;
  for (var j = 0; j <= NR + 3; j++) for (var i = 0; i <= NA; i++) { var th = (i % NA) / NA * Math.PI * 2, R = rimR(th), lipJ = j - NR, r = lipJ <= 0 ? R * j / NR : R + [0, .05, .04, -.02][lipJ], x = Math.cos(th) * r, z = Math.sin(th) * r;
    var h = lipJ <= 0 ? heightAt(x, z) : hs[(NR) * (NA + 1) + i] - [0, .05, .11, .16][lipJ] - (lipJ > 1 ? vnoise(Math.cos(th) * 16, 2, Math.sin(th) * 16) * .2 : 0); if (lipJ === 3) h = Math.min(h, -.34 - vnoise(Math.cos(th) * 16, 2, Math.sin(th) * 16) * .14); hs.push(h); pos.push(x, h, z); uv.push(x / span + .5, .5 - z / span); }
  for (var a = 0; a < NR + 3; a++) for (var b = 0; b < NA; b++) { var q = a * (NA + 1) + b, w = q + NA + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
  var gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(idx); gg.computeVertexNormals();
  if (!groundMat) groundMat = new THREE.MeshStandardMaterial({ roughness:1, side:THREE.DoubleSide }); groundMat.map = paintGround(span, lines); groundMat.needsUpdate = true;
  var gm = mesh(gg, groundMat); gm.userData.own = true; gm.castShadow = false; decorG.add(gm);
  function pathD(x, z){ var m = 9; for (var i = 0; i < pp.length; i++) { var dx = x - pp[i].x, dz = z - pp[i].z, d = dx*dx + dz*dz; if (d < m) m = d; } return Math.sqrt(m); }
  // brins : une seule géométrie, dessinée des milliers de fois ; le vent est calculé par la carte graphique
  if (!bladeGeo) { var P = [], K = [], No = []; [0, 2.1, 4.2].forEach(function(t, n){ var c = Math.cos(t), s = Math.sin(t), lean = .25 + n * .1; var A = [[-.13,0,0],[.13,0,0],[0,1 - n * .15,lean]].map(function(v){ return [v[0]*c - v[2]*s + s * -.12, v[1], v[0]*s + v[2]*c + c * .12]; });
      [[0,1,2],[1,0,2]].forEach(function(f){ f.forEach(function(ix){ P.push.apply(P, A[ix]); var l = ix === 2 ? 1.25 : .62; K.push(l, l, l * .9); No.push(0, 1, 0); }); }); });
    bladeGeo = new THREE.BufferGeometry(); bladeGeo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); bladeGeo.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); bladeGeo.setAttribute("normal", new THREE.Float32BufferAttribute(No, 3));
    bladeMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1 });
    bladeMat.onBeforeCompile = function(sh){ sh.uniforms.uT = windU; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvec3 ip = instanceMatrix[3].xyz; float gust = sin(uT * 0.9 + ip.x * 0.8 + ip.z * 0.55) * 0.5 + 0.5; transformed.xz += vec2(0.22 + 0.16 * sin(uT * 3.1 + ip.x * 4.0), 0.12) * gust * position.y * position.y;"); }; }
  var Rb = seeded(N * 13 + 1), max = N * N * 190, B = [], half = N/2 + 1.3, o3 = new THREE.Object3D(), col = new THREE.Color(), g1 = C(0x4f7d39), g2 = C(0x8fb556), g3 = C(0xb9c46a);
  for (var n = 0; n < max; n++) { var bx = Rb(-half, half), bz = Rb(-half, half), u1 = Rb(0, 1), u2 = Rb(0, 1), u3 = Rb(0, 6.28), dn = vnoise(bx * 1.3 + 9, 2, bz * 1.3); if (dn + u1 * .5 < .52) continue; var dE = rimR(Math.atan2(bz, bx)) - Math.hypot(bx, bz); if (dE < -.02) continue;
    var bd = busyDist(bx, bz); if (bd < -.04) continue; var sd = riverSD(bx, bz); if (sd < .07) continue; if (pathD(bx, bz) < .13 + u2 * .05) continue; B.push([bx, heightAt(bx, bz, sd) - .006, bz, (.045 + dn * .075) * (.7 + u2 * .6) * (dE < .12 ? 1.35 : 1), u3, dn * .7 + u1 * .5]); }
  var bm = new THREE.InstancedMesh(bladeGeo, bladeMat, B.length); B.forEach(function(e, i){ o3.position.set(e[0], e[1], e[2]); o3.rotation.set(0, e[4], 0); o3.scale.set(.13, e[3], .13); o3.updateMatrix(); bm.setMatrixAt(i, o3.matrix); col.copy(g1).lerp(g2, clamp01(e[5])); if (e[5] > .95) col.lerp(g3, .5); bm.setColorAt(i, col); });
  bm.receiveShadow = true; bm.frustumCulled = false; decorG.add(bm);
  // fleurs : en nappes d'une même couleur, comme dans un vrai pré
  var F = [], FC = [0xfaf5e8, 0xf2d06b, 0xeeb0c2, 0xbfaee6].map(C); for (var f = 0; f < N * N * 26; f++) { var fx = Rb(-half, half), fz = Rb(-half, half), pn = vnoise(fx * .75 + 31, 8, fz * .75), uc = Rb(0, 1); if (pn < .63 || rimR(Math.atan2(fz, fx)) - Math.hypot(fx, fz) < .1 || busyDist(fx, fz) < .02) continue; var fs = riverSD(fx, fz); if (fs < .1 || pathD(fx, fz) < .17) continue;
    F.push([fx, heightAt(fx, fz, fs) + .05 + uc * .035, fz, Math.floor(vnoise(fx * .4 + 3, 4, fz * .4) * 7) % 4]); }
  if (F.length) { var fm = new THREE.InstancedMesh(new THREE.SphereGeometry(.017, 6, 3, 0, 6.2832, 0, 1.6), M(0xffffff, { flatShading:false }), F.length); F.forEach(function(e, i){ o3.position.set(e[0], e[1], e[2]); o3.rotation.set(0, 0, 0); o3.scale.set(1, .6, 1); o3.updateMatrix(); fm.setMatrixAt(i, o3.matrix); fm.setColorAt(i, FC[e[3]]); }); fm.frustumCulled = false; decorG.add(fm); }
  // frange d'herbe qui retombe tout autour de l'île
  var fr = new THREE.InstancedMesh(bladeGeo, bladeMat, N * 190), eu = new THREE.Euler(0, 0, 0, "YXZ"); for (var q2 = 0; q2 < N * 190; q2++) { var tq = Rb(0, 6.2832), rq = rimAt(tq, .035), dq = Rb(0, 1), hq = heightAt(rq.x, rq.z) - .02 - dq * .15; if (rq.z > 0 && Math.abs(rq.x - lip.x) < .42) hq = -9;
    eu.set(1.0 + dq * 1.5 + Rb(-.25, .25), Math.atan2(rq.nx, rq.nz) + Rb(-.4, .4), 0); o3.position.set(rq.x, hq, rq.z); o3.quaternion.setFromEuler(eu); o3.scale.set(.17, Rb(.12, .26), .12); o3.updateMatrix(); fr.setMatrixAt(q2, o3.matrix); fr.setColorAt(q2, col.copy(g1).lerp(g2, clamp01(1 - dq * .8 + Rb(-.2, .2)))); }
  o3.quaternion.identity(); fr.frustumCulled = false; fr.receiveShadow = true; decorG.add(fr);
  // pas de pierre
  var St = [], Rp = seeded(3); lines.forEach(function(l){ for (var i = 1; i < l.length - 1; i += 3) { var p = l[i], p2 = l[i + 1], sx = p2.z - p.z, sz = -(p2.x - p.x), m = Math.hypot(sx, sz) || 1, off = Rp(-.035, .035); p = { x:p.x + sx/m*off, z:p.z + sz/m*off }; if (St.some(function(s){ return Math.hypot(s[0] - p.x, s[2] - p.z) < .13; })) continue; if (riverSD(p.x, p.z) < .06) continue; St.push([p.x, heightAt(p.x, p.z) + .004, p.z, Rp(.056, .078), Rp(0, 6), Rp(.82, 1.08)]); } });
  if (St.length) { var sm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.9, 1, 1, 7), M(0xffffff), St.length), sc0 = C(0xa9a196); St.forEach(function(e, i){ o3.position.set(e[0], e[1], e[2]); o3.rotation.set(0, e[4], 0); o3.scale.set(e[3], .022, e[3] * .82); o3.updateMatrix(); sm.setMatrixAt(i, o3.matrix); sm.setColorAt(i, col.copy(sc0).multiplyScalar(e[5])); }); sm.receiveShadow = true; sm.frustumCulled = false; decorG.add(sm); }
  scene.add(decorG); }
var currentN = 0; var _bi = buildIsland; buildIsland = function(){ _bi(); currentN = S.N; decor(); };
function puff(p){ for (var i = 0; i < 14; i++) { var s = mesh(new THREE.IcosahedronGeometry(rnd(.05,.1), 0), M(0xfff6ea, { roughness:1 }).clone(), p.x, .1, p.z);
    s.material.transparent = true; s.castShadow = false; s.userData = { v:new THREE.Vector3(rnd(-1,1), rnd(.8,1.8), rnd(-1,1)), t0:clock.elapsedTime }; scene.add(s); puffs.push(s); } }

/* ---------- boutique et sélection ---------- */
var thumbs = null;
function makeThumbs(){ thumbs = {}; var r = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true }); r.setSize(128, 128); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping;
  var s = new THREE.Scene(); s.add(new THREE.HemisphereLight(C(0xfff1e0), C(0x6b5040), .9)); var d = new THREE.DirectionalLight(C(0xffc690), 1.5); d.position.set(4, 6, 5); s.add(d);
  var cam = new THREE.PerspectiveCamera(30, 1, .1, 50);
  CAT.forEach(function(b){ var o = makers[b.id](); o.rotation.y = -.35; s.add(o); var bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), m = Math.max(sz.x, sz.y, sz.z);
    cam.position.copy(c).add(new THREE.Vector3(1, .8, 1.15).normalize().multiplyScalar(m * 2.3 + .4)); cam.lookAt(c); r.render(s, cam); thumbs[b.id] = r.domElement.toDataURL(); s.remove(o); });
  r.dispose(); }
function renderShop(){ if (!ready) return; if (!thumbs) makeThumbs(); var box = $("isl-shop"); box.innerHTML = "";
  CAT.forEach(function(b){ var poor = S.bricks < b.cost, btn = document.createElement("button"); btn.type = "button"; btn.className = "isl-item" + (poor ? " poor" : "");
    btn.setAttribute("aria-pressed", String(!!(mode && mode.buy === b.id)));
    btn.innerHTML = '<img alt="" src="' + thumbs[b.id] + '"><span>' + b.name + '</span><span class="c">' + fmt(b.cost) + '</span>';
    btn.title = poor ? "Il te manque " + fmt(b.cost - S.bricks) + " briques" : "Acheter " + b.name;
    btn.onclick = function(){ if (poor) { toast("Il te manque " + fmt(b.cost - S.bricks) + " briques (" + Math.ceil((b.cost - S.bricks) / 25) + " pomodoros)"); return; }
      selected = null; mode = (mode && mode.buy === b.id) ? null : { buy:b.id }; renderShop(); renderChip(); };
    box.appendChild(btn); });
  $("isl-hint").textContent = mode && mode.buy ? "Clique une case libre pour poser : " + BY[mode.buy].name + " (" + fmt(BY[mode.buy].cost) + " briques). Échap pour annuler."
    : mode && mode.move ? "Clique une case libre pour déplacer : " + BY[S.tiles[mode.move].id].name + "." : "Choisis un élément, puis clique une case libre pour le poser. Clique un bâtiment pour le tourner, le déplacer ou le démolir.";
  labels(); }
var glide = null, near = false;
function overview(){ if (near) { near = false; glide = { t:new THREE.Vector3(0, -.7, 0), r:camDist() }; } }
function renderChip(){ var el = $("isl-chip"); demoArm = false;
  if (!selected || !S.tiles[selected]) { el.hidden = true; ring && (ring.visible = false); return; }
  var b = BY[S.tiles[selected].id], back = Math.floor(b.cost / 2);
  el.innerHTML = '<b>' + b.name + '</b><button type="button" class="btn-ghost" data-a="see">Voir de près</button><button type="button" class="btn-ghost" data-a="rot">Tourner</button><button type="button" class="btn-ghost" data-a="move">Déplacer</button>' +
    '<button type="button" class="btn-ghost" data-a="demo">Démolir (+' + fmt(back) + ')</button><button type="button" class="btn-ghost" data-a="x" aria-label="Fermer">×</button>';
  el.hidden = false; if (ring) { ring.position.copy(tilePos(selected)).setY(.016); ring.visible = true; } }
$("isl-chip").addEventListener("click", function(e){ var b = e.target.closest("button"); if (!b || !selected) return; var a = b.dataset.a, v = S.tiles[selected];
  if (a === "x") { selected = null; overview(); renderChip(); return; }
  if (a === "see") { glide = { t:tilePos(selected).setY(.38), r:5.6 }; near = true; return; }
  if (a === "rot") { v.r = ((v.r || 0) + 1) % 4; save(); placed[selected].rotation.y = v.r * Math.PI / 2; return; }
  if (a === "move") { mode = { move:selected }; selected = null; renderChip(); renderShop(); return; }
  if (a === "demo") { if (!demoArm) { demoArm = true; b.textContent = "Confirmer ? +" + fmt(Math.floor(BY[v.id].cost / 2)); return; }
    var back = Math.floor(BY[v.id].cost / 2), wasGarden = v.id === "potager"; S.bricks += back; delete S.tiles[selected]; scene.remove(placed[selected]); delete placed[selected];
    puff(tilePos(selected)); decor(); selected = null; save(); if (wasGarden) syncSheep(); renderChip(); renderShop(); toast("+" + fmt(back) + " briques récupérées"); } });
function tileFromEvent(e){ var r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left)/r.width*2 - 1, -(e.clientY - r.top)/r.height*2 + 1);
  ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(plane, hit)) return null; var o = (S.N - 1)/2, i = Math.round(hit.x + o), j = Math.round(hit.z + o);
  return (i >= 0 && j >= 0 && i < S.N && j < S.N) ? i + "," + j : null; }
function pointer(){ var el = renderer.domElement, down = null;
  el.addEventListener("pointerdown", function(e){ down = { x:e.clientX, y:e.clientY }; lastTouch = clock.elapsedTime; glide = null; if (intro) endIntro(); });
  el.addEventListener("wheel", function(){ lastTouch = clock.elapsedTime; glide = null; if (intro) endIntro(); }, { passive:true });
  el.addEventListener("pointermove", function(e){ if (!inBig) return; var k = tileFromEvent(e), free = k && !S.tiles[k] && !river[k];
    marker.visible = !!(mode && k); if (k) { marker.position.copy(tilePos(k)).setY(.015); marker.material.color.copy(C(free ? 0x6fcf6a : 0xe0533c)); }
    el.style.cursor = k && !river[k] ? "pointer" : "grab"; });
  el.addEventListener("pointerup", function(e){ if (!inBig || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return; var k = tileFromEvent(e); if (!k || river[k]) return;
    if (mode && mode.buy) { if (S.tiles[k]) { toast("Case occupée"); return; } var b = BY[mode.buy]; if (S.bricks < b.cost) { mode = null; renderShop(); return; }
      S.bricks -= b.cost; S.tiles[k] = { id:b.id, r:0 }; save(); place(k, true); decor(); puff(tilePos(k)); if (b.id === "potager") syncSheep(); mode = null; marker.visible = false; renderShop(); toast("Posé : " + b.name); return; }
    if (mode && mode.move) { if (S.tiles[k]) { toast("Case occupée"); return; } var from = mode.move; S.tiles[k] = S.tiles[from]; delete S.tiles[from];
      scene.remove(placed[from]); delete placed[from]; place(k, true); decor(); save(); syncSheep(); mode = null; marker.visible = false; renderShop(); return; }
    if (S.tiles[k]) { selected = k; renderChip(); } else { selected = null; overview(); renderChip(); } }); }

/* ---------- boucle ---------- */
function frame(){
  requestAnimationFrame(frame);
  var home = !$("module-home").hidden, shown = !document.hidden && (home ? performance.now() < homeUntil : !$("module-focus").hidden);
  if (!inBig && !(shown && visibleMini)) { clock.getDelta(); return; }
  var dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime, k = 1 - Math.pow(.02, dt);
  if (Math.floor(t) % 30 === 0 && S.light === "auto") { var lm = lightMode(); if (PRE[lm] && !tgt.sun.equals(new THREE.Vector3().fromArray(PRE[lm].sun))) { setMode(lm); skyClass(); } }
  cur.sun.lerp(tgt.sun, k); cur.sunC.lerp(tgt.sunC, k); cur.hs.lerp(tgt.hs, k); cur.hg.lerp(tgt.hg, k); cur.fog.lerp(tgt.fog, k); cur.fall.lerp(tgt.fall, k);
  cur.sunI += (tgt.sunI - cur.sunI) * k; cur.hi += (tgt.hi - cur.hi) * k; cur.exp += (tgt.exp - cur.exp) * k; cur.night += (tgt.night - cur.night) * k;
  sun.position.copy(cur.sun); sun.color.copy(cur.sunC); sun.intensity = cur.sunI; hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi;
  var cd = camera.position.length(); scene.fog.near = cd + S.N * .85; scene.fog.far = cd * 1.6 + S.N * 3.6;
  scene.fog.color.copy(cur.fog); renderer.toneMappingExposure = cur.exp; var n = cur.night;
  cur.skyT.lerp(tgt.skyT, k); cur.skyH.lerp(tgt.skyH, k); cur.skyB.lerp(tgt.skyB, k); cur.cloud.lerp(tgt.cloud, k); cur.shaft += (tgt.shaft - cur.shaft) * k;
  var su = sky.material.uniforms; su.top.value.copy(cur.skyT); su.hor.value.copy(cur.skyH); su.bot.value.copy(cur.skyB); su.sunDir.value.copy(cur.sun);
  su.sunCol.value.copy(cur.sunC).convertLinearToSRGB().multiplyScalar(.9 - n * .35); su.night.value = n; su.time.value = t;
  fillL.position.set(-cur.sun.x, 5, -cur.sun.z); fillL.color.copy(cur.hs); fillL.intensity = .14 + n * .1;
  haloMat.opacity = .02 + n * .42;
  var sd = tmp.copy(cur.sun).normalize(), toCam = new THREE.Vector3(), ax = new THREE.Vector3(), az = new THREE.Vector3();
  shafts.forEach(function(m){ var u = m.userData, cpos = u.b.clone().addScaledVector(sd, u.L * .5);
    toCam.copy(camera.position).sub(cpos); ax.crossVectors(sd, toCam).normalize(); az.crossVectors(ax, sd);
    m.matrix.makeBasis(ax, sd, az).scale(new THREE.Vector3(u.w, u.L, 1)).setPosition(cpos); m.matrixWorldNeedsUpdate = true;
    m.material.opacity = cur.shaft * (.55 + .45 * Math.sin(t * .23 + u.ph)); m.material.color.copy(cur.sunC).lerp(white, .35); m.visible = cur.shaft > .005; });
  if (motes) { var mp = motes.geometry.attributes.position, mb = motes.userData.base;
    for (var mi = 0; mi < mb.length; mi++) { var q = mb[mi]; mp.setXYZ(mi, q[0] + Math.sin(t * .11 + q[3]) * .6, q[1] + Math.sin(t * .17 + q[3] * 2) * .25, q[2] + Math.cos(t * .09 + q[3]) * .6); }
    mp.needsUpdate = true; motes.material.opacity = (1 - n) * .55 * (.5 + cur.shaft * 3); }
  glints.forEach(function(g){ var s = Math.max(0, Math.sin(t * g.sp + g.ph)); g.s.material.opacity = Math.pow(s, 10) * (1 - n * .8) * .9; });
  windowMat.emissiveIntensity = .06 + n * 1.5; shojiMat.emissiveIntensity = n * .9; lampMat.emissiveIntensity = .25 + n * 2.2; poolMat.opacity = n * .2; waterMat.emissiveIntensity = .14;
  windU.value = reduce ? t * .25 : t; var cu = cloudSea.material.uniforms; cu.lit.value.copy(cur.cloud).convertLinearToSRGB().lerp(cur.skyH, .12); cu.shd.value.copy(cur.skyT).lerp(cur.skyB, .62); cu.sd.value.set(cur.sun.x, cur.sun.z).normalize();
  if (fall) {
    fall.swirls.forEach(function(w){ w.u += w.sp * dt; if (w.u > 1) { w.u = rnd(.3, .5); w.dx = rnd(-.25,.25); } var p = fall.curve.getPoint(w.u);
      w.s.position.set(p.x + w.dx, p.y, p.z + .04); w.s.scale.setScalar(.2 + w.u * .9); w.s.material.opacity = Math.sin(Math.min(1, w.u) * Math.PI) * .22; w.s.material.color.copy(cur.fall); }); }
  if (bank) { mistCol.copy(cur.cloud);  bank.g.rotation.y = t * .015;
    bank.items.forEach(function(b){ b.s.position.set(b.base.x + Math.sin(t * .25 + b.ph) * .25, b.base.y + Math.sin(t * .35 + b.ph) * .12, b.base.z + Math.cos(t * .22 + b.ph) * .25); b.s.scale.setScalar(b.sz * (1 + Math.sin(t * .4 + b.ph) * .08));
      // une nappe trop près de la caméra s'efface au lieu de boucher la vue
      var dc = b.s.position.distanceTo(camera.position) - b.sz * .5; b.s.material.color.copy(mistCol); b.s.material.opacity = b.op * Math.min(1, Math.max(0, (dc - 1.5) / 5)); }); }
  if (marker.visible) marker.material.opacity = .55 + Math.sin(t * 3) * .35;
  Object.keys(placed).forEach(function(key){ var o = placed[key];
    if (o.userData.pop != null) { var f = Math.min(1, (t - o.userData.pop) / .55), s = 1 + 2.2 * Math.pow(f - 1, 3) + 1.2 * Math.pow(f - 1, 2); o.scale.setScalar(f >= 1 ? 1 : Math.max(.01, s)); if (f >= 1) o.userData.pop = null; }
    if (o.userData.tick) o.userData.tick(t);
    if (o.userData.cherry && petals.length < 140 && Math.random() < dt * 2) { var p = new THREE.Mesh(petalGeo(), M(0xf6bfd0, { side:THREE.DoubleSide, flatShading:false }));
      p.position.copy(o.position).add(tmp.set(rnd(-.3,.3), rnd(.7,1.05), rnd(-.3,.3))); p.rotation.set(rnd(0,3), rnd(0,3), 0); p.userData = { vy:rnd(.08,.16), ph:rnd(0,6), rest:0 }; scene.add(p); petals.push(p); } });
  for (var i = petals.length - 1; i >= 0; i--) { var pe = petals[i], u = pe.userData;
    if (pe.position.y > .012) { pe.position.y -= u.vy * dt; pe.position.x += Math.sin(t * 1.5 + u.ph) * .12 * dt + .05 * dt; pe.position.z += Math.cos(t * 1.3 + u.ph) * .1 * dt; pe.rotation.x += dt * 2; pe.rotation.y += dt; }
    else { pe.rotation.set(-Math.PI/2, 0, u.ph); u.rest += dt; if (u.rest > 3) { scene.remove(pe); petals.splice(i, 1); } } }
  for (var j = puffs.length - 1; j >= 0; j--) { var pf = puffs[j], a = t - pf.userData.t0; pf.position.addScaledVector(pf.userData.v, dt); pf.userData.v.y -= 1.8 * dt;
    pf.material.opacity = Math.max(0, .9 - a * 1.2); pf.scale.setScalar(1 + a * 1.5); if (a > .8) { scene.remove(pf); puffs.splice(j, 1); } }
  koi.forEach(function(f){ var a2 = t * f.sp + f.ph; f.g.position.set(f.c.x + Math.cos(a2) * f.r, WL + .002, f.c.z + Math.sin(a2) * f.r);
    f.g.rotation.y = Math.atan2(-(Math.cos(a2) * f.sp), -Math.sin(a2) * f.sp); f.g.userData.tail.rotation.y = Math.sin(t * 9 + f.ph) * .5; });
  drifters.forEach(function(d){ if (!lip) return;
    if (!d.fall) { d.s += d.sp * dt; if (d.s >= 1) d.fall = .02; else { var rp = riverPoint(d.s); d.g.position.set(rp.x + Math.sin(t + d.sp * 50) * .07, WL + .012, rp.z); d.g.rotation.y += dt * .6; } }
    else { d.fall += dt * .45; var fp = fall.curve.getPoint(Math.min(1, d.fall)); d.g.position.set(fp.x + Math.sin(d.sp * 80) * .12, fp.y + .01, fp.z + .03); d.g.rotation.x += dt * 3;
      if (d.fall >= 1) { d.fall = 0; d.s = 0; d.g.rotation.set(0, 0, 0); } } });
  cranes.forEach(function(c){ var i2 = c.userData.i, a3 = t * .16 + i2 * .13, r = S.N * .5 + 2.6 + (i2 % 2) * .35, y = 3.6 + i2 * .12 + Math.sin(t * .6 + i2) * .15;
    c.position.set(Math.cos(a3) * r, y, Math.sin(a3) * r); c.rotation.y = Math.atan2(-Math.cos(a3), -Math.sin(a3)); c.rotation.z = Math.sin(t * .8 + i2) * .06;
    var fl2 = Math.sin(t * 4.2 + c.userData.ph) * .55; c.userData.wl.rotation.x = fl2; c.userData.wr.rotation.x = -fl2; });
  sheep.forEach(function(s){ var g = s.g;
    if (s.wait > 0) { s.wait -= dt; g.userData.head.rotation.z = -.55 + Math.sin(t * 5 + s.ph) * .08; if (s.wait <= 0) s.to = s.home.clone().add(tmp.set(rnd(-.4,.4), 0, rnd(-.4,.4))); }
    else { var dx = s.to.x - g.position.x, dz = s.to.z - g.position.z, dist = Math.hypot(dx, dz);
      if (dist < .02) s.wait = rnd(1.5, 4); else { var st2 = Math.min(dist, .16 * dt); g.position.x += dx/dist * st2; g.position.z += dz/dist * st2;
        var want2 = Math.atan2(-dz, dx), cr = g.rotation.y, dd2 = Math.atan2(Math.sin(want2 - cr), Math.cos(want2 - cr)); g.rotation.y = cr + dd2 * Math.min(1, dt * 5);
        g.userData.head.rotation.z = 0; g.position.y = heightAt(g.position.x, g.position.z) + Math.abs(Math.sin(t * 9 + s.ph)) * .008; } } });
  flies.forEach(function(f){ f.g.position.set(f.b.x + Math.sin(t * .7 + f.ph) * .4, f.b.y + Math.sin(t * 1.3 + f.ph) * .15, f.b.z + Math.cos(t * .6 + f.ph) * .4); f.g.material.opacity = n * (.5 + .5 * Math.sin(t * 3 + f.ph * 3)); });
  clouds.forEach(function(c){ var u2 = c.userData; u2.a += u2.sp * dt * (reduce ? .3 : 1); c.position.set(Math.cos(u2.a) * u2.r, u2.y, Math.sin(u2.a) * u2.r); c.rotation.y = -u2.a;
    u2.mat.color.copy(cur.cloud); u2.mat.opacity = .92 * Math.min(1, Math.max(0, (c.position.distanceTo(camera.position) - 5) / 7)); });
  island.children.forEach(function(r){ if (r.userData.base != null) r.position.y = r.userData.base + Math.sin(t * .8 + r.userData.ph) * .08; });
  if (inBig) { if (intro) stepIntro(t);
    else { controls.autoRotate = !reduce && !mode && !selected && t - lastTouch > 14; if (glide) stepGlide(dt); controls.autoRotateSpeed = .28; controls.update(); } }
  else { miniAngle += dt * (reduce ? 0 : .12); var R = camDist(); camera.position.set(Math.cos(miniAngle) * R, 8.6 + S.N * .3 + (reduce ? 0 : Math.sin(t * .21) * .35), Math.sin(miniAngle) * R); camera.lookAt(0, -1.1, 0); controls.target.set(0, -.2, 0); }
  if (post) { post.mat.uniforms.time.value = t; post.mat.uniforms.night.value = n;
    renderer.setRenderTarget(post.rt); renderer.render(scene, camera); post.quad.material = post.bm; var bu = post.bm.uniforms; for (var pa = 0; pa < 2; pa++) { var sp2 = 1 + pa * 1.2;
      bu.tex.value = pa ? post.b1.texture : post.rt.texture; bu.dir.value.set(post.bs[0] * sp2, 0); renderer.setRenderTarget(post.b2); renderer.render(post.scene, post.cam);
      bu.tex.value = post.b2.texture; bu.dir.value.set(0, post.bs[1] * sp2); renderer.setRenderTarget(post.b1); renderer.render(post.scene, post.cam); }
    var wantDof = mode || selected ? 0 : 1, du = post.mat.uniforms.dof; du.value += (wantDof - du.value) * k; post.quad.material = post.mat;   // net partout pendant qu'on construit
    renderer.setRenderTarget(null); renderer.render(post.scene, post.cam); }
  else renderer.render(scene, camera);
}
var _pg = null; function petalGeo(){ return _pg || (_pg = new THREE.PlaneGeometry(.04, .028)); }

// La carte de l'île suit la page : sur l'accueil et dans Focus. Sur l'accueil elle s'anime quelques secondes puis se fige (batterie).
$("isl-card").addEventListener("pointerenter", function(){ wakeHome(3000); });
window.placeIsland = function(page){
  var slot = page === "home" ? $("isl-slot-home") : page === "focus" ? $("isl-slot-focus") : null; if (!slot) return;
  if ($("isl-card").parentNode !== slot) slot.appendChild($("isl-card"));
  if (!window.THREE) return;
  if (ready) { resize(); wakeHome(5000); }
  else setTimeout(function(){ if (!ready && !slot.closest("[hidden]")) { init(); wakeHome(6000); } }, page === "home" ? 350 : 0);   // la page s'affiche d'abord, la 3D ensuite
};
})();
