// Compteur Shiny – version téléphone (compteur à la main) – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0)
// github.com/tullipine-bit/CompteurShiny · Tout est gardé sur le téléphone (localStorage) : rien n'est envoyé.
import { FR, EN, HACK_NAT } from './data.js';
import { readEncounters } from './rom.js';
import { readSave } from './save.js';

const NB = 1025;
const GEN_END = [0, 151, 251, 386, 493, 649, 721, 809, 905, 1025];
const ODDS = [171, 512, 1365, 4096, 8192];
const KEY = 'compteur-shiny-tel', KEY_ROM = 'compteur-shiny-tel-rom';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ------------------------------------------------------------------ état */
const DEF = { lang: 'fr', odds: 171, sound: true, vibrate: true, wake: false, hunt: 0, counts: {}, shinies: [], hist: [], save: null, rom: null };
let S = load();
function load() {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast(T('Mémoire du navigateur pleine : la sauvegarde a échoué.', 'Browser storage is full: saving failed.')); }
}
let ROM = null;
try { ROM = JSON.parse(localStorage.getItem(KEY_ROM) || 'null'); } catch { ROM = null; }

const T = (fr, en) => (S.lang === 'en' ? en : fr);
const name = (n) => (n >= 1 && n <= NB ? (S.lang === 'en' ? EN : FR)[n - 1] : '?');
const natOf = (sp) => (sp <= 649 ? sp : HACK_NAT[sp] || 0);
const spr = (n, shiny) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${shiny ? 'shiny/' : ''}${n}.png`;
const genOf = (n) => GEN_END.findIndex((e) => n <= e);
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fmtN = (n) => n.toLocaleString(S.lang === 'en' ? 'en-US' : 'fr-FR');
const fmtDate = (t) => new Date(t).toLocaleString(S.lang === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const IMG_ERR = "this.onerror=null;this.style.opacity=.25";

/* ------------------------------------------------------------------ son / vibration / écran */
let actx = null;
function chime() {
  if (!S.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = [988, 1319, 1568, 1976];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.11;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.4);
    });
  } catch { /* pas de son */ }
}
const buzz = (p) => { if (S.vibrate && navigator.vibrate) navigator.vibrate(p); };
let lock = null;
async function wake() {
  try {
    if (S.wake && 'wakeLock' in navigator && document.visibilityState === 'visible') { if (!lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } }
    else if (lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', wake);

/* ------------------------------------------------------------------ historique */
function log(ev) {
  const last = S.hist[0];
  // des +1 à la suite pour la même chasse = une seule ligne
  if (ev.type === 'plus' && last && last.type === 'plus' && last.nat === ev.nat && ev.t - last.t2 < 3 * 3600e3) { last.k++; last.t2 = ev.t; last.n = ev.n; }
  else S.hist.unshift(ev.type === 'plus' ? { ...ev, k: 1, t2: ev.t } : ev);
  S.hist.length = Math.min(S.hist.length, 200);
}

/* ------------------------------------------------------------------ écran principal */
function count() { return S.counts[S.hunt] || 0; }
function render() {
  document.documentElement.lang = S.lang;
  $('lang').textContent = S.lang === 'en' ? 'FR' : 'EN';
  const h = S.hunt;
  $('spr').src = h ? spr(h, true) : 'icon-192.png';
  $('spr').alt = h ? name(h) : '';
  $('spr').onerror = function () { this.onerror = null; this.src = 'icon-192.png'; };
  $('nm').textContent = h ? name(h) : T('Aucune chasse', 'No hunt');
  const mine = S.shinies.filter((s) => s.nat === h).length;
  $('sub').textContent = h ? `#${String(h).padStart(4, '0')} · ${T('Gén.', 'Gen')} ${genOf(h)}${mine ? ' · ★ ×' + mine : ''}` : T('Choisis le Pokémon que tu chasses.', 'Pick the Pokémon you are hunting.');
  $('chg').textContent = h ? T('Changer de Pokémon ›', 'Change Pokémon ›') : T('Choisir ›', 'Choose ›');
  $('lblEnc').textContent = T('RENCONTRES', 'ENCOUNTERS');
  const n = count();
  $('n').textContent = fmtN(n);
  $('odds').textContent = `${T('Cote', 'Odds')} 1/${S.odds}`;
  const m = n / S.odds;
  $('mult').textContent = n ? (m < 1 ? `${fmtN(n)} / ${fmtN(S.odds)}` : `${m.toFixed(1).replace('.', S.lang === 'en' ? '.' : ',')} × ${T('la cote', 'the odds')}`) : '';
  $('barI').style.width = Math.min(100, (m % 1 || (m >= 1 ? 1 : 0)) * 100) + '%';
  $('barI').style.background = m >= 1 ? 'linear-gradient(90deg,var(--mag),var(--gold))' : '';
  $('shinyBtn').textContent = T('✨ Shiny trouvé !', '✨ Shiny found!');
  $('foot').textContent = T('Compteur à la main pour les émulateurs sur téléphone · tout reste sur ton téléphone', 'Manual counter for phone emulators · everything stays on your phone');
  $('siteLink').textContent = T('le site', 'website');
  $('siteLink').href = S.lang === 'en' ? '../en/' : '../';
  renderTabs();
}
const TABS = [
  ['choose', '🎯', 'Choisir', 'Choose'], ['dex', '📕', 'Pokédex', 'Pokédex'], ['mine', '✨', 'Mes shinies', 'My shinies'], ['hist', '🕘', 'Historique', 'History'],
  ['where', '🗺️', 'Où trouver', 'Where'], ['teams', '⚔️', 'Équipes', 'Teams'], ['sound', '🔊', 'Son', 'Sound'], ['settings', '⚙️', 'Réglages', 'Settings'],
];
function renderTabs() {
  $('tabs').innerHTML = TABS.map(([id, i, fr, en]) => {
    let lab = T(fr, en), ic = i, on = '';
    if (id === 'sound') { ic = S.sound ? '🔊' : '🔇'; lab = S.sound ? T('Son', 'Sound') : T('Son coupé', 'Muted'); on = S.sound ? '' : ' on'; }
    return `<button class="tab${on}" data-tab="${id}"><span class="i">${ic}</span>${lab}</button>`;
  }).join('');
}
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  const id = b.dataset.tab;
  if (id === 'sound') { S.sound = !S.sound; save(); renderTabs(); if (S.sound) chime(); return; }
  open(id);
});

function plus() {
  if (!S.hunt) { open('choose'); return; }
  S.counts[S.hunt] = count() + 1;
  log({ type: 'plus', nat: S.hunt, t: Date.now(), n: S.counts[S.hunt] });
  save(); render(); buzz(12);
  const el = $('n'); el.style.transform = 'scale(1.06)'; setTimeout(() => (el.style.transform = ''), 90);
}
function minus() {
  if (!S.hunt || !count()) return;
  S.counts[S.hunt] = count() - 1;
  log({ type: 'minus', nat: S.hunt, t: Date.now(), n: S.counts[S.hunt] });
  save(); render(); buzz([8, 40, 8]);
}
$('plus').onclick = plus;
$('minus').onclick = minus;
$('bigTap').onclick = plus;
$('sprBtn').onclick = () => open('choose');
$('chg').onclick = () => open('choose');
$('lang').onclick = () => { S.lang = S.lang === 'en' ? 'fr' : 'en'; save(); render(); if (cur) open(cur); };
$('shinyBtn').onclick = () => {
  if (!S.hunt) { open('choose'); return; }
  const n = count(), h = S.hunt;
  modal(`<img class="px" src="${spr(h, true)}" alt=""><h3>${esc(name(h))} ★</h3>
    <p>${T(`Tu as trouvé ton shiny après <b>${fmtN(n)}</b> rencontres ?`, `Did you find your shiny after <b>${fmtN(n)}</b> encounters?`)}</p>
    <p class="note">${T('Il est ajouté à « Mes shinies » et le compteur repart à 0.', 'It goes to "My shinies" and the counter goes back to 0.')}</p>
    <div class="row"><button class="btn2" data-m="no">${T('Annuler', 'Cancel')}</button><button class="btn2 gold" data-m="yes">${T('Oui, bravo moi !', 'Yes!')}</button></div>`,
  (a) => {
    if (a !== 'yes') return;
    const sh = { nat: h, n, t: Date.now() };
    S.shinies.unshift(sh);
    S.counts[h] = 0;
    log({ type: 'shiny', nat: h, t: sh.t, n });
    save(); render(); chime(); buzz([60, 60, 60, 60, 200]); confetti();
    toast(T(`${name(h)} shiny ajouté !`, `Shiny ${name(h)} added!`), T('Annuler', 'Undo'), () => {
      const i = S.shinies.indexOf(sh);
      if (i >= 0) S.shinies.splice(i, 1);
      S.counts[h] = n;
      S.hist = S.hist.filter((e) => !(e.type === 'shiny' && e.t === sh.t));
      save(); render();
    });
  });
};
function setHunt(n) {
  if (!n || n === S.hunt) { close(); return; }
  S.hunt = n;
  log({ type: 'hunt', nat: n, t: Date.now(), n: S.counts[n] || 0 });
  save(); close(); render();
  toast(T(`Chasse : ${name(n)}`, `Hunting: ${name(n)}`));
}

/* ------------------------------------------------------------------ feuilles (onglets) */
let cur = null;
const TITLES = { choose: ['Choisir le Pokémon', 'Choose the Pokémon'], dex: ['Pokédex', 'Pokédex'], mine: ['Mes shinies', 'My shinies'], hist: ['Historique', 'History'], where: ['Où trouver', 'Where to find'], teams: ['Équipes · Coup Critique', 'Teams · Coup Critique'], settings: ['Réglages', 'Settings'] };
function open(id) {
  cur = id;
  $('ptitle').textContent = T(...TITLES[id]);
  $('pbody').innerHTML = '';
  $('pbody').scrollTop = 0;
  $('sheet').classList.add('open');
  history.state?.sheet || history.pushState({ sheet: 1 }, '');
  ({ choose: pChoose, dex: pDex, mine: pMine, hist: pHist, where: pWhere, teams: pTeams, settings: pSettings })[id]($('pbody'));
}
function close() {
  if (!cur) return;
  cur = null;
  $('sheet').classList.remove('open');
  if (history.state?.sheet) history.back();
}
window.addEventListener('popstate', () => { if (cur) { cur = null; $('sheet').classList.remove('open'); } });
$('pclose').onclick = close;
$('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') close(); });

/* liste de Pokémon filtrée, rendue par paquets (1025 lignes = trop d'un coup sur un vieux téléphone) */
function lazyList(box, items, rowHtml, onPick) {
  box.innerHTML = '';
  let i = 0;
  const step = () => {
    const end = Math.min(items.length, i + 80);
    box.insertAdjacentHTML('beforeend', items.slice(i, end).map(rowHtml).join(''));
    i = end;
    if (i < items.length) sentinel();
  };
  const sentinel = () => {
    const s = document.createElement('div'); s.style.height = '1px'; box.appendChild(s);
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); s.remove(); step(); } }, { root: $('pbody'), rootMargin: '600px' });
    io.observe(s);
  };
  box.onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) onPick(+b.dataset.n, b, e); };
  if (!items.length) box.innerHTML = `<div class="empty">${T('Rien trouvé.', 'Nothing found.')}</div>`;
  else step();
}
const romSpecies = () => {
  if (!ROM) return null;
  const s = new Set();
  for (const p of ROM.places) for (const m of p.mons) { const n = natOf(m[0]); if (n) s.add(n); }
  return s;
};

function pChoose(b) {
  const inRom = romSpecies();
  b.innerHTML = `<div class="row"><input class="in" id="q" type="search" placeholder="${T('Nom ou numéro…', 'Name or number…')}" autocomplete="off">
    <select class="sel" id="g"><option value="0">${T('Toutes', 'All')}</option>${GEN_END.slice(1).map((_, i) => `<option value="${i + 1}">${T('Gén.', 'Gen')} ${i + 1}</option>`).join('')}</select></div>
    ${inRom ? `<div class="seg" style="margin-top:8px"><button data-f="all" class="on">${T('Tous', 'All')}</button><button data-f="rom">${T('Dans ma ROM', 'In my ROM')} (${inRom.size})</button></div>` : ''}
    <div class="list" id="L"></div>`;
  let f = 'all';
  const draw = () => {
    const q = fold($('q').value.trim()), g = +$('g').value;
    const all = [];
    for (let n = 1; n <= NB; n++) {
      if (g && genOf(n) !== g) continue;
      if (f === 'rom' && !inRom.has(n)) continue;
      if (q && !(String(n) === q.replace(/^#0*/, '') || fold(FR[n - 1]).includes(q) || fold(EN[n - 1]).includes(q))) continue;
      all.push(n);
    }
    lazyList($('L'), all, (n) => `<button class="it${n === S.hunt ? ' cur' : ''}" data-n="${n}"><img class="px" loading="lazy" src="${spr(n, true)}" alt="" onerror="${IMG_ERR}"><span class="t"><b>${esc(name(n))}</b><small>#${String(n).padStart(4, '0')} · ${fmtN(S.counts[n] || 0)} ${T('renc.', 'enc.')}</small></span>${n === S.hunt ? '🎯' : ''}</button>`, setHunt);
  };
  $('q').oninput = draw; $('g').onchange = draw;
  b.querySelectorAll('[data-f]').forEach((x) => (x.onclick = () => { f = x.dataset.f; b.querySelectorAll('[data-f]').forEach((y) => y.classList.toggle('on', y === x)); draw(); }));
  draw();
}

function pDex(b) {
  const shinyMine = new Set(S.shinies.map((s) => s.nat));
  const shinySave = new Set(S.save?.shiny || []), caught = new Set(S.save?.caught || []);
  const nbStar = new Set([...shinyMine, ...shinySave]).size;
  b.innerHTML = `<div class="row"><input class="in" id="q" type="search" placeholder="${T('Rechercher…', 'Search…')}" autocomplete="off">
    <select class="sel" id="g"><option value="0">${T('Toutes', 'All')}</option>${GEN_END.slice(1).map((_, i) => `<option value="${i + 1}">${T('Gén.', 'Gen')} ${i + 1}</option>`).join('')}</select></div>
    <div class="seg" style="margin-top:8px"><button data-f="all" class="on">${T('Tous', 'All')}</button><button data-f="star">★ ${T('Shiny', 'Shiny')} (${nbStar})</button><button data-f="have">${T('Ma partie', 'My game')} (${caught.size})</button></div>
    <div class="box"><div class="row"><span style="flex:1">${S.save ? T(`Sauvegarde lue le ${fmtDate(S.save.t)} : ${S.save.total} Pokémon (équipe + boîtes).`, `Save read on ${fmtDate(S.save.t)}: ${S.save.total} Pokémon (party + boxes).`) : T('Charge ta sauvegarde pour voir ce que tu as déjà (et tes shinies) dans ta partie.', 'Load your save to see what you already have (and your shinies) in your game.')}</span>
    <button class="btn2" id="ld">${S.save ? T('Recharger', 'Reload') : T('Charger ma save', 'Load my save')}</button></div>
    <div class="note" style="margin:6px 0 0">${T('Fichier .sav ou .dsv de ton émulateur (DraStic, melonDS, RetroArch…). ★ = shiny trouvé ici ou dans ta partie.', 'Your emulator\'s .sav or .dsv file (DraStic, melonDS, RetroArch…). ★ = shiny found here or in your game.')}</div></div>
    <div class="grid" id="G"></div>`;
  let f = 'all';
  const draw = () => {
    const q = fold($('q').value.trim()), g = +$('g').value, all = [];
    for (let n = 1; n <= NB; n++) {
      const star = shinyMine.has(n) || shinySave.has(n);
      if (g && genOf(n) !== g) continue;
      if (f === 'star' && !star) continue;
      if (f === 'have' && !caught.has(n)) continue;
      if (q && !(String(n) === q.replace(/^#0*/, '') || fold(FR[n - 1]).includes(q) || fold(EN[n - 1]).includes(q))) continue;
      all.push(n);
    }
    lazyList($('G'), all, (n) => {
      const star = shinyMine.has(n) || shinySave.has(n);
      return `<button class="cell${star ? ' have' : ''}${S.save && !caught.has(n) && !star ? ' dim' : ''}" data-n="${n}">${star ? '<span class="st">★</span>' : ''}<img class="px" loading="lazy" src="${spr(n, star)}" alt="" onerror="${IMG_ERR}"><span class="no">#${n}</span><br>${esc(name(n))}</button>`;
    }, (n) => modal(`<img class="px" src="${spr(n, true)}" alt=""><h3>${esc(name(n))}</h3><p class="note">#${String(n).padStart(4, '0')} · ${fmtN(S.counts[n] || 0)} ${T('rencontres', 'encounters')}</p><div class="row"><button class="btn2" data-m="no">${T('Fermer', 'Close')}</button><button class="btn2 gold" data-m="yes">🎯 ${T('Chasser', 'Hunt')}</button></div>`, (a) => a === 'yes' && setHunt(n)));
  };
  $('q').oninput = draw; $('g').onchange = draw;
  b.querySelectorAll('[data-f]').forEach((x) => (x.onclick = () => { f = x.dataset.f; b.querySelectorAll('[data-f]').forEach((y) => y.classList.toggle('on', y === x)); draw(); }));
  $('ld').onclick = () => $('fileSave').click();
  draw();
}
$('fileSave').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const r = f.size > 4 * 1024 * 1024 ? null : readSave(await f.arrayBuffer());
  if (!r) { toast(T('Ce fichier n\'est pas une sauvegarde Pokémon Noir/Blanc 1 ou 2.', 'This file is not a Pokémon Black/White 1 or 2 save.')); return; }
  const shiny = new Set(), caught = new Set();
  for (const m of r.mons) { const n = natOf(m.sp); if (!n) continue; caught.add(n); if (m.shiny) shiny.add(n); }
  S.save = { t: Date.now(), file: f.name, total: r.mons.length, shiny: [...shiny], caught: [...caught] };
  save();
  toast(T(`Save lue : ${r.mons.length} Pokémon, ${shiny.size} shiny.`, `Save read: ${r.mons.length} Pokémon, ${shiny.size} shiny.`));
  if (cur === 'dex') open('dex');
  if (cur === 'teams') open('teams');
};

function pMine(b) {
  const tot = S.shinies.length;
  b.innerHTML = `<div class="note">${tot ? T(`${tot} shiny trouvé${tot > 1 ? 's' : ''} avec le compteur. Touche ✕ pour en retirer un.`, `${tot} shin${tot > 1 ? 'ies' : 'y'} found with the counter. Tap ✕ to remove one.`) : ''}</div><div class="gal" id="Gal"></div>`;
  if (!tot) { $('Gal').outerHTML = `<div class="empty">✨<br>${T('Pas encore de shiny. Quand tu en trouves un, appuie sur « Shiny trouvé ! ».', 'No shiny yet. When you find one, tap "Shiny found!".')}</div>`; return; }
  $('Gal').innerHTML = S.shinies.map((s, i) => `<div class="card"><button class="del" data-del="${i}" aria-label="${T('Retirer', 'Remove')}">✕</button><img class="px" loading="lazy" src="${spr(s.nat, true)}" alt="" onerror="${IMG_ERR}"><b>${esc(name(s.nat))}</b><small>${fmtN(s.n)} ${T('rencontres', 'encounters')}<br>${fmtDate(s.t)}</small></div>`).join('');
  $('Gal').onclick = (e) => {
    const d = e.target.closest('[data-del]');
    if (!d) return;
    const s = S.shinies[+d.dataset.del];
    modal(`<h3>${T('Retirer ce shiny ?', 'Remove this shiny?')}</h3><p>${esc(name(s.nat))} · ${fmtN(s.n)} ${T('rencontres', 'encounters')}</p><div class="row"><button class="btn2" data-m="no">${T('Non', 'No')}</button><button class="btn2 red" data-m="yes">${T('Retirer', 'Remove')}</button></div>`,
      (a) => { if (a === 'yes') { S.shinies.splice(+d.dataset.del, 1); save(); render(); open('mine'); } });
  };
}

function pHist(b) {
  if (!S.hist.length) { b.innerHTML = `<div class="empty">🕘<br>${T('Rien pour l\'instant : chaque +1, shiny ou changement de chasse s\'affichera ici.', 'Nothing yet: every +1, shiny or hunt change will show here.')}</div>`; return; }
  b.innerHTML = `<div class="note">${T('Les 200 derniers évènements. Les +1 à la suite sont regroupés.', 'The last 200 events. +1s in a row are grouped.')}</div>` + S.hist.map((e) => {
    let txt;
    if (e.type === 'plus') txt = `<b>+${e.k}</b> ${esc(name(e.nat))} <small>→ ${fmtN(e.n)}</small>`;
    else if (e.type === 'minus') txt = `<b>−1</b> ${esc(name(e.nat))} <small>→ ${fmtN(e.n)}</small>`;
    else if (e.type === 'shiny') txt = `<b style="color:var(--gold)">★ ${esc(name(e.nat))} shiny</b> <small>${T('après', 'after')} ${fmtN(e.n)}</small>`;
    else if (e.type === 'fix') txt = `✏️ ${esc(name(e.nat))} <small>${T('corrigé à', 'set to')} ${fmtN(e.n)}</small>`;
    else txt = `🎯 ${T('Chasse', 'Hunt')} : <b>${esc(name(e.nat))}</b>`;
    const when = e.type === 'plus' && e.k > 1 ? `${fmtDate(e.t)} → ${new Date(e.t2).toLocaleTimeString(S.lang === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })}` : fmtDate(e.t);
    return `<div class="ev"><img class="px" loading="lazy" src="${spr(e.nat, e.type === 'shiny')}" alt="" onerror="${IMG_ERR}"><div class="t">${txt}<br><small>${when}</small></div></div>`;
  }).join('') + `<div style="margin-top:14px;text-align:center"><button class="btn2 red" id="clr">${T('Vider l\'historique', 'Clear history')}</button></div>`;
  $('clr').onclick = () => modal(`<h3>${T('Vider l\'historique ?', 'Clear the history?')}</h3><p class="note">${T('Tes compteurs et tes shinies restent.', 'Your counters and shinies stay.')}</p><div class="row"><button class="btn2" data-m="no">${T('Non', 'No')}</button><button class="btn2 red" data-m="yes">${T('Vider', 'Clear')}</button></div>`, (a) => { if (a === 'yes') { S.hist = []; save(); open('hist'); } });
}

/* Où trouver */
const METH = [['Herbe', 'Grass'], ['Herbe sombre', 'Dark grass'], ['Herbe qui bouge', 'Rustling grass'], ['Surf', 'Surf'], ['Surf (remous)', 'Surf (ripples)'], ['Pêche', 'Fishing'], ['Pêche (remous)', 'Fishing (ripples)']];
const meth = (m) => T(...(METH[m] || METH[0]));
let whereMode = 'mon';
function pWhere(b) {
  if (!ROM) {
    b.innerHTML = `<div class="box"><h3>${T('Choisis ta ROM une fois', 'Pick your ROM once')}</h3>
      <p class="note">${T('Le compteur lit les tables de rencontres de TA ROM (.nds) : même si ton jeu est randomisé, ce sont TES Pokémon, route par route, avant même d\'y aller. Noir/Blanc 1 et 2, Boundless Black 2.', 'The counter reads the encounter tables of YOUR ROM (.nds): even in a randomized game these are YOUR Pokémon, route by route, before you even get there. Black/White 1 and 2, Boundless Black 2.')}</p>
      <p class="note">${T('La ROM est seulement lue sur ton téléphone : elle n\'est ni modifiée ni envoyée. Seule la liste des rencontres est gardée.', 'The ROM is only read on your phone: it is never changed or sent anywhere. Only the encounter list is kept.')}</p>
      <button class="btn2 gold" id="pick">${T('Choisir ma ROM (.nds)', 'Pick my ROM (.nds)')}</button></div>`;
    $('pick').onclick = () => $('fileRom').click();
    return;
  }
  b.innerHTML = `<div class="seg"><button data-w="mon">${T('Par Pokémon', 'By Pokémon')}</button><button data-w="place">${T('Par lieu', 'By place')}</button></div>
    <div class="row" style="margin-top:8px"><input class="in" id="q" type="search" placeholder="${T('Rechercher…', 'Search…')}" autocomplete="off"></div>
    <div class="list" id="L"></div>
    <div class="note" style="margin-top:14px">${T('ROM', 'ROM')} : ${esc(ROM.game)} · ${ROM.places.length} ${T('lieux', 'places')} · <button style="color:var(--cyan);font-weight:700" id="chg2">${T('changer de ROM', 'change ROM')}</button></div>`;
  $('chg2').onclick = () => $('fileRom').click();
  b.querySelectorAll('[data-w]').forEach((x) => { x.classList.toggle('on', x.dataset.w === whereMode); x.onclick = () => { whereMode = x.dataset.w; $('q').value = ''; pWhere(b); }; });
  const L = $('L');
  const drawMon = () => {
    const by = new Map();
    for (const p of ROM.places) for (const m of p.mons) {
      const n = natOf(m[0]);
      if (!n) continue;
      (by.get(n) || by.set(n, []).get(n)).push([p, m]);
    }
    const q = fold($('q').value.trim());
    let ns = [...by.keys()].sort((a, c) => a - c).filter((n) => !q || fold(FR[n - 1]).includes(q) || fold(EN[n - 1]).includes(q) || String(n) === q);
    if (S.hunt && by.has(S.hunt) && !q) ns = [S.hunt, ...ns.filter((n) => n !== S.hunt)];
    L.innerHTML = ns.length ? '' : `<div class="empty">${T('Ce Pokémon n\'apparaît dans aucune herbe, eau ou pêche de ta ROM.', 'This Pokémon does not appear in any grass, water or fishing spot of your ROM.')}</div>`;
    lazyList(L, ns, (n) => {
      const rows = by.get(n).sort((a, c) => c[1][4] - a[1][4]);
      return `<div class="box" style="margin-top:0"><div class="row"><img class="px" loading="lazy" src="${spr(n, true)}" width="48" height="48" alt="" onerror="${IMG_ERR}"><b style="flex:1">${esc(name(n))}${n === S.hunt ? ' 🎯' : ''}</b>${n === S.hunt ? '' : `<button class="btn2" data-n="${n}">🎯 ${T('Chasser', 'Hunt')}</button>`}</div>
        ${rows.map(([p, m]) => `<div class="row" style="padding:5px 0;border-top:1px solid #20285e"><span style="flex:1">${esc(p.name)}${p.johto ? '<span class="tag">JOHTO</span>' : ''}<br><small style="color:var(--mut)">${meth(m[1])} · ${T('niv.', 'Lv.')} ${m[2]}${m[3] !== m[2] ? '–' + m[3] : ''}</small></span><span class="pct">${m[4]} %</span></div>`).join('')}</div>`;
    }, setHunt);
  };
  const drawPlace = () => {
    const q = fold($('q').value.trim());
    const ps = ROM.places.filter((p) => !q || fold(p.name).includes(q) || p.mons.some((m) => natOf(m[0]) && fold(name(natOf(m[0]))).includes(q)));
    lazyList(L, ps.map((p) => ROM.places.indexOf(p)), (i) => {
      const p = ROM.places[i];
      return `<details class="box" style="margin-top:0"${q ? ' open' : ''}><summary style="font-weight:700">${esc(p.name)}${p.johto ? '<span class="tag">JOHTO</span>' : ''} <small style="color:var(--mut)">· ${p.mons.length}</small></summary>
        ${p.mons.map((m) => { const n = natOf(m[0]); return n ? `<button class="it" style="margin-top:6px" data-n="${n}"><img class="px" loading="lazy" src="${spr(n, true)}" alt="" onerror="${IMG_ERR}"><span class="t"><b>${esc(name(n))}${n === S.hunt ? ' 🎯' : ''}</b><small>${meth(m[1])} · ${T('niv.', 'Lv.')} ${m[2]}${m[3] !== m[2] ? '–' + m[3] : ''}</small></span><span class="pct">${m[4]} %</span></button>` : ''; }).join('')}</details>`;
    }, (n) => modal(`<img class="px" src="${spr(n, true)}" alt=""><h3>${esc(name(n))}</h3><div class="row"><button class="btn2" data-m="no">${T('Fermer', 'Close')}</button><button class="btn2 gold" data-m="yes">🎯 ${T('Chasser', 'Hunt')}</button></div>`, (a) => a === 'yes' && setHunt(n)));
  };
  const draw = whereMode === 'mon' ? drawMon : drawPlace;
  $('q').oninput = draw;
  draw();
}
$('fileRom').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  toast(T('Lecture de la ROM…', 'Reading the ROM…'));
  try {
    const r = await readEncounters(f);
    ROM = { game: r.game, file: f.name, t: Date.now(), places: r.places };
    try { localStorage.setItem(KEY_ROM, JSON.stringify(ROM)); } catch { /* gardé pour cette visite seulement */ }
    S.rom = { game: r.game, file: f.name }; save();
    toast(T(`ROM lue : ${r.places.length} lieux.`, `ROM read: ${r.places.length} places.`));
    if (cur === 'where') open('where');
  } catch (err) {
    const why = err?.message;
    toast(why === 'notgen5' ? T('Ce n\'est pas une ROM Pokémon Noir/Blanc 1 ou 2.', 'This is not a Pokémon Black/White 1 or 2 ROM.') : T('Impossible de lire cette ROM (fichier abîmé ?).', 'Could not read this ROM (damaged file?).'));
  }
};

/* Équipes : Coup Critique ne laisse pas une autre page lire ses équipes, donc on ouvre sa recherche */
function pTeams(b) {
  const sugg = [];
  if (S.hunt) sugg.push(S.hunt);
  for (const s of S.shinies) if (!sugg.includes(s.nat) && sugg.length < 8) sugg.push(s.nat);
  b.innerHTML = `<p class="note">${T('Les équipes stratégiques de <b>coupcritique.fr</b> : tape un Pokémon, la recherche s\'ouvre sur leur site avec toutes les équipes (fiches, objets, EVs, export Showdown). Tu peux cumuler avec des virgules.', 'Competitive teams from <b>coupcritique.fr</b>: type a Pokémon and their search opens with every team (sets, items, EVs, Showdown export). Combine with commas.')}</p>
    <div class="row"><input class="in" id="q" type="search" placeholder="${T('Ex. Amphinobi', 'E.g. Amphinobi')}" value="${S.hunt ? esc(FR[S.hunt - 1]) : ''}" autocomplete="off"><button class="btn2 gold" id="go">${T('Chercher ↗', 'Search ↗')}</button></div>
    ${sugg.length ? `<div class="note">${T('Raccourcis', 'Shortcuts')} :</div><div class="row">${sugg.map((n) => `<button class="chip" data-s="${n}">${esc(FR[n - 1])}</button>`).join('')}</div>` : ''}
    <div class="note" style="margin-top:18px">${T('Les noms sont en français sur Coup Critique. Merci à leurs auteurs !', 'Names are in French on Coup Critique. Thanks to their authors!')}</div>`;
  const go = (q) => window.open('https://www.coupcritique.fr/entity/teams' + (q ? '?search=' + encodeURIComponent(q) : ''), '_blank', 'noopener');
  $('go').onclick = () => go($('q').value.trim());
  $('q').onkeydown = (e) => { if (e.key === 'Enter') go($('q').value.trim()); };
  b.querySelectorAll('[data-s]').forEach((x) => (x.onclick = () => go(FR[+x.dataset.s - 1])));
}

/* Réglages */
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
function pSettings(b) {
  const sw = (k) => `<button class="sw2${S[k] ? ' on' : ''}" data-sw="${k}" aria-label="${k}"></button>`;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  b.innerHTML = `
    <div class="set"><span>${T('Langue', 'Language')}</span><div class="seg"><button data-l="fr" class="${S.lang === 'fr' ? 'on' : ''}">Français</button><button data-l="en" class="${S.lang === 'en' ? 'on' : ''}">English</button></div></div>
    <div class="set"><span>${T('Cote shiny', 'Shiny odds')}<small>${T('1/171 = Boundless avec le Charme Chroma', '1/171 = Boundless with the Shiny Charm')}</small></span><select class="sel" id="odds">${ODDS.map((o) => `<option value="${o}"${o === S.odds ? ' selected' : ''}>1/${o}</option>`).join('')}</select></div>
    <div class="set"><span>${T('Son du shiny', 'Shiny sound')}</span>${sw('sound')}</div>
    <div class="set"><span>${T('Vibration', 'Vibration')}<small>${T('à chaque +1 (Android)', 'on each +1 (Android)')}</small></span>${sw('vibrate')}</div>
    <div class="set"><span>${T('Garder l\'écran allumé', 'Keep the screen on')}<small>${T('pendant que la page est ouverte', 'while the page is open')}</small></span>${sw('wake')}</div>
    <div class="set"><span>${T('Compteur de cette chasse', 'This hunt\'s counter')}<small>${S.hunt ? esc(name(S.hunt)) + ' : ' + fmtN(count()) : '—'}</small></span><button class="btn2" id="setn"${S.hunt ? '' : ' disabled'}>${T('Modifier', 'Edit')}</button></div>
    <div class="box"><h3>${T('Installer sur l\'écran d\'accueil', 'Install on the home screen')}</h3>
      <p class="note" style="margin:0 0 8px">${standalone ? T('C\'est déjà installé 👍', 'Already installed 👍') : ios ? T('Sur iPhone : bouton Partager ⬆️ en bas de Safari, puis « Sur l\'écran d\'accueil ».', 'On iPhone: Safari\'s Share ⬆️ button, then "Add to Home Screen".') : T('Sur Android : menu ⋮ de Chrome, puis « Installer l\'application » (ou « Ajouter à l\'écran d\'accueil »).', 'On Android: Chrome\'s ⋮ menu, then "Install app" (or "Add to Home screen").')}</p>
      ${installEvt && !standalone ? `<button class="btn2 gold" id="inst">${T('Installer', 'Install')}</button>` : ''}
      <p class="note" style="margin:8px 0 0">${T('Astuce : avec l\'écran partagé d\'Android (ou une fenêtre flottante), tu gardes le jeu et le compteur côte à côte.', 'Tip: with Android split screen (or a pop-up window), keep the game and the counter side by side.')}</p></div>
    <div class="box"><h3>${T('Sauvegarde de tes chiffres', 'Back up your numbers')}</h3>
      <p class="note" style="margin:0 0 8px">${T('Tout est gardé dans ce navigateur. Fais une copie de temps en temps (ou pour changer de téléphone).', 'Everything is kept in this browser. Make a copy now and then (or to change phones).')}</p>
      <div class="row"><button class="btn2" id="exp">💾 ${T('Sauvegarder', 'Back up')}</button><button class="btn2" id="imp">📂 ${T('Restaurer', 'Restore')}</button><button class="btn2 red" id="rst">${T('Tout effacer', 'Erase all')}</button></div></div>
    <p class="note" style="text-align:center;margin-top:18px">Compteur Shiny · ${T('version téléphone', 'phone version')} 1.0 · ${T('créé par', 'made by')} <b>tullipine-bit</b><br>${T('Sur PC, le BetaCompteur et Souldew comptent tout seuls.', 'On PC, BetaCompteur and Souldew count by themselves.')}</p>`;
  b.querySelectorAll('[data-l]').forEach((x) => (x.onclick = () => { S.lang = x.dataset.l; save(); render(); open('settings'); }));
  b.querySelectorAll('[data-sw]').forEach((x) => (x.onclick = () => { const k = x.dataset.sw; S[k] = !S[k]; save(); x.classList.toggle('on', S[k]); renderTabs(); if (k === 'wake') wake(); if (k === 'sound' && S.sound) chime(); if (k === 'vibrate') buzz(30); }));
  $('odds').onchange = (e) => { S.odds = +e.target.value; save(); render(); };
  $('setn').onclick = () => {
    modal(`<h3>${esc(name(S.hunt))}</h3><p class="note">${T('Nombre de rencontres de cette chasse :', 'Encounters for this hunt:')}</p><input class="in" id="nn" type="number" inputmode="numeric" min="0" value="${count()}" style="width:100%;text-align:center;font-size:22px"><div class="row"><button class="btn2" data-m="no">${T('Annuler', 'Cancel')}</button><button class="btn2 gold" data-m="yes">OK</button></div>`,
      (a, box) => { if (a !== 'yes') return; const v = Math.max(0, Math.floor(+box.querySelector('#nn').value || 0)); S.counts[S.hunt] = v; log({ type: 'fix', nat: S.hunt, t: Date.now(), n: v }); save(); render(); open('settings'); });
  };
  if ($('inst')) $('inst').onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; open('settings'); };
  $('exp').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'compteur-shiny-tel', v: 1, data: S }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `compteur-shiny-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('imp').onclick = () => $('fileBackup').click();
  $('rst').onclick = () => modal(`<h3>${T('Tout effacer ?', 'Erase everything?')}</h3><p>${T('Compteurs, shinies, historique et ROM lue seront effacés de ce téléphone. Impossible de revenir en arrière.', 'Counters, shinies, history and the read ROM will be erased from this phone. This cannot be undone.')}</p><div class="row"><button class="btn2" data-m="no">${T('Non', 'No')}</button><button class="btn2 red" data-m="yes">${T('Tout effacer', 'Erase all')}</button></div>`,
    (a) => { if (a !== 'yes') return; const lang = S.lang; S = { ...DEF, lang }; ROM = null; localStorage.removeItem(KEY_ROM); save(); render(); close(); });
}
$('fileBackup').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (j.app !== 'compteur-shiny-tel' || typeof j.data !== 'object') throw 0;
    modal(`<h3>${T('Restaurer cette sauvegarde ?', 'Restore this backup?')}</h3><p>${(j.data.shinies || []).length} shiny · ${Object.keys(j.data.counts || {}).length} ${T('chasses', 'hunts')}</p><p class="note">${T('Elle remplace les chiffres actuels de ce téléphone.', 'It replaces the current numbers on this phone.')}</p><div class="row"><button class="btn2" data-m="no">${T('Non', 'No')}</button><button class="btn2 gold" data-m="yes">${T('Restaurer', 'Restore')}</button></div>`,
      (a) => { if (a !== 'yes') return; S = { ...DEF, ...j.data }; save(); render(); close(); toast(T('Sauvegarde restaurée.', 'Backup restored.')); });
  } catch { toast(T('Ce fichier n\'est pas une sauvegarde du Compteur Shiny.', 'This file is not a Compteur Shiny backup.')); }
};

/* ------------------------------------------------------------------ petits outils d'affichage */
function modal(html, cb) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="mc">${html}</div>`;
  document.body.appendChild(m);
  m.onclick = (e) => {
    const b = e.target.closest('[data-m]');
    if (!b && e.target !== m) return;
    const a = b ? b.dataset.m : 'no';
    m.remove();
    cb && cb(a, m);
  };
  const inp = m.querySelector('input'); if (inp) setTimeout(() => inp.select(), 50);
}
let toastT = null;
function toast(msg, act, fn) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button>${esc(act)}</button>` : ''}`;
  if (act) t.querySelector('button').onclick = () => { t.remove(); fn(); };
  document.body.appendChild(t);
  clearTimeout(toastT);
  toastT = setTimeout(() => t.remove(), act ? 6000 : 3000);
}
function confetti() {
  const b = document.createElement('div');
  b.className = 'boom';
  for (let i = 0; i < 40; i++) {
    const s = document.createElement('i');
    s.textContent = ['✨', '★', '✦'][i % 3];
    s.style.left = Math.random() * 100 + 'vw';
    s.style.color = ['#ffd447', '#3be3ff', '#ff4fd8'][i % 3];
    s.style.fontSize = 14 + Math.random() * 18 + 'px';
    s.style.animationDelay = Math.random() * 0.5 + 's';
    b.appendChild(s);
  }
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 2600);
}

render();
wake();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
