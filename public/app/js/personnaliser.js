/* ============================================================================
   PERSONNALISATION — couleurs, ordre des onglets / blocs, préférences
   Stocké dans hashprojects_prefs_v1 (synchronisé avec le compte).
   ============================================================================ */
(function(){
"use strict";
var KEY = "hashprojects_prefs_v1";
var COLORS = [["Bleu","#0a84ff"],["Indigo","#5e5ce6"],["Violet","#bf5af2"],["Rose","#ff375f"],["Rouge","#ff453a"],
              ["Orange","#ff9f0a"],["Vert","#30d158"],["Menthe","#00c7be"],["Turquoise","#40c8e0"],["Graphite","#8e8e93"]];
var MODS = { tasks:"Tâches", habits:"Habitudes", notes:"Notes", sessions:"Planning", carnet:"Moyenne", focus:"Focus" };
var BAR = 4;                                   // onglets dans la barre, en plus d'« Aujourd'hui » ; le reste va dans « Plus »
var OLD_NAV = "tasks,habits,notes,sessions,carnet,focus", OLD_HOME = "up,habits,notime";   // anciens ordres par défaut
var BLOCKS = { up:"À venir", habits:"Habitudes", notime:"À faire" };
var STATS = { habits:"Habitudes", focus:"Focus", sessions:"Séances", avg:"Moyenne" };
var DEF = { accent:null, oled:false, subjectColors:{}, navOrder:["focus","sessions","tasks","habits","notes","carnet"], navHidden:[],
            homeOrder:["notime","habits","up"], homeHidden:[], showPlan:true, stats:{ habits:true, focus:true, sessions:true, avg:true },
            start:"home", weekStart:1, textSize:"normal", dayStart:7, revisions:false };
var P;
function norm(d){
    d = (d && typeof d === "object") ? d : {};
    var p = JSON.parse(JSON.stringify(DEF));
    Object.keys(DEF).forEach(function(k){ if (d[k] !== undefined) p[k] = d[k]; });
    p.stats = Object.assign({}, DEF.stats, d.stats || {});
    p.subjectColors = Object.assign({}, d.subjectColors || {});
    // listes : garder les entrées connues, ajouter celles qui manquent
    function fix(list, all){ list = (Array.isArray(list) ? list : []).filter(function(x){ return all.indexOf(x) >= 0; });
        all.forEach(function(x){ if (list.indexOf(x) < 0) list.push(x); }); return list; }
    // ordre jamais modifié : on passe au nouvel ordre par défaut ; un ordre choisi est gardé
    if (String(p.navOrder) === OLD_NAV) p.navOrder = DEF.navOrder.slice();
    if (String(p.homeOrder) === OLD_HOME) p.homeOrder = DEF.homeOrder.slice();
    p.navOrder = fix(p.navOrder, DEF.navOrder); p.homeOrder = fix(p.homeOrder, DEF.homeOrder);
    if (!Array.isArray(p.navHidden)) p.navHidden = []; if (!Array.isArray(p.homeHidden)) p.homeHidden = [];
    p.weekStart = +p.weekStart === 0 ? 0 : 1;
    p.dayStart = Math.min(12, Math.max(0, parseInt(p.dayStart, 10) || 7));
    return p;
}
try { P = norm(JSON.parse(localStorage.getItem(KEY) || "null")); } catch(e) { P = norm(null); }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(P)); } catch(e) {} }

function rgba(hex, a){ var h = String(hex).replace("#",""); if (h.length === 3) h = h.replace(/./g, "$&$&");
    var n = parseInt(h, 16); if (isNaN(n)) return hex; return "rgba("+(n>>16&255)+","+(n>>8&255)+","+(n&255)+","+a+")"; }
function subjectKey(name){ return String(name||"").split(/\s+[—–-]\s+|\s*:\s*|\s*\(/)[0].trim().toLowerCase(); }

/* ---------- API utilisée par les autres modules ---------- */
window.hpPref = function(k){ return P[k]; };
window.hpWeekStart = function(){ return P.weekStart; };
window.hpPrefs = function(){ return P; };
window.hpSubjectColor = function(name){ return P.subjectColors[subjectKey(name)] || null; };
window.hpRgba = rgba;
window.prefsImport = function(d){ P = norm(d); applyAll(); renderPanel(); };

var $ = function(id){ return document.getElementById(id); };
function applyAll(){
    var root = document.documentElement;
    if (P.accent) { root.style.setProperty("--accent", P.accent); root.style.setProperty("--accent-soft", rgba(P.accent, .16)); }
    else { root.style.removeProperty("--accent"); root.style.removeProperty("--accent-soft"); }
    if (P.oled) root.setAttribute("data-oled", ""); else root.removeAttribute("data-oled");
    document.body.style.zoom = P.textSize === "large" ? "1.12" : P.textSize === "compact" ? "0.92" : "";
    // onglets
    var box = document.querySelector(".topnav .modules"), more = $("moreMods"), n = 0;
    function tab(m){ return document.querySelector('.topnav .module-btn[data-module="'+m+'"]'); }
    if (box && more) P.navOrder.concat("revisions").forEach(function(m){
        var b = tab(m); if (!b) return;
        b.hidden = m === "revisions" ? !P.revisions : P.navHidden.indexOf(m) >= 0;   // Révisions : module perso, caché tant qu'il n'est pas activé
        (b.hidden || n >= BAR ? more : box).appendChild(b);
        if (!b.hidden) n++;
    });
    // blocs de l'accueil
    var side = document.querySelector("#module-home .hm-side");
    if (side) P.homeOrder.forEach(function(k){ var s = $("hm-sec-"+k); if (s) { side.appendChild(s); s.hidden = P.homeHidden.indexOf(k) >= 0; } });
    var plan = document.querySelector("#module-home .hm-plan");
    if (plan) { plan.hidden = !P.showPlan; plan.parentNode.classList.toggle("noplan", !P.showPlan); }
    if (window.renderHome) window.renderHome();
    if (window.plannerRerender) window.plannerRerender();
}
function set(k, v){ P[k] = v; save(); applyAll(); renderPanel(); }
function toggleIn(listKey, x, on){ var l = P[listKey].filter(function(y){ return y !== x; }); if (!on) l.push(x); set(listKey, l); }
// échange avec le voisin visible (les éléments masqués ne comptent pas)
function move(listKey, hiddenKey, x, dir){ var l = P[listKey].slice(), v = l.filter(function(y){ return P[hiddenKey].indexOf(y) < 0; }), y = v[v.indexOf(x) + dir];
    if (!y) return; var i = l.indexOf(x), j = l.indexOf(y); l[i] = y; l[j] = x; set(listKey, l); }

/* ---------- page « Personnaliser » : une catégorie à la fois ---------- */
var CATS = { look:"Apparence", tabs:"Onglets", home:"Aujourd'hui", plan:"Planning", lock:"Lock in" }, cat = "look";
function subjects(){
    var pl = window.plannerExportState ? window.plannerExportState() : { sessions:[] }, seen = {}, out = [];
    (pl.sessions||[]).forEach(function(s){ if (s.kind === "pause") return; var k = subjectKey(s.name); if (!k) return;
        if (!seen[k]) { seen[k] = { k:k, label:String(s.name).split(/\s+[—–-]\s+|\s*:\s*|\s*\(/)[0].trim(), n:0 }; out.push(seen[k]); } seen[k].n++; });
    Object.keys(P.subjectColors).forEach(function(k){ if (!seen[k]) { seen[k] = { k:k, label:k, n:0 }; out.push(seen[k]); } });
    return out.sort(function(a,b){ return b.n - a.n; }).slice(0, 24);
}
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]; }); }
function on(l){ return function(x){ return P[l].indexOf(x) < 0; }; }
// une ligne de réglage : ce que c'est à gauche, le choix à droite
function row(title, hint, ctl){ return '<div class="pf-row"><div class="pf-lab"><h3>'+title+'</h3>'+(hint ? '<p>'+hint+'</p>' : '')+'</div><div class="pf-ctl">'+ctl+'</div></div>'; }
function seg(name, cur, opts){ return '<div class="pz-seg" role="group">'+opts.map(function(o){ return '<button type="button" data-seg="'+name+'" data-v="'+o[0]+'" aria-pressed="'+(String(cur)===String(o[0]))+'">'+o[1]+'</button>'; }).join("")+'</div>'; }
function sw(attrs, val, label){ return '<label class="pf-switch"><input type="checkbox" '+attrs+(val?" checked":"")+'><span>'+label+'</span></label>'; }
function item(listKey, hiddenKey, x, label, i, n){
    return '<li><span class="t">'+label+'</span>'+(n > 1 ?
        '<button type="button" class="mv" data-mv="'+listKey+'" data-hk="'+hiddenKey+'" data-x="'+x+'" data-d="-1"'+(i===0?" disabled":"")+' aria-label="Monter '+label+'">↑</button>'+
        '<button type="button" class="mv" data-mv="'+listKey+'" data-hk="'+hiddenKey+'" data-x="'+x+'" data-d="1"'+(i===n-1?" disabled":"")+' aria-label="Descendre '+label+'">↓</button>' : '')+
        '<button type="button" class="pf-act" data-vis="'+hiddenKey+'" data-x="'+x+'" data-on="0">Masquer<span class="sr"> '+label+'</span></button></li>';
}
function hiddenItem(hiddenKey, x, label){ return '<li class="off"><span class="t">'+label+'</span><button type="button" class="pf-act" data-vis="'+hiddenKey+'" data-x="'+x+'" data-on="1">Afficher<span class="sr"> '+label+'</span></button></li>'; }
function list(h){ return '<ul class="pf-list">'+h+'</ul>'; }

var VIEW = {
    look: function(){
        var cur = (P.accent || "").toLowerCase(), known = COLORS.filter(function(c){ return c[1] === cur; })[0], theme = window.hpTheme(), lock = window.lockinInfo && window.lockinInfo().on;
        var dots = '<button type="button" class="pf-dot def" data-accent="" title="Vert Fonsai" aria-label="Vert Fonsai" aria-pressed="'+(!cur)+'"></button>'+
            COLORS.map(function(c){ return '<button type="button" class="pf-dot" style="--c:'+c[1]+'" data-accent="'+c[1]+'" title="'+c[0]+'" aria-label="'+c[0]+'" aria-pressed="'+(cur===c[1])+'"></button>'; }).join("");
        return (lock ? '<p class="pf-note">Le mode Lock in impose son thème et sa couleur. Tes choix reviennent quand tu le quittes.</p>' : '')+
            row("Thème", "Auto suit le réglage de ton appareil.", seg("theme", theme, [["auto","Auto"],["light","Clair"],["dark","Sombre"]])+
                sw('id="pz-oled"', P.oled, "Noir pur en thème sombre"))+
            row("Couleur", "Boutons, onglet actif et progression.", '<div class="pf-dots">'+dots+'</div><div class="pf-cur"><span>'+(!cur ? "Vert Fonsai" : known ? known[0] : "Couleur libre")+'</span>'+
                '<label class="pf-pick"><input type="color" id="pz-accentCustom" value="'+(cur || "#2a6049")+'"><span>Choisir une autre couleur</span></label></div>')+
            row("Taille du texte", "", seg("textSize", P.textSize, [["compact","Petite"],["normal","Normale"],["large","Grande"]]));
    },
    tabs: function(){
        var vis = P.navOrder.filter(on("navHidden")), hid = P.navOrder.filter(function(x){ return !on("navHidden")(x); }), n = vis.length;
        function li(x, i){ return item("navOrder", "navHidden", x, MODS[x], i, n); }
        var rev = P.revisions ? '<li><span class="t">Révisions</span></li>' : '';
        var bar = vis.slice(0, BAR).map(li).join("")+(n < BAR ? rev : ""), more = vis.slice(BAR).map(function(x, i){ return li(x, i + BAR); }).join("")+(n >= BAR ? rev : "");
        return row("Dans la barre", "Après Aujourd'hui. Quatre onglets au maximum.", bar ? list(bar) : '<p class="pf-none">Aucun onglet.</p>')+
            row("Dans « Plus »", "Les suivants. Monte-les pour les mettre dans la barre.", more ? list(more) : '<p class="pf-none">Rien ici pour l\'instant.</p>')+
            (hid.length ? row("Masqués", "Leurs données sont gardées.", list(hid.map(function(x){ return hiddenItem("navHidden", x, MODS[x]); }).join(""))) : '')+
            row("Révisions", "Matières, chapitres et planning d'examens.", sw('id="pz-rev"', P.revisions, "Utiliser l'onglet Révisions"))+
            row("Page à l'ouverture", "", '<select id="pz-start" aria-label="Page à l\'ouverture">'+[["home","Aujourd'hui"]].concat(vis.map(function(m){ return [m, MODS[m]]; })).map(function(o){
                return '<option value="'+o[0]+'"'+(P.start===o[0]?" selected":"")+'>'+o[1]+'</option>'; }).join("")+'</select>');
    },
    home: function(){
        var vis = P.homeOrder.filter(on("homeHidden")), hid = P.homeOrder.filter(function(x){ return !on("homeHidden")(x); });
        var st = Object.keys(STATS).filter(function(k){ return P.stats[k]; });
        var mini = '<div class="pf-mini'+(P.showPlan?"":" noplan")+'" aria-hidden="true"><div class="a"><i></i><b></b></div><div class="s">'+(st.map(function(k){ return '<span>'+STATS[k]+'</span>'; }).join("") || "&nbsp;")+'</div>'+
            '<div class="g">'+(P.showPlan ? '<div class="p">Ta journée</div>' : '')+(vis.length ? '<div class="c">'+vis.map(function(x){ return '<div>'+BLOCKS[x]+'</div>'; }).join("")+'</div>' : '')+'</div></div>';
        return row("Aperçu", "Ta page Aujourd'hui, en petit.", mini)+
            row("Ta journée", "Le planning heure par heure.", sw('id="pz-plan"', P.showPlan, "Afficher la journée"))+
            row("Blocs", "À côté de ta journée, de haut en bas.", list(vis.map(function(x, i){ return item("homeOrder", "homeHidden", x, BLOCKS[x], i, vis.length); }).join("")+
                hid.map(function(x){ return hiddenItem("homeHidden", x, BLOCKS[x]); }).join("")))+
            row("Chiffres", "La ligne sous la semaine.", '<div class="pf-sws">'+Object.keys(STATS).map(function(k){ return sw('data-stat="'+k+'"', P.stats[k], STATS[k]); }).join("")+'</div>');
    },
    plan: function(){
        var subs = subjects(), hours = ""; for (var h = 0; h <= 12; h++) hours += '<option value="'+h+'"'+(P.dayStart===h?" selected":"")+'>'+h+' h</option>';
        return row("Premier jour de la semaine", "", seg("weekStart", P.weekStart, [[1,"Lundi"],[0,"Dimanche"]]))+
            row("Début de journée", "L'heure affichée en premier.", '<select id="pz-day" aria-label="Début de journée">'+hours+'</select>')+
            row("Couleur par matière", "La matière est le début du nom d'une séance : « Maths — TD 3 » et « Maths — DM » ont la même couleur.", subs.length ?
                '<ul class="pf-list pf-subs">'+subs.map(function(s){ var c = P.subjectColors[s.k];
                    return '<li><label class="pf-pick"><input type="color" data-subj="'+esc(s.k)+'" value="'+(c || "#2a6049")+'"><i style="background:'+(c || "var(--accent)")+'"></i><span class="t">'+esc(s.label)+'</span>'+(c ? "" : '<span class="pf-hint">Choisir</span>')+'</label>'+
                        (c ? '<button type="button" class="pf-act" data-subjreset="'+esc(s.k)+'">Réinitialiser<span class="sr"> '+esc(s.label)+'</span></button>' : '')+'</li>'; }).join("")+'</ul>'
                : '<p class="pf-none">Ajoute des séances dans Planning : leurs matières apparaîtront ici.</p>');
    },
    lock: function(){
        var L = window.lockinInfo ? window.lockinInfo() : { on:false, streak:0, total:0 };
        return '<div class="pf-lock"><div><h3>'+(L.on ? "Tu es en mode Lock in" : "Pour les périodes où tu veux tout donner")+'</h3>'+
                '<p>'+(L.total ? L.streak+(L.streak > 1 ? " jours d'affilée" : " jour d'affilée")+", "+L.total+" au total." : "Tu l'actives quand tu veux et tu le quittes d'un clic.")+'</p></div>'+
                '<button type="button" id="pz-lock" class="'+(L.on ? "btn-ghost" : "")+'">'+(L.on ? "Quitter Lock in" : "Activer Lock in")+'</button></div>'+
            row("Habitudes", "", '<p>Une liste à part, plus exigeante. Ta liste normale t\'attend.</p>')+
            row("Onglets", "", '<p>Notes et Moyenne disparaissent le temps du mode.</p>')+
            row("Ambiance", "", '<p>Fond noir, accents orange et ta série de jours en haut de l\'écran.</p>');
    }
};
function page(){ return $("module-perso"); }
function renderPanel(){
    if (page().hidden) return;
    // la page est réécrite à chaque choix : on rend le focus clavier au même bouton
    var a = document.activeElement, key = null;
    if (a && page().contains(a)) key = a.id ? "#"+a.id : a.tagName.toLowerCase()+Array.prototype.filter.call(a.attributes, function(t){ return t.name.indexOf("data-") === 0 && t.name !== "data-on"; })
        .map(function(t){ return '['+t.name+'="'+CSS.escape(t.value)+'"]'; }).join("");
    $("pf-nav").innerHTML = Object.keys(CATS).map(function(k){ return '<button type="button" data-cat="'+k+'"'+(k===cat?' aria-current="true"':'')+'>'+CATS[k]+'</button>'; }).join("");
    $("pf-title").textContent = CATS[cat];
    $("pf-body").innerHTML = VIEW[cat]();
    var b = key && page().querySelector(key);
    if (b && b.disabled) b = b.parentNode.querySelector(".mv:not(:disabled)");
    if (b) b.focus({ preventScroll:true });
}
window.persoRender = renderPanel;
$("pzBtn").addEventListener("click", function(){ switchModule("perso"); });
page().addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
    if (d.cat) { cat = d.cat; renderPanel(); }
    else if (d.accent !== undefined) set("accent", d.accent || null);
    else if (d.mv) move(d.mv, d.hk, d.x, +d.d);
    else if (d.vis) toggleIn(d.vis, d.x, d.on === "1");
    else if (d.seg === "theme") window.hpSetTheme(d.v);
    else if (d.seg) set(d.seg, d.seg === "weekStart" ? +d.v : d.v);
    else if (d.subjreset) { delete P.subjectColors[d.subjreset]; save(); applyAll(); renderPanel(); }
    else if (b.id === "pz-lock") window.lockinToggle();
    else if (b.id === "pz-reset") { if (confirm("Remettre toute la personnalisation par défaut ?")) { P = norm(null); save(); applyAll(); renderPanel(); } }
});
page().addEventListener("change", function(e){
    var t = e.target, d = t.dataset;
    if (d.stat) { P.stats[d.stat] = t.checked; set("stats", P.stats); }
    else if (d.subj) { P.subjectColors[d.subj] = t.value; save(); applyAll(); renderPanel(); }
    else if (t.id === "pz-accentCustom") set("accent", t.value);
    else if (t.id === "pz-oled") set("oled", t.checked);
    else if (t.id === "pz-plan") set("showPlan", t.checked);
    else if (t.id === "pz-start") set("start", t.value);
    else if (t.id === "pz-day") set("dayStart", +t.value);
    else if (t.id === "pz-rev") { set("revisions", t.checked); if (window.plannerRender) window.plannerRender(); }
});

applyAll();
// page d'ouverture : une fois que tous les modules sont chargés
window.addEventListener("DOMContentLoaded", function(){
    applyAll();
    if (P.start !== "home" && MODS[P.start] && P.navHidden.indexOf(P.start) < 0 && typeof switchModule === "function") switchModule(P.start);
});
})();
