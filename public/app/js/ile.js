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
  if (mode || selected) { mode = null; selected = null; renderShop(); renderChip(); return; }
  closeIsland(); });
function openIsland(){
  if (!window.THREE) { toast("L'île a besoin d'internet pour s'afficher"); return; }
  $("isl-ov").hidden = false; document.body.style.overflow = "hidden"; init(); inBig = true; mount(); startIntro(); renderShop(); renderChip(); labels(); skyClass();
  setTimeout(function(){ $("isl-close").focus(); }, 30); }
function closeIsland(){ $("isl-ov").hidden = true; document.body.style.overflow = ""; inBig = false; intro = null; mode = null; selected = null; renderChip(); if (ready) mount(); }
$("isl-grow").addEventListener("click", function(){ var g = GROW[S.N]; if (!g) return;
  if (S.bricks < g) { toast("Il te manque " + fmt(g - S.bricks) + " briques"); return; }
  S.bricks -= g; S.N++; save(); buildIsland(); relocate(); syncSheep(); labels(); renderShop(); toast("Ton île passe à " + S.N + "×" + S.N); });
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
  camera = new THREE.PerspectiveCamera(34, 1, .1, 200); camera.position.set(10, 7.6, 10.5);
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false; controls.minDistance = 6; controls.maxDistance = 40;
  controls.maxPolarAngle = 1.36; controls.target.set(0, -.2, 0); controls.enabled = false;
  hemi = new THREE.HemisphereLight(C(0xffcf9a), C(0x5a3a2c), .6); scene.add(hemi);
  sun = new THREE.DirectionalLight(C(0xffa75a), 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  sc = sun.shadow.camera; sc.near = .5; sc.far = 50; scene.add(sun); scene.add(sun.target);
  clock = new THREE.Clock(); mistCol = new THREE.Color(); white = new THREE.Color(1,1,1); tmp = new THREE.Vector3();
  fillL = new THREE.DirectionalLight(C(0x9db4ff), .2); scene.add(fillL);   // contre-jour froid : détache les volumes à l'ombre
  // ciel (couleurs écran, sRGB) : zénith, horizon, dessous ; rayons de soleil et teinte des nuages
  PRE = {
    morning:{ sun:[6,10,5],   sunC:0xfff2de, sunI:1.25, hs:0xdcecff, hg:0x6b5a40, hi:.8,  exp:1.12, fog:0xdcebf3, fall:0xeaf7ff, night:0,
              skyT:0x86bde6, skyH:0xe4f0f2, skyB:0xf1eee3, shaft:.035, cloud:0xffffff },
    golden: { sun:[8,3.4,-5], sunC:0xffa257, sunI:2.0,  hs:0xffc994, hg:0x5a382a, hi:.62, exp:1.08, fog:0xf0b487, fall:0xffe2c2, night:.12,
              skyT:0x6f7fbc, skyH:0xffc98d, skyB:0xffe2b8, shaft:.12, cloud:0xfff1e4 },
    night:  { sun:[-6,9,4],   sunC:0x8ea6ff, sunI:.4,   hs:0x3a4a85, hg:0x1a1622, hi:.46, exp:1.0,  fog:0x1b2446, fall:0xa7bbef, night:1,
              skyT:0x060a1f, skyH:0x27325f, skyB:0x343f6c, shaft:0, cloud:0x4a5682 } };
  var p0 = PRE[lightMode()];
  cur = { sun:new THREE.Vector3().fromArray(p0.sun), sunC:C(p0.sunC), sunI:p0.sunI, hs:C(p0.hs), hg:C(p0.hg), hi:p0.hi, exp:p0.exp, fog:C(p0.fog), fall:C(p0.fall), night:p0.night,
          skyT:new THREE.Color(p0.skyT), skyH:new THREE.Color(p0.skyH), skyB:new THREE.Color(p0.skyB), shaft:p0.shaft, cloud:C(p0.cloud) };
  setMode(lightMode());
  materials(); makers = buildMakers(); makeSky(); makePost();
  marker = new THREE.Mesh(new THREE.RingGeometry(.4, .47, 4, 1).rotateZ(Math.PI/4).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:C(0x6fcf6a), transparent:true, opacity:.9 }));
  marker.visible = false; scene.add(marker);
  ring = new THREE.Mesh(new THREE.RingGeometry(.44, .5, 4, 1).rotateZ(Math.PI/4).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:C(0xffffff), transparent:true, opacity:.9 }));
  ring.visible = false; scene.add(ring);
  ray = new THREE.Raycaster(); ndc = new THREE.Vector2(); plane = new THREE.Plane(new THREE.Vector3(0,1,0), 0); hit = new THREE.Vector3();
  buildIsland(); relocate(); makeClouds(); makeCranes(); makeFlies(); makeShafts(); makeMotes(); rebuildAll(); pointer();
  if (window.ResizeObserver) { var ro = new ResizeObserver(resize); ro.observe($("isl-card")); ro.observe($("isl-big")); } window.addEventListener("resize", resize);
  if (window.IntersectionObserver) new IntersectionObserver(function(es){ visibleMini = es[0].isIntersecting; }).observe($("isl-card")); else visibleMini = true;
  mount(); requestAnimationFrame(frame);
}
function setMode(m){ var p = PRE[m];
  tgt = { sun:new THREE.Vector3().fromArray(p.sun), sunC:C(p.sunC), sunI:p.sunI, hs:C(p.hs), hg:C(p.hg), hi:p.hi, exp:p.exp, fog:C(p.fog), fall:C(p.fall), night:p.night,
          skyT:new THREE.Color(p.skyT), skyH:new THREE.Color(p.skyH), skyB:new THREE.Color(p.skyB), shaft:p.shaft, cloud:C(p.cloud) }; }
function mount(){ if (!ready) return; var host = inBig ? $("isl-big") : $("isl-mini"); if (renderer.domElement.parentNode !== host) host.appendChild(renderer.domElement);
  controls.enabled = inBig; if (!inBig) { marker.visible = false; ring.visible = false; } resize();
  if (inBig) { camera.position.setLength(camDist()); controls.update(); } }
// entrée en scène : la caméra descend du ciel en tournant et se pose sur l'île (on peut l'interrompre d'un clic)
function startIntro(){ if (!ready) return; lastTouch = clock.elapsedTime; if (reduce) return;
  var to = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); to.radius = camDist(); to.phi = 1.08;
  var from = new THREE.Spherical(to.radius * 1.4, .5, to.theta - 1.1);
  intro = { t0:clock.elapsedTime, from:from, to:to, tFrom:new THREE.Vector3(0, -1.6, 0), tTo:new THREE.Vector3(0, -.2, 0) }; controls.enabled = false; }
function stepIntro(t){ var u = Math.min(1, (t - intro.t0) / 3.2), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, s = new THREE.Spherical(
    intro.from.radius + (intro.to.radius - intro.from.radius) * e, intro.from.phi + (intro.to.phi - intro.from.phi) * e, intro.from.theta + (intro.to.theta - intro.from.theta) * e);
  controls.target.lerpVectors(intro.tFrom, intro.tTo, e); camera.position.setFromSpherical(s).add(controls.target); camera.lookAt(controls.target);
  if (u >= 1) endIntro(); }
function endIntro(){ intro = null; lastTouch = clock.elapsedTime; if (inBig) { controls.enabled = true; controls.update(); } }
// recul de la caméra : plus loin sur un écran étroit pour que l'île entière reste visible
function camDist(){ return (12.5 + S.N * .55) * Math.max(1, 1.25 / (camera.aspect || 1)); }
function resize(){ if (!ready) return; var host = renderer.domElement.parentNode; if (!host) return; var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix();
  if (post) { var pr = renderer.getPixelRatio(); post.rt.setSize(Math.round(w * pr), Math.round(h * pr)); post.mat.uniforms.res.value.set(w * pr, h * pr); } }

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
        "uniform sampler2D tex; uniform vec2 res; uniform float time, night; varying vec2 vUv;",
        "void main(){ vec3 c = texture2D(tex, vUv).rgb;",
        "  c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);",                                   // contraste en S, léger
        "  float l = dot(c, vec3(0.299, 0.587, 0.114));",
        "  c += mix(vec3(-0.006, 0.0, 0.018), vec3(0.016, 0.006, -0.012), smoothstep(0.15, 0.85, l)) * (1.0 - night * 0.6);",
        "  vec2 q = vUv - 0.5; q.x *= res.x / res.y * 0.82; float v = smoothstep(0.92, 0.28, length(q));",
        "  c *= mix(0.74 - night * 0.08, 1.0, v);",                                           // vignette
        "  float g = fract(sin(dot(floor(vUv * res) + fract(time) * 97.0, vec2(12.9898, 78.233))) * 43758.5453);",
        "  c += (g - 0.5) * 0.022;",                                                         // grain de pellicule
        "  gl_FragColor = vec4(c, 1.0); }"].join("\n") });
    var sc2 = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; sc2.add(quad);
    post = { rt:rt, mat:mat, scene:sc2, cam:new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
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
  haloMat = new THREE.SpriteMaterial({ map:softTex, color:C(0xffb766), transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  shadowMat = new THREE.MeshBasicMaterial({ map:softTex, color:0x1d130c, transparent:true, opacity:.34, depthWrite:false, fog:false });
  shadowGeo = new THREE.PlaneGeometry(1.08, 1.08).rotateX(-Math.PI/2);
}
/* ---------- outils des bâtiments ---------- */
// Fusionne toutes les pièces fixes d'un bâtiment en un objet par matière (bien plus léger à afficher).
// Les parties animées (userData.live) restent à part.
function bake(g){ g.updateMatrixWorld(true); var inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), buckets = {}, order = [];
  g.traverse(function(o){ if (o === g || !o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.live) return;
    for (var p = o.parent; p && p !== g; p = p.parent) if (p.userData.live) return;
    var k = o.material.uuid + (o.castShadow ? "s" : "n"); if (!buckets[k]) { buckets[k] = { m:o.material, cast:o.castShadow, list:[] }; order.push(k); } buckets[k].list.push(o); });
  order.forEach(function(k){ var b = buckets[k], pos = [], nor = [], uv = [], mtx = new THREE.Matrix4();
    b.list.forEach(function(o){ var gg = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); gg.applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld));
      var P = gg.attributes.position, Nn = gg.attributes.normal, U = gg.attributes.uv;
      for (var i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); if (Nn) nor.push(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); else nor.push(0, 1, 0); if (U) uv.push(U.getX(i), U.getY(i)); else uv.push(0, 0); }
      o.parent.remove(o); });
    var mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); mg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    var m = new THREE.Mesh(mg, b.m); m.castShadow = b.cast; m.receiveShadow = true; g.add(m); });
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
  function moss(g, r, x, z){ var e = mesh(new THREE.CircleGeometry(r, 12).rotateX(-Math.PI/2), M(0x5f8c40, { flatShading:false }), x || 0, .004, z || 0); e.castShadow = false; g.add(e); return e; }
  return {
  // Bosquet de bambous : tiges à nœuds, gaines, feuilles en lames, pousses et mousse au pied
  bambou:function(){ var g = new THREE.Group(), st = []; moss(g, .37);
    [[.2,.18,.05],[-.24,-.12,.04],[.05,-.27,.035]].forEach(function(p){ Sp(g, p[2], 0, M(0x8d877d), p[0], .015, p[1], 1.2, .6, 1); });
    for (var i = 0; i < 7; i++) { var h = rnd(.8, 1.3), s = new THREE.Group(); s.position.set(rnd(-.24,.24), 0, rnd(-.24,.24));
      Cy(s, .022, .03, h, 6, M(0x8bbb5c)); Cy(s, .034, .037, .07, 6, M(0xa8995a));
      for (var y = .16; y < h - .05; y += .17) Cy(s, .032, .032, .016, 6, M(0x5f8f42), 0, y, 0);
      for (var l = 0; l < 6; l++) { var bl = new THREE.ConeGeometry(.026, .24, 3); bl.translate(0, .12, 0); bl.scale(1, 1, .28);
        var lf = mesh(bl, M(l % 2 ? 0x6fa84d : 0x82b85a), 0, h * .5 + l * h * .085, 0); lf.rotation.set(0, rnd(0, 6), (l % 2 ? 1 : -1) * rnd(1.05, 1.4)); s.add(lf); }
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
      Sp(g, p[3] * .85, 1, M(0x2c5030), p[0], p[1] - .025, p[2], 1.3, .28, 1.1);
      for (var k = 0; k < 4; k++) Sp(g, p[3] * rnd(.5, .7), 1, M(k % 2 ? 0x3d6a38 : 0x4b7c41), p[0] + rnd(-.3,.3) * p[3], p[1] + rnd(0, .03), p[2] + rnd(-.3,.3) * p[3], 1.25, .42, 1.1); });
    Cy(g, .009, .009, .55, 5, M(0xb89a6a), -.3, 0, .04); B(g, .06, .012, .012, M(0xb89a6a), -.3, .53, .04);
    Sp(g, .09, 0, M(0x8d877d), .2, .04, -.15, 1.2, .6, 1); return bake(g); },
  // Cerisier : tronc et branches effilés, grappes de fleurs de plusieurs roses, tapis et pétales au sol
  cerisier:function(){ var g = new THREE.Group(), bark = M(0x4e3427), pinks = [0xf3b3c7, 0xf8cad7, 0xec9ab5, 0xfbe0e8];
    Tt(g, [[0,0,0],[.04,.25,0],[-.02,.48,.02],[.02,.6,0]], .07, .035, bark, 12);
    [[.28,.78,.05],[-.26,.8,.08],[.06,.82,-.26],[-.04,1.0,.02],[.1,.9,.25]].forEach(function(e, i){
      Tt(g, [[0,.5,0],[e[0]*.5, (e[1] + .5) / 2 + .04, e[2]*.5],[e[0], e[1], e[2]]], .03, .01, bark, 8);
      for (var q = 0; q < 5; q++) Sp(g, rnd(.08, .13), 1, M(pinks[(i + q) % 4]), e[0] + rnd(-.11,.11), e[1] + rnd(-.04,.09), e[2] + rnd(-.11,.11));
      Sp(g, .1, 1, M(0xd98aa5), e[0] * .9, e[1] - .08, e[2] * .9, 1, .6, 1); });
    var carpet = new THREE.Mesh(new THREE.CircleGeometry(.34, 20).rotateX(-Math.PI/2), M(0xf2c0ce, { flatShading:false })); carpet.position.y = .006; carpet.receiveShadow = true; g.add(carpet);
    for (var p = 0; p < 10; p++) { var a = rnd(0, 6.28), r = rnd(.36, .46), pe = mesh(new THREE.CircleGeometry(.018, 5).rotateX(-Math.PI/2), M(0xf6bfd0), Math.cos(a) * r, .007, Math.sin(a) * r); pe.castShadow = false; g.add(pe); }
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
    B(g, .76, .06, .66, M(STONE2)); B(g, .7, .14, .6, M(0x3b2c22), 0, .06, 0); B(g, .7, .16, .6, M(0xeee5d2), 0, .2, 0);
    [-.34, -.12, .12, .34].forEach(function(x){ B(g, .03, .3, .012, dark, x, .06, .302); }); B(g, .7, .03, .012, dark, 0, .2, .302); B(g, .7, .03, .012, dark, 0, .33, .302);
    [-.28, 0, .28].forEach(function(z){ B(g, .012, .3, .03, dark, .352, .06, z); }); B(g, .012, .03, .6, dark, .352, .2, 0);
    B(g, .17, .23, .01, M(0x5a4030), -.23, .06, .306); for (var s = 0; s < 4; s++) B(g, .006, .23, .004, dark, -.29 + s * .04, .06, .312);
    B(g, .15, .08, .01, windowMat, .18, .23, .306); for (var w = 0; w < 4; w++) B(g, .008, .08, .006, dark, .13 + w * .033, .23, .313);
    var rf = roofJ(1.1, .96, .46, 0xae8f60, { thatch:true, ridge:.38, under:0x4a3828 }); rf.position.y = .34; g.add(rf);
    B(g, .48, .06, .14, M(0x5a4632), 0, .77, 0);
    for (var k = 0; k < 4; k++) [-1, 1].forEach(function(sg){ var a = mesh(new THREE.BoxGeometry(.012, .13, .012), dark, -.18 + k * .12, .86, 0); a.rotation.x = sg * .5; g.add(a); });
    for (var r = 0; r < 2; r++) for (var c = 0; c < 3; c++) g.add(mesh(new THREE.CylinderGeometry(.022, .022, .2, 6).rotateX(Math.PI/2), M(c % 2 ? 0x9a7550 : 0x8a6744), .41, .025 + r * .044, -.1 + c * .046 + r * .022));
    Cy(g, .046, .05, .11, 10, M(WOOD), -.38, 0, .25); [.025, .08].forEach(function(y){ Cy(g, .052, .052, .01, 10, dark, -.38, y, .25); });
    g.userData.glow = [[.18,.27,.36,.9]]; return bake(g); },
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
    g.userData.tick = function(t){ piv.rotation.x = Math.sin(t*1.1) * .05; str.rotation.z = Math.sin(t * .9) * .1; }; return bake(g); },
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
      B(g, w * .34, h * .62, .008, M(0x5a2a22), 0, y + .015, w/2 + .002); B(g, w + .06, .035, w + .06, dark, 0, y + h, 0);
      var rf = roofJ(rw, rw, .08, ROOF, { lift:.05, th:.025 }); rf.position.y = y + h + .035; g.add(rf);
      [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(p){ Cy(g, .008, .013, .026, 6, gold, p[0] * rw/2 * .97, y + h + .035 + .05 - .045, p[1] * rw/2 * .97); });
      y += h + .09; }
    Cy(g, .012, .016, .42, 6, gold, 0, y - .02, 0); for (var i = 0; i < 9; i++) g.add(mesh(new THREE.TorusGeometry(.032 - i * .0018, .006, 4, 14).rotateX(Math.PI/2), gold, 0, y + .06 + i * .03, 0));
    Sp(g, .024, 1, gold, 0, y + .42, 0); g.add(mesh(new THREE.ConeGeometry(.014, .05, 6), gold, 0, y + .46, 0)); return bake(g); },
  // Château : base de pierre en talus, trois étages blancs à bandeau sombre, fenêtres, toits courbés, pignon décoratif, poissons dorés au faîte
  chateau:function(){ var g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.34, .47, .3, 4).rotateY(Math.PI/4), M(0x9b958a), 0, .15, 0));
    for (var b = 0; b < 3; b++) g.add(mesh(new THREE.CylinderGeometry(.35 + b * .043, .352 + b * .043, .008, 4).rotateY(Math.PI/4), M(0x847e74), 0, .27 - b * .09, 0));
    var y = .3; [[.52,.22,.8],[.42,.19,.66],[.32,.18,.52]].forEach(function(t, k){ var w = t[0], h = t[1];
      B(g, w, h, w, M(0xf3f0e8), 0, y, 0); B(g, w + .006, h * .32, w + .006, M(0x2c2a2c), 0, y, 0);
      [0, 1, 2, 3].forEach(function(sd){ var a = sd * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a);
        [-1, 1].forEach(function(s){ var off = s * w * .22, win = mesh(new THREE.BoxGeometry(.05, .055, .012), windowMat, nx * (w/2 + .002) + nz * off, y + h * .62, nz * (w/2 + .002) - nx * off);
          win.rotation.y = a; g.add(win); var fr = mesh(new THREE.BoxGeometry(.06, .008, .014), dark, win.position.x, y + h * .62 - .032, win.position.z); fr.rotation.y = a; g.add(fr); }); });
      var rf = roofJ(t[2], t[2], .14, 0x5a6470, { lift:.07, ridge:k === 2 ? .32 : 0, th:.03 }); rf.position.y = y + h; g.add(rf);
      if (k === 0) { var gb = prism(.2, .11, .1, M(0xf3f0e8)); gb.position.set(0, y + h + .025, w/2 + .07); g.add(gb); var gr = prism(.25, .135, .12, M(0x3c434b)); gr.position.set(0, y + h + .03, w/2 + .065); gr.scale.z = .5; g.add(gr); }
      y += h + (k === 2 ? .14 : .1); });
    [-1, 1].forEach(function(s){ var x = s * .085; Sp(g, .022, 0, gold, x, y + .015, 0, 1, 1.4, .8); var tl = mesh(new THREE.ConeGeometry(.018, .05, 4), gold, x - s * .012, y + .055, 0); tl.rotation.z = s * .5; g.add(tl); });
    return bake(g); },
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
function rounded(s, r){ var h = s/2, p = new THREE.Shape(); p.moveTo(-h+r, -h); p.lineTo(h-r, -h); p.quadraticCurveTo(h, -h, h, -h+r); p.lineTo(h, h-r);
  p.quadraticCurveTo(h, h, h-r, h); p.lineTo(-h+r, h); p.quadraticCurveTo(-h, h, -h, h-r); p.lineTo(-h, -h+r); p.quadraticCurveTo(-h, -h, -h+r, -h); return p; }
function ribbonTexture(){ var c = document.createElement("canvas"); c.width = 64; c.height = 256; var x = c.getContext("2d");
  x.fillStyle = "#4f9fc2"; x.fillRect(0, 0, 64, 256);
  var edge = x.createLinearGradient(0, 0, 64, 0); edge.addColorStop(0, "rgba(40,100,140,.55)"); edge.addColorStop(.18, "rgba(40,100,140,0)"); edge.addColorStop(.82, "rgba(40,100,140,0)"); edge.addColorStop(1, "rgba(40,100,140,.55)");
  x.fillStyle = edge; x.fillRect(0, 0, 64, 256);
  for (var i = 0; i < 26; i++) { var px = rnd(4, 60), len = rnd(50, 140), py = Math.random() * 256, light = i % 3 !== 0;
    var col = light ? "214,240,250" : "47,110,150", a = light ? rnd(.25, .5) : rnd(.2, .35);
    var gr = x.createLinearGradient(0, py, 0, py + len); gr.addColorStop(0, "rgba(" + col + ",0)"); gr.addColorStop(.5, "rgba(" + col + "," + a + ")"); gr.addColorStop(1, "rgba(" + col + ",0)");
    x.fillStyle = gr; var wv = rnd(2, 6); x.fillRect(px, py, wv, len); x.fillRect(px, py - 256, wv, len); }
  var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; return t; }
function soft(size, op){ var s = new THREE.Sprite(new THREE.SpriteMaterial({ map:softTex, color:0xffffff, transparent:true, opacity:op, depthWrite:false, fog:true })); s.scale.setScalar(size); return s; }
function makeKoi(i){ var g = new THREE.Group(), cols = [0xf2772a, 0xf6efe4, 0xe8442e];
  var body = mesh(new THREE.IcosahedronGeometry(.035, 1), M(cols[i % 3]), 0, 0, 0); body.scale.set(2.3, .6, .95); g.add(body);
  var tail = mesh(new THREE.ConeGeometry(.025, .05, 4).rotateZ(Math.PI/2), M(cols[i % 3]), -.09, 0, 0); tail.scale.z = .3; g.add(tail); g.userData.tail = tail; g.position.y = .012; return g; }
// contour arrondi finement découpé (les bords droits ont des points intermédiaires, pour pouvoir les sculpter)
function roundedFine(s, r){ var h = s/2, pts = [], C4 = [[h-r, h-r, 0], [-(h-r), h-r, Math.PI/2], [-(h-r), -(h-r), Math.PI], [h-r, -(h-r), Math.PI*1.5]];
  C4.forEach(function(c, i){ for (var a = 0; a < 8; a++) { var an = c[2] + a/8 * Math.PI/2; pts.push(new THREE.Vector2(c[0] + Math.cos(an)*r, c[1] + Math.sin(an)*r)); }
    var n2 = C4[(i+1) % 4], e0 = new THREE.Vector2(c[0] + Math.cos(c[2]+Math.PI/2)*r, c[1] + Math.sin(c[2]+Math.PI/2)*r), e1 = new THREE.Vector2(n2[0] + Math.cos(n2[2])*r, n2[1] + Math.sin(n2[2])*r);
    var m = Math.max(1, Math.round(e0.distanceTo(e1) / .2)); for (var k = 0; k < m; k++) pts.push(e0.clone().lerp(e1, k/m)); });
  return new THREE.Shape(pts); }
// herbe peinte : taches de verts, brins, trèfles et petites fleurs, bords plus sombres
function grassTexture(){ return canvasTex(1024, 1024, function(x, w, h){ var R = seeded(7);
  x.fillStyle = "#86b45e"; x.fillRect(0, 0, w, h);
  var greens = ["#7aa851", "#93c066", "#6f9c49", "#9bc76c", "#80ad55", "#a6cc77"];
  for (var i = 0; i < 320; i++) { var px = R(0, w), py = R(0, h), rr = R(25, 130), g = x.createRadialGradient(px, py, 0, px, py, rr);
    g.addColorStop(0, greens[i % 6]); g.addColorStop(1, "rgba(134,180,94,0)"); x.globalAlpha = R(.12, .3); x.fillStyle = g; x.fillRect(px - rr, py - rr, rr*2, rr*2); }
  x.globalAlpha = 1; x.lineCap = "round";
  for (var b = 0; b < 14000; b++) { var bx = R(0, w), by = R(0, h), dark = R(0, 1) < .55;
    x.strokeStyle = dark ? "rgba(70,112,46," + R(.18, .4).toFixed(2) + ")" : "rgba(196,226,140," + R(.15, .35).toFixed(2) + ")"; x.lineWidth = R(.8, 1.6);
    x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + R(-1.5, 1.5), by - R(2, 5)); x.stroke(); }
  for (var c = 0; c < 70; c++) { var cx = R(0, w), cy = R(0, h); x.fillStyle = "rgba(92,140,62,.45)";
    for (var k = 0; k < 10; k++) { x.beginPath(); x.arc(cx + R(-9, 9), cy + R(-9, 9), R(2, 3.5), 0, 7); x.fill(); } }
  var fl = ["#fbf6ea", "#f7e08a", "#f3c2d2", "#d9cff4"];
  for (var f = 0; f < 260; f++) { x.fillStyle = fl[f % 4]; x.globalAlpha = R(.55, .95); x.beginPath(); x.arc(R(0, w), R(0, h), R(1.4, 2.6), 0, 7); x.fill(); }
  x.globalAlpha = 1;
  [[0,0,70,0],[w,0,w-70,0],[0,0,0,70],[0,h,0,h-70]].forEach(function(e){ var g2 = x.createLinearGradient(e[0], e[1], e[2], e[3]);
    g2.addColorStop(0, "rgba(58,92,40,.42)"); g2.addColorStop(1, "rgba(58,92,40,0)"); x.fillStyle = g2; x.fillRect(0, 0, w, h); }); }); }
// falaise : strates de terre ondulées, cailloux, radicelles (se répète en largeur)
function cliffTexture(){ return canvasTex(512, 256, function(x, w, h){ var R = seeded(11);
  var bands = [[0,"#55402f"],[26,"#9c7a57"],[96,"#8d6c4d"],[140,"#7f6147"],[190,"#6d5542"],[236,"#5f4a3b"]];
  bands.forEach(function(b, i){ x.fillStyle = b[1]; x.beginPath(); x.moveTo(0, h);
    var k1 = 1 + (i % 3), k2 = 3 + i, a1 = R(3, 7), a2 = R(1, 3), p1 = R(0, 6), p2 = R(0, 6);
    for (var px = 0; px <= w; px += 4) x.lineTo(px, b[0] + (i ? Math.sin(px / w * Math.PI * 2 * k1 + p1) * a1 + Math.sin(px / w * Math.PI * 2 * k2 + p2) * a2 : 0));
    x.lineTo(w, h); x.closePath(); x.fill(); });
  for (var s = 0; s < 1600; s++) { x.fillStyle = R(0, 1) < .5 ? "rgba(50,32,22,.22)" : "rgba(214,176,128,.18)"; x.fillRect(R(0, w), R(20, h), R(1, 3), R(1, 2)); }
  for (var p = 0; p < 70; p++) { var px2 = R(0, w), py2 = R(70, h - 6), rx = R(3, 8), ry = rx * R(.55, .8);
    [px2, px2 - w, px2 + w].forEach(function(xx){ x.fillStyle = "#b8ab98"; x.beginPath(); x.ellipse(xx, py2, rx, ry, R(-.4, .4), 0, 7); x.fill();
      x.fillStyle = "rgba(60,44,34,.35)"; x.beginPath(); x.ellipse(xx + 1, py2 + ry * .5, rx, ry * .45, 0, 0, Math.PI); x.fill(); }); }
  x.strokeStyle = "rgba(48,32,22,.55)"; x.lineWidth = 1.2;
  for (var r = 0; r < 40; r++) { var rx2 = R(0, w), len = R(10, 46); x.beginPath(); x.moveTo(rx2, 18); x.quadraticCurveTo(rx2 + R(-8, 8), 18 + len/2, rx2 + R(-12, 12), 18 + len); x.stroke(); }
  var top = x.createLinearGradient(0, 0, 0, 30); top.addColorStop(0, "rgba(40,28,20,.6)"); top.addColorStop(1, "rgba(40,28,20,0)"); x.fillStyle = top; x.fillRect(0, 0, w, 30); }); }
// roche sculptée : cône renversé, bord du haut qui épouse l'île, bruit, couleurs par hauteur et mousse
function rockGeo(r, h, seed, squareTop){ var g = new THREE.ConeGeometry(r, h, squareTop ? 22 : 9, squareTop ? 11 : 5); g.rotateX(Math.PI);
  var pos = g.attributes.position, cols = [], cTop = C(0x8f735e), cMid = C(0x6f5b4f), cLow = C(0x4f4440), moss = C(0x5d7f43), tc = new THREE.Color();
  for (var i = 0; i < pos.count; i++) { var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), tn = (y + h/2) / h;
    if (squareTop) { var a = Math.atan2(z, x), sq = Math.min(1.24, 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))), k = Math.pow(tn, 2.2); x *= 1 + (sq - 1) * k; z *= 1 + (sq - 1) * k; }
    if (tn < .999) { var n = vnoise(x * 1.7 + seed, y * 1.9, z * 1.7), f = 1 + (n - .5) * .55 * (1 - tn * .5); x *= f; z *= f; y += (vnoise(x * 2.3, y + seed, z * 2.3) - .5) * .3 * (1 - tn); }
    pos.setXYZ(i, x, y, z);
    tc.copy(cLow).lerp(cMid, Math.min(1, tn * 1.6)); if (tn > .6) tc.lerp(cTop, (tn - .6) / .4);
    var m = vnoise(x * 3.1 + 9, y * 3.1, z * 3.1 + seed); if (m > .6 && tn > .25) tc.lerp(moss, Math.min(.75, (m - .6) * 4));
    tc.multiplyScalar(.9 + vnoise(x * 6, y * 6, z * 6) * .2); cols.push(tc.r, tc.g, tc.b); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return g; }
var rockMat = null;
function buildIsland(){
  if (island) scene.remove(island);
  computeRiver(); koi = []; drifters = []; glints = [];
  island = new THREE.Group(); var N = S.N, W = N + .6, span = W + .4, Rn = seeded(N * 977);
  if (!rockMat) rockMat = new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, roughness:.95 });
  // dessus : herbe peinte (la même texture couvre toute l'île)
  var gTex = grassTexture(); gTex.repeat.set(1/span, 1/span); gTex.offset.set(.5, .5);
  var gTop = new THREE.ExtrudeGeometry(rounded(W, .9), { depth:.2, bevelEnabled:true, bevelThickness:.09, bevelSize:.1, bevelSegments:4, curveSegments:14 });
  gTop.rotateX(-Math.PI/2); var top = mesh(gTop, [new THREE.MeshStandardMaterial({ map:gTex, roughness:.95 }), M(0x76a24d, { flatShading:false, roughness:.95 })]); top.position.y = -.29; island.add(top);
  // falaise : un seul bloc de terre en strates, au contour sculpté
  var depth = .8, cTex = cliffTexture(); cTex.wrapS = THREE.RepeatWrapping; cTex.repeat.set(.42, -1/depth); cTex.offset.set(0, 1/depth);
  var gE = new THREE.ExtrudeGeometry(roundedFine(W - .06, .9), { depth:depth, steps:7, bevelEnabled:false, curveSegments:8 });
  gE.rotateX(-Math.PI/2); var ep = gE.attributes.position;
  for (var i = 0; i < ep.count; i++) { var ex = ep.getX(i), ey = ep.getY(i), ez = ep.getZ(i), rr = Math.hypot(ex, ez) || 1, up = ey / depth;
    var dn = (vnoise(ex * 2.2, ey * 3.4, ez * 2.2) - .55) * .16 * (1 - up * up * .85) - (1 - up) * .05; ep.setX(i, ex + ex / rr * dn); ep.setZ(i, ez + ez / rr * dn); }
  gE.computeVertexNormals();
  var earth = mesh(gE, [M(0x5e4231), new THREE.MeshStandardMaterial({ map:cTex, roughness:1, flatShading:true })]); earth.position.y = -1.08; island.add(earth);
  // dessous : roche principale + pitons qui pendent
  var hR = W * .68, rock = mesh(rockGeo((W - .14) / 2, hR, 3.1, true), rockMat); rock.position.y = -1.06 - hR/2; island.add(rock);
  for (var sp = 0; sp < 7; sp++) { var an = sp / 7 * Math.PI * 2 + Rn(-.3, .3), rad = W * Rn(.2, .3), sh = Rn(.9, 2.3), sr = Rn(.3, .55);
    var stal = mesh(rockGeo(sr, sh, sp * 5.7, false), rockMat, Math.cos(an) * rad, -1.0 - sh/2 - Rn(0, .25), Math.sin(an) * rad); island.add(stal); }
  // racines qui pendent sous la terre, lianes qui coulent sur la falaise
  var rootM = M(0x6b4a33), vineM = M(0x4f8a3a), leafM = M(0x6aa64f), lc0 = tilePos(riverPath[riverPath.length - 1]);
  function rim(t, out){ var side = Math.floor(t) % 4, u = (t - Math.floor(t) - .5) * (W - 2.2), e = W/2 - .03 + out;
    return side === 0 ? { p:new THREE.Vector3(u, 0, e), n:new THREE.Vector3(0, 0, 1) } : side === 1 ? { p:new THREE.Vector3(e, 0, u), n:new THREE.Vector3(1, 0, 0) }
         : side === 2 ? { p:new THREE.Vector3(u, 0, -e), n:new THREE.Vector3(0, 0, -1) } : { p:new THREE.Vector3(-e, 0, u), n:new THREE.Vector3(-1, 0, 0) }; }
  function nearFall(p){ return p.z > W/2 - .5 && Math.abs(p.x - lc0.x) < .7; }
  for (var r2 = 0; r2 < 15; r2++) { var q = rim(Rn(0, 4), Rn(-.35, -.05)); if (nearFall(q.p)) continue; var L2 = Rn(.22, .85), y0 = -1.06;
    var c2 = new THREE.CatmullRomCurve3([ q.p.clone().setY(y0 + .04), q.p.clone().setY(y0 - L2 * .35).addScaledVector(q.n, Rn(.02, .12)).add(new THREE.Vector3(Rn(-.08,.08), 0, Rn(-.08,.08))),
      q.p.clone().setY(y0 - L2 * .7).addScaledVector(q.n, Rn(0, .15)), q.p.clone().setY(y0 - L2).addScaledVector(q.n, Rn(-.05, .1)).add(new THREE.Vector3(Rn(-.1,.1), 0, Rn(-.1,.1))) ]);
    var root = mesh(new THREE.TubeGeometry(c2, 10, Rn(.007, .014), 4, false), rootM); root.castShadow = false; island.add(root); }
  for (var v = 0; v < 13; v++) { var qv = rim(Rn(0, 4), .07); if (nearFall(qv.p)) continue; var Lv = Rn(.35, .95), pts = [];
    for (var s2 = 0; s2 <= 5; s2++) { var f2 = s2 / 5; pts.push(qv.p.clone().setY(-.08 - f2 * Lv).addScaledVector(qv.n, Math.sin(f2 * 3) * .02 + vnoise(v, f2 * 3, 1) * .05)
      .add(new THREE.Vector3(qv.n.z, 0, qv.n.x).multiplyScalar(Math.sin(f2 * 4 + v) * .06))); }
    var vc = new THREE.CatmullRomCurve3(pts); var vine = mesh(new THREE.TubeGeometry(vc, 12, .011, 4, false), vineM); vine.castShadow = false; island.add(vine);
    for (var lf = 0; lf < 6; lf++) { var lp = vc.getPoint(Rn(.05, 1)), leaf = mesh(new THREE.IcosahedronGeometry(Rn(.03, .05), 0), leafM, lp.x, lp.y, lp.z); leaf.scale.set(1, .55, 1); leaf.castShadow = false; island.add(leaf); } }
  // frange d'herbe qui déborde du bord
  var fringe = new THREE.InstancedMesh(new THREE.ConeGeometry(.028, 1, 3).rotateX(Math.PI).translate(0, -.5, 0), new THREE.MeshStandardMaterial({ color:0xffffff, roughness:.9, flatShading:true }), 220),
      dm = new THREE.Object3D(), fc = new THREE.Color(), fgs = [0x6f9c49, 0x5d8f3f, 0x7fae55, 0x4f7f37], nf = 0;
  for (var fr = 0; fr < 220; fr++) { var qf = rim(Rn(0, 4), Rn(.06, .12)); if (nearFall(qf.p)) continue;
    dm.position.set(qf.p.x, Rn(-.06, .02), qf.p.z); var tilt = Rn(.15, .6); dm.rotation.set(-qf.n.z * tilt, 0, qf.n.x * tilt); dm.scale.set(1, Rn(.08, .26), 1); dm.updateMatrix();
    fringe.setMatrixAt(nf, dm.matrix); fringe.setColorAt(nf, fc.copy(C(fgs[fr % 4]))); nf++; }
  fringe.count = nf; fringe.castShadow = false; fringe.receiveShadow = true; island.add(fringe);
  // îlots flottants autour, dont un avec son petit pin
  [[W*.64,-2.0,W*.2,.34],[-W*.62,-2.6,-W*.28,.26],[W*.1,-3.1,-W*.68,.22],[-W*.48,-1.5,W*.5,.18],[W*.55,-3.4,-W*.45,.14]].forEach(function(p, ix){
    var r = mesh(rockGeo(p[3], p[3] * 2.4, ix * 3.3, false), rockMat, p[0], p[1], p[2]);
    var cap = mesh(new THREE.CylinderGeometry(p[3]*.95, p[3]*.8, p[3]*.3, 8), M(0x86b45e), 0, p[3]*1.25, 0); r.add(cap);
    if (ix === 0) { var tree = makers.pin(); tree.scale.setScalar(.55); tree.position.y = p[3] * 1.4; r.add(tree); }
    if (ix === 1) { var lt = makers.lanterne(); lt.scale.setScalar(.45); lt.position.y = p[3] * 1.4; delete lt.userData.glow; r.add(lt); }
    r.userData.base = p[1]; r.userData.ph = rnd(0, 6); island.add(r); });
  for (var t = 0; t < 30; t++) { var a = rnd(0, 6.283), d = W/2 - rnd(.1, .22), x = Math.cos(a) * W, z = Math.sin(a) * W; x = Math.max(-d, Math.min(d, x)); z = Math.max(-d, Math.min(d, z));
    if (Math.abs(x) < d - .01 && Math.abs(z) < d - .01) { if (Math.abs(x) > Math.abs(z)) x = Math.sign(x) * d; else z = Math.sign(z) * d; }
    if (t % 3 === 0) { var st = mesh(new THREE.DodecahedronGeometry(rnd(.05,.09), 0), M(0x8d877d), x, .02, z); st.scale.y = .6; island.add(st); }
    else island.add(mesh(new THREE.ConeGeometry(.03, rnd(.1,.18), 4), M(0x5d8f3f), x, .06, z)); }
  // rivière : étang au fond, coude, puis cascade
  var lastKey = riverPath[riverPath.length - 1], pondKey = riverPath[0];
  riverPath.forEach(function(k){
    var c = tilePos(k), ij = k.split(",").map(Number), arms = [];
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(dv){ if (river[(ij[0]+dv[0]) + "," + (ij[1]+dv[1])]) arms.push(dv); });
    if (k === lastKey) arms.push([0, 1, 1]);
    if (k === pondKey) {
      island.add(mesh(new THREE.CircleGeometry(.46, 24).rotateX(-Math.PI/2), bedMat, c.x, .006, c.z));
      var w = new THREE.Mesh(new THREE.CircleGeometry(.4, 28).rotateX(-Math.PI/2), waterMat); w.position.set(c.x, .022, c.z); w.receiveShadow = true; island.add(w);
      for (var s = 0; s < 14; s++) { var an = s/14 * Math.PI * 2; var rk = mesh(new THREE.DodecahedronGeometry(rnd(.045,.075), 0), M(s % 2 ? 0x8d877d : 0x9d978b), c.x + Math.cos(an)*.44, .03, c.z + Math.sin(an)*.44); rk.scale.y = .65; island.add(rk); }
      [[.15,-.12,.06],[-.18,.05,.05],[.02,.2,.045]].forEach(function(l){ var pad = mesh(new THREE.CylinderGeometry(l[2], l[2], .008, 10, 1, false, .4, Math.PI*2 - .4), M(0x5f9a48), c.x + l[0], .03, c.z + l[1]); pad.castShadow = false; island.add(pad); });
      for (var f = 0; f < 3; f++) { var fish = makeKoi(f); island.add(fish); koi.push({ g:fish, c:c.clone(), r:rnd(.14,.27), sp:rnd(.5,.9) * (f % 2 ? 1 : -1), ph:rnd(0,6) }); }
    } else { island.add(mesh(new THREE.PlaneGeometry(.72,.72).rotateX(-Math.PI/2), bedMat, c.x, .006, c.z)); var wc = new THREE.Mesh(new THREE.PlaneGeometry(.56,.56).rotateX(-Math.PI/2), waterMat); wc.position.set(c.x, .022, c.z); wc.receiveShadow = true; island.add(wc); }
    arms.forEach(function(dv){ var len = dv[2] ? (W/2 - c.z) + .04 : .5, half = len/2;
      var gx = dv[0] !== 0 ? len : .56, gz = dv[1] !== 0 ? len : .56, bx = dv[0] !== 0 ? len : .72, bz = dv[1] !== 0 ? len : .72;
      var cx = c.x + dv[0] * half, cz = c.z + dv[1] * half; if (k === pondKey) { cx = c.x + dv[0] * (half + .1); cz = c.z + dv[1] * (half + .1); }
      island.add(mesh(new THREE.PlaneGeometry(bx, bz).rotateX(-Math.PI/2), bedMat, cx, .007, cz));
      var wa = new THREE.Mesh(new THREE.PlaneGeometry(gx, gz).rotateX(-Math.PI/2), waterMat); wa.position.set(cx, .021, cz); wa.receiveShadow = true; island.add(wa); }); });
  // cascade : ruban bleu qui se perd dans la brume
  var lc = tilePos(lastKey), zEdge = W/2 + .1;
  var curve = new THREE.CatmullRomCurve3([ new THREE.Vector3(lc.x, .027, zEdge - .14), new THREE.Vector3(lc.x, .02, zEdge + .02), new THREE.Vector3(lc.x, -.14, zEdge + .13),
    new THREE.Vector3(lc.x, -.6, zEdge + .22), new THREE.Vector3(lc.x, -1.6, zEdge + .32), new THREE.Vector3(lc.x, -2.9, zEdge + .4) ]);
  var segs = 60, vp = [], vu = [], vi = [], L = curve.getLength();
  for (var sg = 0; sg <= segs; sg++) { var uu = sg/segs, cp = curve.getPoint(uu), hw = .28 - uu * .05;
    vp.push(cp.x - hw, cp.y, cp.z, cp.x + hw, cp.y, cp.z); vu.push(0, uu * L * .9, 1, uu * L * .9);
    if (sg < segs) { var a0 = sg * 2; vi.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3); } }
  var rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(vp, 3)); rg.setAttribute("uv", new THREE.Float32BufferAttribute(vu, 2)); rg.setIndex(vi); rg.computeVertexNormals();
  var rtex = ribbonTexture();
  var rmat = new THREE.MeshStandardMaterial({ map:rtex, roughness:.18, metalness:.05, emissive:C(0x1f6688), emissiveIntensity:.35, transparent:true, opacity:.96, side:THREE.DoubleSide, depthWrite:false });
  rmat.onBeforeCompile = function(sh){
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vWy;").replace("#include <project_vertex>", "#include <project_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.0)).y;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vWy;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(-2.5, -.7, vWy);"); };
  island.add(new THREE.Mesh(rg, rmat));
  fall = { tex:rtex, mat:rmat, curve:curve, foam:[], swirls:[] };
  for (var fo = 0; fo < 6; fo++) { var sp1 = soft(rnd(.16,.26), .75), p1 = curve.getPoint(rnd(.04, .16)); sp1.position.set(p1.x + rnd(-.22,.22), p1.y + .04, p1.z + .03); island.add(sp1); fall.foam.push({ s:sp1, base:sp1.position.clone(), ph:rnd(0,6), sz:sp1.scale.x }); }
  for (var sw = 0; sw < 9; sw++) { var sp2 = soft(.2, 0); island.add(sp2); fall.swirls.push({ s:sp2, u:rnd(0, 1), sp:rnd(.18, .3), dx:rnd(-.18,.18) }); }
  lip = { x:lc.x, z:zEdge };
  // reflets de soleil qui scintillent sur l'eau
  var glintMat = new THREE.SpriteMaterial({ map:softTex, color:0xffffff, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  riverPath.forEach(function(k, ix){ var c = tilePos(k); for (var gq = 0; gq < 3; gq++) { var gm = glintMat.clone(), sg2 = new THREE.Sprite(gm);
    sg2.position.set(c.x + rnd(-.22, .22), .045, c.z + rnd(-.22, .22)); sg2.scale.setScalar(rnd(.07, .13)); island.add(sg2); glints.push({ s:sg2, ph:rnd(0, 6), sp:rnd(1.5, 3) }); } });
  // mer de brume sous l'île
  bank = { g:new THREE.Group(), items:[], mats:[.5, .68, .85].map(function(op){ return new THREE.SpriteMaterial({ map:softTex, color:0xffffff, transparent:true, opacity:op, depthWrite:false, fog:false }); }) };
  [[-1.6, .6, 1.6, 2.4], [-2.1, .95, 2.2, 3.4], [-2.8, 1.0, 2.6, 4.0], [-3.8, .9, 2.8, 4.4], [-4.9, .7, 2.6, 4.2]].forEach(function(Lr, li){
    [[0, li ? 2 : 0], [W * .42, 6 + li], [W * .78, 9 + li], [W * 1.08, li > 0 ? 12 : 0]].forEach(function(rg2){ for (var q = 0; q < rg2[1]; q++) { var an2 = q / rg2[1] * Math.PI * 2 + rnd(-.2, .2) + li, rr = rg2[0] * Lr[1] + rnd(-.3, .3);
      var sp = new THREE.Sprite(bank.mats[li === 0 ? 0 : (q + li) % 3].clone()), sz = rnd(Lr[2], Lr[3]); sp.scale.setScalar(sz);
      sp.position.set(Math.cos(an2) * rr, Lr[0] + rnd(-.25, .25), Math.sin(an2) * rr); bank.g.add(sp); bank.items.push({ s:sp, base:sp.position.clone(), sz:sz, ph:rnd(0, 6), op:sp.material.opacity }); } }); });
  island.add(bank.g);
  // pont rouge
  var bp = tilePos(bridgeKey), bridge = new THREE.Group(); bridge.position.copy(bp);
  for (var qq = 0; qq <= 8; qq++) { var u = qq/8, plank = mesh(new THREE.BoxGeometry(.11,.025,.36), M(0x8a5a35), -.42 + u*.84, Math.sin(u * Math.PI) * .16 + .05, 0); plank.rotation.z = -Math.cos(u * Math.PI) * .5; bridge.add(plank); }
  [-.17, .17].forEach(function(zz){ for (var q2 = 0; q2 <= 4; q2++) { var u2 = q2/4; bridge.add(mesh(new THREE.CylinderGeometry(.014,.014,.16,6), M(0xc2402c), -.4 + u2*.8, Math.sin(u2 * Math.PI) * .16 + .13, zz)); }
    for (var q3 = 0; q3 < 8; q3++) { var u3 = (q3 + .5)/8, rail = mesh(new THREE.BoxGeometry(.11,.02,.02), M(0xc2402c), -.42 + u3*.84, Math.sin(u3 * Math.PI) * .16 + .2, zz); rail.rotation.z = -Math.cos(u3 * Math.PI) * .5; bridge.add(rail); } });
  island.add(bridge);
  for (var dd = 0; dd < 6; dd++) { var leaf = mesh(new THREE.PlaneGeometry(.05,.035).rotateX(-Math.PI/2), M(dd % 2 ? 0xf3b3c7 : 0xe0a24f, { side:THREE.DoubleSide }), 0, .03, 0); leaf.castShadow = false; island.add(leaf); drifters.push({ g:leaf, s:rnd(0, 1), sp:rnd(.05, .08), fall:0 }); }
  scene.add(island);
  var e = W * .82; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.updateProjectionMatrix();
}
function riverPoint(s){ var pts = riverPath.map(tilePos); pts.push(new THREE.Vector3(lip.x, 0, lip.z)); var segs = pts.length - 1, f = s * segs, i = Math.min(segs - 1, Math.floor(f)); return pts[i].clone().lerp(pts[i+1], f - i); }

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
function place(k, pop){ if (placed[k]) { scene.remove(placed[k]); delete placed[k]; } var v = S.tiles[k]; if (!v) return;
  var o = makers[v.id](); o.position.copy(tilePos(k)); o.rotation.y = (v.r || 0) * Math.PI / 2;
  var cs = new THREE.Mesh(shadowGeo, shadowMat); cs.position.y = .011; cs.renderOrder = 1; o.add(cs);   // ombre de contact : le bâtiment touche le sol
  (o.userData.glow || []).forEach(function(gl){ var h = new THREE.Sprite(haloMat); h.position.set(gl[0], gl[1], gl[2]); h.scale.setScalar(gl[3]); o.add(h); });
  if (pop) { o.userData.pop = clock.elapsedTime; o.scale.setScalar(.01); } scene.add(o); placed[k] = o; }
function rebuildAll(){ if (!ready) return; Object.keys(placed).forEach(function(k){ scene.remove(placed[k]); }); placed = {};
  if (S.N !== currentN) { buildIsland(); }
  Object.keys(S.tiles).forEach(function(k){ if (inside(k) && !river[k]) place(k, false); }); syncSheep(); decor(); }
// prairie : touffes, fleurs et cailloux. Pleine sur les cases libres, juste en lisière sous les bâtiments.
// Tirée au sort à partir du numéro de case : rien ne bouge quand on reconstruit.
var decorGeo = null;
function decor(){ if (!ready) return; if (decorG) scene.remove(decorG);
  if (!decorGeo) decorGeo = { tuft:new THREE.ConeGeometry(.022, .13, 3).translate(0, .06, 0), flower:new THREE.IcosahedronGeometry(.022, 0), peb:new THREE.DodecahedronGeometry(.04, 0),
    mat:new THREE.MeshStandardMaterial({ color:0xffffff, roughness:.9, flatShading:true }) };
  var T = [], F = [], P = [], N = S.N;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var k = i + "," + j; if (river[k]) continue; var R = seeded(i * 7919 + j * 104729 + 17), c = tilePos(k), busy = !!S.tiles[k];
    var nt = busy ? 2 : 5; for (var a = 0; a < nt; a++) { var dx = R(-.48, .48), dz = R(-.48, .48);
      if (busy) { if (R(0, 1) < .5) dx = (R(0, 1) < .5 ? -1 : 1) * R(.44, .5); else dz = (R(0, 1) < .5 ? -1 : 1) * R(.44, .5); }
      T.push([c.x + dx, c.z + dz, R(.45, 1), R(0, 6), R(-.25, .25), Math.floor(R(0, 4))]); }
    if (!busy) { var nf = R(0, 1) < .55 ? Math.floor(R(1, 5)) : 0, fc = Math.floor(R(0, 4));
      for (var b = 0; b < nf; b++) F.push([c.x + R(-.4, .4), c.z + R(-.4, .4), fc]);
      if (R(0, 1) < .3) P.push([c.x + R(-.35, .35), c.z + R(-.35, .35), R(.7, 1.4), R(0, 6)]); } }
  decorG = new THREE.Group(); var d = new THREE.Object3D(), col = new THREE.Color();
  var TG = [0x7fae55, 0x8dbb5f, 0x9cc46a, 0x72a04b].map(C), FC = [0xfbf6ea, 0xf7dc7a, 0xf3bccd, 0xcfc3f0].map(C);
  function inst(geo, list, fn){ if (!list.length) return; var m = new THREE.InstancedMesh(geo, decorGeo.mat, list.length); list.forEach(function(e, ix){ fn(e); d.updateMatrix(); m.setMatrixAt(ix, d.matrix); m.setColorAt(ix, col); });
    m.castShadow = false; m.receiveShadow = true; decorG.add(m); }
  inst(decorGeo.tuft, T, function(e){ d.position.set(e[0], 0, e[1]); d.rotation.set(e[4], e[3], e[4] * .6); d.scale.set(1, e[2], 1); col.copy(TG[e[5]]); });
  inst(decorGeo.flower, F, function(e){ d.position.set(e[0], .045, e[1]); d.rotation.set(0, 0, 0); d.scale.set(1, .6, 1); col.copy(FC[e[2]]); });
  inst(decorGeo.peb, P, function(e){ d.position.set(e[0], .01, e[1]); d.rotation.set(0, e[3], 0); d.scale.set(e[2], e[2] * .5, e[2]); col.copy(C(0x9a948a)); });
  scene.add(decorG); }
var currentN = 0; var _bi = buildIsland; buildIsland = function(){ _bi(); currentN = S.N; };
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
function renderChip(){ var el = $("isl-chip"); demoArm = false;
  if (!selected || !S.tiles[selected]) { el.hidden = true; ring && (ring.visible = false); return; }
  var b = BY[S.tiles[selected].id], back = Math.floor(b.cost / 2);
  el.innerHTML = '<b>' + b.name + '</b><button type="button" class="btn-ghost" data-a="rot">Tourner</button><button type="button" class="btn-ghost" data-a="move">Déplacer</button>' +
    '<button type="button" class="btn-ghost" data-a="demo">Démolir (+' + fmt(back) + ')</button><button type="button" class="btn-ghost" data-a="x" aria-label="Fermer">×</button>';
  el.hidden = false; if (ring) { ring.position.copy(tilePos(selected)).setY(.016); ring.visible = true; } }
$("isl-chip").addEventListener("click", function(e){ var b = e.target.closest("button"); if (!b || !selected) return; var a = b.dataset.a, v = S.tiles[selected];
  if (a === "x") { selected = null; renderChip(); return; }
  if (a === "rot") { v.r = ((v.r || 0) + 1) % 4; save(); placed[selected].rotation.y = v.r * Math.PI / 2; return; }
  if (a === "move") { mode = { move:selected }; selected = null; renderChip(); renderShop(); return; }
  if (a === "demo") { if (!demoArm) { demoArm = true; b.textContent = "Confirmer ? +" + fmt(Math.floor(BY[v.id].cost / 2)); return; }
    var back = Math.floor(BY[v.id].cost / 2), wasGarden = v.id === "potager"; S.bricks += back; delete S.tiles[selected]; scene.remove(placed[selected]); delete placed[selected];
    puff(tilePos(selected)); decor(); selected = null; save(); if (wasGarden) syncSheep(); renderChip(); renderShop(); toast("+" + fmt(back) + " briques récupérées"); } });
function tileFromEvent(e){ var r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left)/r.width*2 - 1, -(e.clientY - r.top)/r.height*2 + 1);
  ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(plane, hit)) return null; var o = (S.N - 1)/2, i = Math.round(hit.x + o), j = Math.round(hit.z + o);
  return (i >= 0 && j >= 0 && i < S.N && j < S.N) ? i + "," + j : null; }
function pointer(){ var el = renderer.domElement, down = null;
  el.addEventListener("pointerdown", function(e){ down = { x:e.clientX, y:e.clientY }; lastTouch = clock.elapsedTime; if (intro) endIntro(); });
  el.addEventListener("wheel", function(){ lastTouch = clock.elapsedTime; if (intro) endIntro(); }, { passive:true });
  el.addEventListener("pointermove", function(e){ if (!inBig) return; var k = tileFromEvent(e), free = k && !S.tiles[k] && !river[k];
    marker.visible = !!(mode && k); if (k) { marker.position.copy(tilePos(k)).setY(.015); marker.material.color.copy(C(free ? 0x6fcf6a : 0xe0533c)); }
    el.style.cursor = k && !river[k] ? "pointer" : "grab"; });
  el.addEventListener("pointerup", function(e){ if (!inBig || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return; var k = tileFromEvent(e); if (!k || river[k]) return;
    if (mode && mode.buy) { if (S.tiles[k]) { toast("Case occupée"); return; } var b = BY[mode.buy]; if (S.bricks < b.cost) { mode = null; renderShop(); return; }
      S.bricks -= b.cost; S.tiles[k] = { id:b.id, r:0 }; save(); place(k, true); decor(); puff(tilePos(k)); if (b.id === "potager") syncSheep(); mode = null; marker.visible = false; renderShop(); toast(b.name + " posé"); return; }
    if (mode && mode.move) { if (S.tiles[k]) { toast("Case occupée"); return; } var from = mode.move; S.tiles[k] = S.tiles[from]; delete S.tiles[from];
      scene.remove(placed[from]); delete placed[from]; place(k, true); decor(); save(); syncSheep(); mode = null; marker.visible = false; renderShop(); return; }
    if (S.tiles[k]) { selected = k; renderChip(); } else { selected = null; renderChip(); } }); }

/* ---------- boucle ---------- */
function frame(){
  requestAnimationFrame(frame);
  var focusVisible = !$("module-focus").hidden && !document.hidden;
  if (!inBig && !(focusVisible && visibleMini)) { clock.getDelta(); return; }
  var dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime, k = 1 - Math.pow(.02, dt);
  if (Math.floor(t) % 30 === 0 && S.light === "auto") { var lm = lightMode(); if (PRE[lm] && !tgt.sun.equals(new THREE.Vector3().fromArray(PRE[lm].sun))) { setMode(lm); skyClass(); } }
  cur.sun.lerp(tgt.sun, k); cur.sunC.lerp(tgt.sunC, k); cur.hs.lerp(tgt.hs, k); cur.hg.lerp(tgt.hg, k); cur.fog.lerp(tgt.fog, k); cur.fall.lerp(tgt.fall, k);
  cur.sunI += (tgt.sunI - cur.sunI) * k; cur.hi += (tgt.hi - cur.hi) * k; cur.exp += (tgt.exp - cur.exp) * k; cur.night += (tgt.night - cur.night) * k;
  sun.position.copy(cur.sun); sun.color.copy(cur.sunC); sun.intensity = cur.sunI; hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi;
  var cd = camera.position.length(); scene.fog.near = cd * 1.04; scene.fog.far = cd * 2.6;
  scene.fog.color.copy(cur.fog); renderer.toneMappingExposure = cur.exp; var n = cur.night;
  cur.skyT.lerp(tgt.skyT, k); cur.skyH.lerp(tgt.skyH, k); cur.skyB.lerp(tgt.skyB, k); cur.cloud.lerp(tgt.cloud, k); cur.shaft += (tgt.shaft - cur.shaft) * k;
  var su = sky.material.uniforms; su.top.value.copy(cur.skyT); su.hor.value.copy(cur.skyH); su.bot.value.copy(cur.skyB); su.sunDir.value.copy(cur.sun);
  su.sunCol.value.copy(cur.sunC).convertLinearToSRGB().multiplyScalar(.9 - n * .35); su.night.value = n; su.time.value = t;
  fillL.position.set(-cur.sun.x, 5, -cur.sun.z); fillL.color.copy(cur.hs); fillL.intensity = .14 + n * .1;
  haloMat.opacity = .04 + n * .8;
  var sd = tmp.copy(cur.sun).normalize(), toCam = new THREE.Vector3(), ax = new THREE.Vector3(), az = new THREE.Vector3();
  shafts.forEach(function(m){ var u = m.userData, cpos = u.b.clone().addScaledVector(sd, u.L * .5);
    toCam.copy(camera.position).sub(cpos); ax.crossVectors(sd, toCam).normalize(); az.crossVectors(ax, sd);
    m.matrix.makeBasis(ax, sd, az).scale(new THREE.Vector3(u.w, u.L, 1)).setPosition(cpos); m.matrixWorldNeedsUpdate = true;
    m.material.opacity = cur.shaft * (.55 + .45 * Math.sin(t * .23 + u.ph)); m.material.color.copy(cur.sunC).lerp(white, .35); m.visible = cur.shaft > .005; });
  if (motes) { var mp = motes.geometry.attributes.position, mb = motes.userData.base;
    for (var mi = 0; mi < mb.length; mi++) { var q = mb[mi]; mp.setXYZ(mi, q[0] + Math.sin(t * .11 + q[3]) * .6, q[1] + Math.sin(t * .17 + q[3] * 2) * .25, q[2] + Math.cos(t * .09 + q[3]) * .6); }
    mp.needsUpdate = true; motes.material.opacity = (1 - n) * .55 * (.5 + cur.shaft * 3); }
  glints.forEach(function(g){ var s = Math.max(0, Math.sin(t * g.sp + g.ph)); g.s.material.opacity = Math.pow(s, 10) * (1 - n * .8) * .9; });
  windowMat.emissiveIntensity = n * 1.2; shojiMat.emissiveIntensity = n * .9; lampMat.emissiveIntensity = .25 + n * 2.2; waterMat.emissiveIntensity = .14 + Math.sin(t * 1.7) * .03 + n * .05;
  if (fall) { fall.tex.offset.y -= dt * .9; fall.mat.emissiveIntensity = .32 + n * .25;
    fall.foam.forEach(function(f){ f.s.position.y = f.base.y + Math.sin(t * 4 + f.ph) * .02; f.s.scale.setScalar(f.sz * (1 + Math.sin(t * 5 + f.ph) * .15)); f.s.material.color.copy(cur.fall); });
    fall.swirls.forEach(function(w){ w.u += w.sp * dt; if (w.u > 1) { w.u = rnd(.08, .2); w.dx = rnd(-.18,.18); } var p = fall.curve.getPoint(w.u);
      w.s.position.set(p.x + w.dx, p.y, p.z + .04); w.s.scale.setScalar(.12 + w.u * .35); w.s.material.opacity = Math.sin(Math.min(1, w.u) * Math.PI) * .55; w.s.material.color.copy(cur.fall); }); }
  if (bank) { mistCol.copy(cur.fog).lerp(white, .4 - n * .25);  bank.g.rotation.y = t * .015;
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
  koi.forEach(function(f){ var a2 = t * f.sp + f.ph; f.g.position.set(f.c.x + Math.cos(a2) * f.r, .012, f.c.z + Math.sin(a2) * f.r);
    f.g.rotation.y = Math.atan2(-(Math.cos(a2) * f.sp), -Math.sin(a2) * f.sp); f.g.userData.tail.rotation.y = Math.sin(t * 9 + f.ph) * .5; });
  drifters.forEach(function(d){ if (!lip) return;
    if (!d.fall) { d.s += d.sp * dt; if (d.s >= 1) d.fall = .02; else { var rp = riverPoint(d.s); d.g.position.set(rp.x + Math.sin(t + d.sp * 50) * .08, .03, rp.z); d.g.rotation.y += dt * .6; } }
    else { d.fall += dt * .45; var fp = fall.curve.getPoint(Math.min(1, d.fall)); d.g.position.set(fp.x + Math.sin(d.sp * 80) * .12, fp.y + .01, fp.z + .03); d.g.rotation.x += dt * 3;
      if (d.fall >= 1) { d.fall = 0; d.s = 0; d.g.rotation.set(0, 0, 0); } } });
  cranes.forEach(function(c){ var i2 = c.userData.i, a3 = t * .16 + i2 * .13, r = 6.6 + (i2 % 2) * .35, y = 2.3 + i2 * .12 + Math.sin(t * .6 + i2) * .15;
    c.position.set(Math.cos(a3) * r, y, Math.sin(a3) * r); c.rotation.y = Math.atan2(-Math.cos(a3), -Math.sin(a3)); c.rotation.z = Math.sin(t * .8 + i2) * .06;
    var fl2 = Math.sin(t * 4.2 + c.userData.ph) * .55; c.userData.wl.rotation.x = fl2; c.userData.wr.rotation.x = -fl2; });
  sheep.forEach(function(s){ var g = s.g;
    if (s.wait > 0) { s.wait -= dt; g.userData.head.rotation.z = -.55 + Math.sin(t * 5 + s.ph) * .08; if (s.wait <= 0) s.to = s.home.clone().add(tmp.set(rnd(-.4,.4), 0, rnd(-.4,.4))); }
    else { var dx = s.to.x - g.position.x, dz = s.to.z - g.position.z, dist = Math.hypot(dx, dz);
      if (dist < .02) s.wait = rnd(1.5, 4); else { var st2 = Math.min(dist, .16 * dt); g.position.x += dx/dist * st2; g.position.z += dz/dist * st2;
        var want2 = Math.atan2(-dz, dx), cr = g.rotation.y, dd2 = Math.atan2(Math.sin(want2 - cr), Math.cos(want2 - cr)); g.rotation.y = cr + dd2 * Math.min(1, dt * 5);
        g.userData.head.rotation.z = 0; g.position.y = Math.abs(Math.sin(t * 9 + s.ph)) * .008; } } });
  flies.forEach(function(f){ f.g.position.set(f.b.x + Math.sin(t * .7 + f.ph) * .4, f.b.y + Math.sin(t * 1.3 + f.ph) * .15, f.b.z + Math.cos(t * .6 + f.ph) * .4); f.g.material.opacity = n * (.5 + .5 * Math.sin(t * 3 + f.ph * 3)); });
  clouds.forEach(function(c){ var u2 = c.userData; u2.a += u2.sp * dt * (reduce ? .3 : 1); c.position.set(Math.cos(u2.a) * u2.r, u2.y, Math.sin(u2.a) * u2.r); c.rotation.y = -u2.a;
    u2.mat.color.copy(cur.cloud); u2.mat.opacity = .92 * Math.min(1, Math.max(0, (c.position.distanceTo(camera.position) - 3) / 5)); });
  island.children.forEach(function(r){ if (r.userData.base != null) r.position.y = r.userData.base + Math.sin(t * .8 + r.userData.ph) * .08; });
  if (inBig) { if (intro) stepIntro(t);
    else { controls.autoRotate = !reduce && !mode && !selected && t - lastTouch > 14; controls.autoRotateSpeed = .28; controls.update(); } }
  else { miniAngle += dt * (reduce ? 0 : .12); var R = camDist(); camera.position.set(Math.cos(miniAngle) * R, 6.4 + S.N * .2 + (reduce ? 0 : Math.sin(t * .21) * .35), Math.sin(miniAngle) * R); camera.lookAt(0, -.9, 0); controls.target.set(0, -.2, 0); }
  if (post) { post.mat.uniforms.time.value = t; post.mat.uniforms.night.value = n;
    renderer.setRenderTarget(post.rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(post.scene, post.cam); }
  else renderer.render(scene, camera);
}
var _pg = null; function petalGeo(){ return _pg || (_pg = new THREE.PlaneGeometry(.04, .028)); }

// la 3D démarre la première fois que le module Focus devient visible
(function watch(){ var mf = $("module-focus");
  function check(){ if (!mf.hidden && window.THREE && !ready) init(); }
  if (window.MutationObserver) new MutationObserver(check).observe(mf, { attributes:true, attributeFilter:["hidden"] }); check(); })();
})();
