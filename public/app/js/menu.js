/* ============================================================================
   MENU « PLUS » + fenêtre « Compte et sauvegarde »
   Les modules rangés ici sont ceux qui ne tiennent pas dans la barre (voir personnaliser.js).
   ============================================================================ */
(function(){
"use strict";
var $ = function(id){ return document.getElementById(id); };
var btn = $("moreBtn"), menu = $("moreMenu");
function show(on){ menu.hidden = !on; btn.setAttribute("aria-expanded", String(on)); }
btn.addEventListener("click", function(){ show(menu.hidden); });
menu.addEventListener("click", function(e){ var b = e.target.closest("button"); if (b && b.id !== "themeBtn") show(false); });   // le thème se règle en plusieurs clics
document.addEventListener("click", function(e){ if (!e.target.closest(".more-wrap")) show(false); });

function acct(on){ $("acct-overlay").hidden = !on; }
$("acctBtn").addEventListener("click", function(){ acct(true); });
$("syncFootBtn").addEventListener("click", function(){ acct(true); });
$("acct-close").addEventListener("click", function(){ acct(false); });
$("acct-overlay").addEventListener("click", function(e){ if (e.target === this) acct(false); });
$("sync-login-btn").addEventListener("click", function(){ acct(false); });   // laisse la place à la fenêtre de connexion
document.addEventListener("keydown", function(e){ if (e.key !== "Escape") return;
    if (!menu.hidden) { show(false); btn.focus(); } acct(false); });
})();
