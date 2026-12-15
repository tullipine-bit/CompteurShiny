// Compteur Shiny – onglet « Où trouver » – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0, comme souldew).
// Lit les tables de rencontres de la ROM lancée (romDataNow().data.enc5, shared/live/romloc.mjs gen5Encounters) : un jeu
// randomisé donne donc SES Pokémon, route par route, avant même d'y être allé. Gen 5 (Noir/Blanc 1 et 2, Boundless).
import { html, useState, useMemo } from '/vendor/htm-preact.mjs';
import { Sprite } from './ui.mjs';
import { FAKEMON } from './data.mjs';
import { tr, LANG } from './shinycounter.mjs';

const METHODS_FR = ['Herbe', 'Herbe sombre', 'Herbe bruissante', 'Surf', 'Surf (remous)', 'Pêche', 'Pêche (remous)'];
const METHODS_EN = ['Grass', 'Dark grass', 'Rustling grass', 'Surf', 'Surf (ripples)', 'Fishing', 'Fishing (ripples)'];
const ICON = ['🌿', '🌑', '✨', '🌊', '💧', '🎣', '🎣'];
const meth = (m) => (LANG === 'en' ? METHODS_EN : METHODS_FR)[m] || '?';
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const CACHE = new WeakMap();
/** Toute la carte du jeu : { places: [{ name, johto, mons: [{ id, m, lo, hi, p }] }], bySp: Map(id → [{ place, johto, m, lo, hi, p }]) } */
export function whereIndex(rom) {
  const d = rom?.data;
  if (!d?.enc5 || !d.zoneHeaders) return null;
  if (CACHE.has(d)) return CACHE.get(d);
  const sp = rom.species;
  const app = (n) => (sp?.map ? sp.map[n] || (sp.unknown?.[n] ? FAKEMON + n : 0) : n);
  const nz = Math.floor(d.zoneHeaders.length / 96);
  const places = new Map(); // nom → { name, johto, order, mons: Map(key → e) }
  const doneSet = new Set();
  for (let z = 0; z < nz; z++) {
    const set = parseInt(d.zoneHeaders.substr((z * 48 + 0x14) * 2, 2), 16);
    if (set === 255 || !d.enc5[set]?.length) continue;
    const loc = d.mapLoc?.[z];
    const name = (Number.isInteger(loc) && d.names?.[loc]) || `Zone ${z}`;
    if (doneSet.has(`${name}|${set}`)) continue;
    doneSet.add(`${name}|${set}`);
    if (!places.has(name)) places.set(name, { name, johto: loc >= 256, order: places.size, mons: new Map() });
    const P = places.get(name);
    for (const [m, n, , lo, hi, p] of d.enc5[set]) {
      const id = app(n);
      if (!id) continue;
      const k = `${m}|${id}`;
      const was = P.mons.get(k);
      if (!was) P.mons.set(k, { id, m, lo, hi, p });
      else { was.lo = Math.min(was.lo, lo); was.hi = Math.max(was.hi, hi); was.p = Math.max(was.p, p); }
    }
  }
  const out = { places: [], bySp: new Map() };
  for (const P of places.values()) {
    const mons = [...P.mons.values()].sort((a, b) => a.m - b.m || b.p - a.p);
    out.places.push({ name: P.name, johto: P.johto, mons });
    for (const e of mons) {
      if (!out.bySp.has(e.id)) out.bySp.set(e.id, []);
      out.bySp.get(e.id).push({ place: P.name, johto: P.johto, m: e.m, lo: e.lo, hi: e.hi, p: e.p });
    }
  }
  for (const l of out.bySp.values()) l.sort((a, b) => b.p - a.p);
  CACHE.set(d, out);
  return out;
}

export const WHERE_CSS = `
.scx .wh .whm{display:flex;gap:6px;margin-bottom:8px}
.scx .wh .whm button{flex:1;font:inherit;font-size:12px;font-weight:800;background:#1e2450;color:#cfd5ff;border:1px solid #34408a;border-radius:8px;padding:6px;cursor:pointer}
.scx .wh .whm button.on{border-color:#3be3ff;color:#ffd447}
.scx .wh input{width:100%;font:inherit;background:#1e2450;color:#e9ecff;border:1px solid #34408a;border-radius:6px;padding:7px 9px;margin-bottom:8px}
.scx .wh .wl{display:flex;flex-direction:column;gap:4px}
.scx .wh .wr{display:flex;align-items:center;gap:8px;width:100%;text-align:left;font:inherit;color:inherit;background:#141a40;border:1px solid #2c3672;border-radius:10px;padding:4px 8px;cursor:pointer}
.scx .wh .wr:hover{border-color:#3be3ff}
.scx .wh .wr b{flex:1;font-weight:800;font-size:13px}
.scx .wh .wr small{color:#9aa3d8;font-size:11px;white-space:nowrap}
.scx .wh .wr.here{border-color:#47e38a}
.scx .wh .hd{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.scx .wh .hd b{font-size:18px;font-weight:900;flex:1}
.scx .wh .hd button,.scx .wh .bk{font:inherit;font-size:12px;font-weight:800;background:#2a3270;color:#e9ecff;border:0;border-radius:6px;padding:6px 10px;cursor:pointer}
.scx .wh .hd button.go{background:#3be3ff;color:#0c0f24}
.scx .wh .loc{display:grid;grid-template-columns:1fr auto auto;gap:2px 10px;align-items:center;background:#141a40;border:1px solid #2c3672;border-radius:10px;padding:6px 9px;font-size:13px;cursor:pointer}
.scx .wh .loc:hover{border-color:#3be3ff}
.scx .wh .loc.here{border-color:#47e38a}
.scx .wh .loc .mt{grid-column:1/-1;color:#9aa3d8;font-size:11px}
.scx .wh .pc{font-weight:900;color:#ff4fd8}
.scx .wh .lv{color:#3be3ff;font-weight:800;font-size:12px}
.scx .wh .jt{font-size:10px;font-weight:900;color:#ff4fd8;background:#ff4fd822;border-radius:4px;padding:0 5px;margin-left:6px}
.scx .wh .ms{font-size:11px;font-weight:900;color:#ffd447;margin:8px 0 4px}
.scx .wh .tip{font-size:11px;color:#9aa3d8;margin-top:8px}`;

/** L'onglet « Où trouver » : par Pokémon (où il vit) ou par lieu (qui vit là). */
export function WherePanel({ counter, rom, here, gen = 5, name }) {
  const idx = useMemo(() => whereIndex(rom), [rom?.data]);
  const hunt = counter.d.chasse;
  const [mode, setMode] = useState('mon'); // 'mon' | 'lieu'
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(hunt && idx?.bySp.has(hunt) ? hunt : 0);
  const [lieu, setLieu] = useState('');
  const herePlace = here?.name || '';
  if (!idx) {
    return html`<div class="panel wh"><h3>${tr('Où trouver', 'Where to find')}</h3>
      <div class="empty">${rom?.data ? tr('Cet onglet marche avec les jeux Pokémon Noir/Blanc et Noir 2/Blanc 2 (Boundless compris).', 'This tab works with Pokémon Black/White and Black 2/White 2 (Boundless included).') : tr('Lance ton jeu : le compteur lit les Pokémon sauvages directement dans ta ROM (même randomisée).', 'Start your game: the counter reads the wild Pokémon straight from your ROM (even randomized).')}</div></div>`;
  }
  const nq = norm(q).trim();
  const lvl = (e) => (e.lo === e.hi ? `${tr('niv.', 'Lv.')} ${e.lo}` : `${tr('niv.', 'Lv.')} ${e.lo}–${e.hi}`);
  const modes = html`<div class="whm">
    <button class=${mode === 'mon' ? 'on' : ''} onClick=${() => { setMode('mon'); setQ(''); }}>${tr('Par Pokémon', 'By Pokémon')}</button>
    <button class=${mode === 'lieu' ? 'on' : ''} onClick=${() => { setMode('lieu'); setQ(''); }}>${tr('Par lieu', 'By place')}</button></div>`;

  let body;
  if (mode === 'mon' && sel) {
    const l = idx.bySp.get(sel) || [];
    body = html`<div class="hd"><${Sprite} id=${sel} size=${56} gen=${gen} /><b>${name(sel)}</b>
        ${sel !== hunt && html`<button class="go" onClick=${() => counter.choose(sel)}>🎯 ${tr('Chasser', 'Hunt')}</button>`}
        <button onClick=${() => setSel(0)}>◀ ${tr('Liste', 'List')}</button></div>
      <div class="sub">${tr(`Trouvable dans ${new Set(l.map((e) => e.place)).size} lieu(x) de ton jeu`, `Found in ${new Set(l.map((e) => e.place)).size} place(s) of your game`)}</div>
      <div class="wl">${l.map((e, i) => html`<div key=${i} class=${`loc${e.place === herePlace ? ' here' : ''}`} title=${tr('Voir tout ce lieu', 'See this whole place')} onClick=${() => { setMode('lieu'); setLieu(e.place); }}>
          <span>${ICON[e.m]} <b>${e.place}</b>${e.johto ? html`<span class="jt">JOHTO</span>` : ''}${e.place === herePlace ? html` <small style="color:#47e38a">· ${tr('tu es ici', 'you are here')}</small>` : ''}</span>
          <span class="lv">${lvl(e)}</span><span class="pc">${e.p} %</span>
          <span class="mt">${meth(e.m)}</span></div>`)}</div>`;
  } else if (mode === 'mon') {
    let ids = [...idx.bySp.keys()].sort((a, b) => a - b);
    if (nq) ids = ids.filter((id) => norm(name(id)).includes(nq) || String(id) === nq.replace(/^#?0*/, ''));
    body = html`<input type="search" placeholder=${tr('Quel Pokémon ? (nom ou n°)', 'Which Pokémon? (name or no.)')} value=${q} onInput=${(e) => setQ(e.currentTarget.value)} />
      <div class="sub">${tr(`${idx.bySp.size} Pokémon sauvages dans ton jeu`, `${idx.bySp.size} wild Pokémon in your game`)}</div>
      <div class="wl">${ids.slice(0, 300).map((id) => {
        const l = idx.bySp.get(id);
        const best = l[0];
        return html`<button key=${id} class="wr" onClick=${() => setSel(id)}><${Sprite} id=${id} size=${36} gen=${gen} /><b>${name(id)}</b>
          <small>${new Set(l.map((e) => e.place)).size} ${tr('lieu(x)', 'place(s)')} · ${tr('meilleur', 'best')} : ${best.place} ${best.p} %</small></button>`;
      })}${!ids.length && html`<div class="empty">${tr('Ce Pokémon ne vit nulle part à l\'état sauvage dans ton jeu.', 'This Pokémon does not live in the wild anywhere in your game.')}</div>`}</div>`;
  } else if (lieu) {
    const P = idx.places.find((x) => x.name === lieu);
    const groups = [];
    for (const e of P?.mons || []) {
      const g = groups.find((x) => x.m === e.m);
      if (g) g.mons.push(e); else groups.push({ m: e.m, mons: [e] });
    }
    body = html`<div class="hd"><b>📍 ${lieu}${P?.johto ? html`<span class="jt">JOHTO</span>` : ''}</b><button onClick=${() => setLieu('')}>◀ ${tr('Lieux', 'Places')}</button></div>
      ${groups.map((g) => html`<div key=${g.m}><div class="ms">${ICON[g.m]} ${meth(g.m)}</div><div class="wl">${g.mons.map((e) => html`<button key=${e.id} class="wr" onClick=${() => { setMode('mon'); setSel(e.id); }}>
          <${Sprite} id=${e.id} size=${36} gen=${gen} shiny=${counter.shinyOf(e.id) > 0} /><b>${name(e.id)}</b><span class="lv">${lvl(e)}</span> <span class="pc">${e.p} %</span></button>`)}</div></div>`)}`;
  } else {
    let pl = idx.places;
    if (nq) pl = pl.filter((P) => norm(P.name).includes(nq) || P.mons.some((e) => norm(name(e.id)).includes(nq)));
    body = html`<input type="search" placeholder=${tr('Quel lieu ? (ex. Route 4)', 'Which place? (e.g. Route 4)')} value=${q} onInput=${(e) => setQ(e.currentTarget.value)} />
      <div class="wl">${pl.map((P) => html`<button key=${P.name} class=${`wr${P.name === herePlace ? ' here' : ''}`} onClick=${() => setLieu(P.name)}>
          <b>📍 ${P.name}${P.johto ? html`<span class="jt">JOHTO</span>` : ''}</b><small>${new Set(P.mons.map((e) => e.id)).size} Pokémon${P.name === herePlace ? tr(' · tu es ici', ' · you are here') : ''}</small></button>`)}
        ${!pl.length && html`<div class="empty">${tr('Aucun lieu trouvé.', 'No place found.')}</div>`}</div>`;
  }
  return html`<div class="panel wh"><h3>${tr('Où trouver', 'Where to find')}</h3>
    ${modes}${body}
    <div class="tip">${tr('Lu directement dans ta ROM : si ton jeu est randomisé, ce sont TES Pokémon. Les pourcentages sont par méthode (herbe, surf, pêche…), toutes saisons confondues.', 'Read straight from your ROM: if your game is randomized, these are YOUR Pokémon. Percentages are per method (grass, surf, fishing…), all seasons together.')}</div>
  </div>`;
}
