// Compteur Shiny – onglet « Équipes » (Coup Critique) – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0, comme souldew).
// Les équipes viennent de coupcritique.fr, par le serveur de souldew (/api/cc/…, server/app.mjs).
// Chaque fiche garde le lien vers la vraie page du site : les équipes appartiennent à leurs auteurs et à Coup Critique.
import { html, useState, useEffect, useRef } from '/vendor/htm-preact.mjs';
import { Sprite } from './ui.mjs';
import { openExternal } from './ui.mjs';
import { api } from './api.mjs';
import { pokeapi } from './data.mjs';
import { tr, LANG } from './shinycounter.mjs';

const SITE = 'https://www.coupcritique.fr';
const key = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

// Nom anglais de Showdown (« Samurott-Hisui », « Staraptor-Mega ») → n° du Pokédex national, pour le sprite.
let BYNAME = null;
function dexOf(name) {
  if (!BYNAME) {
    BYNAME = new Map();
    const en = pokeapi()?.names?.en || {};
    for (const [id, n] of Object.entries(en)) if (Number(id) > 0 && Number(id) <= 1025) BYNAME.set(key(n), Number(id));
  }
  const parts = String(name || '').split('-');
  for (let i = parts.length; i > 0; i--) {
    const id = BYNAME.get(key(parts.slice(0, i).join('-')));
    if (id) return id;
  }
  return 0;
}
const nm = (x) => (x ? (LANG === 'en' ? x.name : x.nom || x.name) : '');
const STATS = [['hp', 'PV', 'HP'], ['atk', 'Atq', 'Atk'], ['def', 'Déf', 'Def'], ['spa', 'Atq Spé', 'SpA'], ['spd', 'Déf Spé', 'SpD'], ['spe', 'Vit', 'Spe']];
const spread = (o, skip) => STATS.filter(([k]) => o?.[k] !== skip).map(([k, fr, en]) => `${o[k]} ${tr(fr, en)}`).join(' / ');

export const CC_CSS = `
.scx .panel.cc{max-height:640px}
.scx .cc .ccf{display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap}
.scx .cc .ccf input{flex:1 1 180px;font:inherit;background:#1e2450;color:#e9ecff;border:1px solid #34408a;border-radius:6px;padding:7px 9px}
.scx .cc .ccf select{font:inherit;background:#1e2450;color:#e9ecff;border:1px solid #34408a;border-radius:6px;padding:6px 8px}
.scx .cc .ccf button,.scx .cc .ccb button{font:inherit;font-size:12px;font-weight:800;background:#3be3ff;color:#0c0f24;border:0;border-radius:6px;padding:7px 12px;cursor:pointer}
.scx .cc .ccb button.g{background:#2a3270;color:#e9ecff}
.scx .cc .chips{display:flex;gap:6px;flex-wrap:wrap;margin:-2px 0 8px}
.scx .cc .chips button{font:inherit;font-size:11px;font-weight:800;background:#262e66;color:#cfd5ff;border:1px solid #3a4590;border-radius:999px;padding:3px 10px;cursor:pointer}
.scx .cc .tl{display:flex;flex-direction:column;gap:6px}
.scx .cc .tm{display:block;width:100%;text-align:left;font:inherit;color:inherit;background:#141a40;border:1px solid #2c3672;border-radius:10px;padding:7px 9px;cursor:pointer}
.scx .cc .tm:hover{border-color:#3be3ff}
.scx .cc .tm .t1{display:flex;gap:6px;align-items:baseline;font-size:13px}
.scx .cc .tm .t1 b{flex:1;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.scx .cc .tier{font-size:11px;font-weight:900;background:#ff4fd8;color:#fff;border-radius:4px;padding:1px 6px;white-space:nowrap}
.scx .cc .cert{color:#ffd447;font-weight:900}
.scx .cc .t2{display:flex;gap:2px;margin:3px 0 1px}
.scx .cc .t3{font-size:11px;color:#9aa3d8}
.scx .cc .pg{display:flex;justify-content:center;align-items:center;gap:10px;margin-top:8px;font-size:12px;font-weight:800}
.scx .cc .pg button{font:inherit;background:#2a3270;color:#e9ecff;border:0;border-radius:6px;padding:5px 10px;cursor:pointer}
.scx .cc .pg button:disabled{opacity:.4;cursor:default}
.scx .cc .ft h4{margin:0;font-size:18px;font-weight:900}
.scx .cc .ft .by{font-size:12px;color:#9aa3d8;margin:2px 0 6px}
.scx .cc .ft .ds{font-size:12px;color:#cfd5ff;white-space:pre-wrap;background:#141a40;border-radius:8px;padding:7px 9px;margin-bottom:8px}
.scx .cc .ccb{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}
.scx .cc .sets{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}
.scx .cc .set{background:#141a40;border:1px solid #2c3672;border-radius:10px;padding:8px}
.scx .cc .set .sh{display:flex;gap:8px;align-items:center}
.scx .cc .set .sh b{font-size:14px;font-weight:900;display:block}
.scx .cc .set .sh small{font-size:11px;color:#9aa3d8;display:block}
.scx .cc .set .ln{font-size:12px;margin-top:3px}
.scx .cc .set .ln i{font-style:normal;color:#9aa3d8}
.scx .cc .set ul{margin:5px 0 0;padding-left:16px;font-size:12px}
.scx .cc .set ul li::marker{color:#ff4fd8}
.scx .cc .src{font-size:11px;color:#9aa3d8;margin-top:10px;text-align:center}
.scx .cc .src a{color:#3be3ff;cursor:pointer;text-decoration:underline}`;

/** L'onglet « Équipes » : chercher sur Coup Critique, la liste, la fiche. */
export function TeamsPanel({ hunt = '', team = [] }) {
  const [q, setQ] = useState('');
  const [gen, setGen] = useState('');
  const [cert, setCert] = useState(false);
  const [page, setPage] = useState(1);
  const [res, setRes] = useState(null); // { teams, nbPages }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [fiche, setFiche] = useState(null); // id | null
  const asked = useRef('');

  const load = async (search, g, c, p) => {
    const qs = new URLSearchParams({ page: String(p) });
    if (search) qs.set('search', search);
    if (g) qs.set('gen', g);
    if (c) qs.set('certified', '1');
    const k = qs.toString();
    asked.current = k;
    setBusy(true); setErr('');
    try {
      const r = await api.get(`/api/cc/teams?${qs}`);
      if (asked.current === k) setRes(r);
    } catch {
      if (asked.current === k) { setErr(tr('Coup Critique ne répond pas. Vérifie ta connexion internet et réessaie.', 'Coup Critique is not answering. Check your internet connection and try again.')); setRes(null); }
    } finally {
      if (asked.current === k) setBusy(false);
    }
  };
  useEffect(() => { load(q.trim(), gen, cert, page); }, [gen, cert, page]);
  const go = (s = q) => { setQ(s); setFiche(null); if (page !== 1) setPage(1); else load(s.trim(), gen, cert, 1); };

  if (fiche) return html`<div class="panel cc"><${TeamSheet} id=${fiche} onBack=${() => setFiche(null)} /></div>`;

  const sugg = [...new Set([hunt, ...(team || [])].filter(Boolean))].slice(0, 7);
  return html`<div class="panel cc">
    <h3>${tr('Équipes', 'Teams')}</h3>
    <div class="sub">${tr('Les équipes stratégiques de Coup Critique', 'Strategy teams from Coup Critique')}</div>
    <form class="ccf" onSubmit=${(e) => { e.preventDefault(); go(); }}>
      <input type="search" placeholder=${tr('Un Pokémon, ex. Amphinobi', 'A Pokémon, e.g. Greninja')} value=${q} onInput=${(e) => setQ(e.currentTarget.value)} />
      <select value=${gen} onChange=${(e) => { setGen(e.currentTarget.value); setPage(1); }} title=${tr('Génération', 'Generation')}>
        <option value="">${tr('Toutes gén.', 'All gens')}</option>
        ${[9, 8, 7, 6, 5, 4, 3, 2, 1].map((g) => html`<option value=${String(g)}>${tr('Gén.', 'Gen')} ${g}</option>`)}
      </select>
      <select value=${cert ? '1' : ''} onChange=${(e) => { setCert(e.currentTarget.value === '1'); setPage(1); }}>
        <option value="">${tr('Toutes', 'All')}</option><option value="1">${tr('Certifiées', 'Certified')}</option>
      </select>
      <button type="submit">${tr('Chercher', 'Search')}</button>
    </form>
    ${sugg.length > 0 && html`<div class="chips">${sugg.map((s) => html`<button key=${s} onClick=${() => go(s)}>${s}</button>`)}</div>`}
    ${err ? html`<div class="empty">${err}</div>`
      : !res ? html`<div class="empty">${tr('Chargement…', 'Loading…')}</div>`
      : !res.teams.length ? html`<div class="empty">${tr('Aucune équipe trouvée.', 'No team found.')}</div>`
      : html`<div class="tl" style=${busy ? 'opacity:.5' : ''}>${res.teams.map((t) => html`<button key=${t.id} class="tm" onClick=${() => setFiche(t.id)}>
          <div class="t1">${t.certified ? html`<span class="cert" title=${tr('Certifiée', 'Certified')}>✔</span>` : ''}<b>${t.name}</b><span class="tier">${t.tier} · ${tr('G', 'G')}${t.gen}</span></div>
          <div class="t2">${t.mons.map((m, i) => html`<span key=${i} title=${nm(m)}><${Sprite} id=${dexOf(m.name)} size=${40} gen=${9} /></span>`)}</div>
          <div class="t3">${tr('par', 'by')} ${t.user}${t.date ? ` · ${t.date.split('-').reverse().join('/')}` : ''}${t.likes ? ` · ♥ ${t.likes}` : ''}${t.tags.length ? ` · ${t.tags.join(', ')}` : ''}</div>
        </button>`)}</div>
        ${res.nbPages > 1 && html`<div class="pg"><button disabled=${page <= 1 || busy} onClick=${() => setPage(page - 1)}>◀</button>${tr('Page', 'Page')} ${page} / ${res.nbPages}<button disabled=${page >= res.nbPages || busy} onClick=${() => setPage(page + 1)}>▶</button></div>`}`}
    <div class="src">${tr('Source', 'Source')} : <a onClick=${() => openExternal(`${SITE}/entity/teams`)}>coupcritique.fr</a> — ${tr('merci à leurs auteurs', 'thanks to their authors')}</div>
  </div>`;
}

/** La fiche d'une équipe : les 6 Pokémon avec objet, talent, nature, EVs, attaques. */
function TeamSheet({ id, onBack }) {
  const [t, setT] = useState(null);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    api.get(`/api/cc/teams/${id}`).then((r) => live && setT(r)).catch(() => live && setErr(tr('Impossible de charger cette équipe.', 'Could not load this team.')));
    return () => { live = false; };
  }, [id]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(t.export); } catch {
      const a = document.createElement('textarea'); a.value = t.export; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const back = html`<button class="g" onClick=${onBack}>◀ ${tr('Retour à la liste', 'Back to the list')}</button>`;
  if (err) return html`<div class="ccb">${back}</div><div class="empty">${err}</div>`;
  if (!t) return html`<div class="ccb">${back}</div><div class="empty">${tr('Chargement de la fiche…', 'Loading the team…')}</div>`;
  return html`<div class="ft">
    <div class="ccb">${back}
      ${t.export && html`<button onClick=${copy}>${copied ? tr('✔ Copiée !', '✔ Copied!') : tr('📋 Copier pour Showdown', '📋 Copy for Showdown')}</button>`}
      <button class="g" onClick=${() => openExternal(`${SITE}/entity/teams/${t.id}`)}>${tr('Voir sur Coup Critique ↗', 'Open on Coup Critique ↗')}</button></div>
    <h4>${t.certified ? html`<span class="cert">✔ </span>` : ''}${t.name}</h4>
    <div class="by">${t.tier} · ${tr('Gén.', 'Gen')} ${t.gen} · ${tr('par', 'by')} ${t.user}${t.date ? ` · ${t.date.split('-').reverse().join('/')}` : ''}${t.tags.length ? ` · ${t.tags.join(', ')}` : ''}</div>
    ${t.description && html`<div class="ds">${t.description}</div>`}
    <div class="sets">${t.mons.map((m, i) => html`<div key=${i} class="set">
      <div class="sh"><${Sprite} id=${dexOf(m.name)} shiny=${m.shiny} size=${56} gen=${9} />
        <div><b>${m.nickname || nm(m)}${m.shiny ? ' ★' : ''}</b><small>${m.types.map(nm).join(' / ')}${m.level !== 100 ? ` · ${tr('niv.', 'Lv.')} ${m.level}` : ''}</small></div></div>
      ${m.item && html`<div class="ln"><i>${tr('Objet', 'Item')} :</i> ${nm(m.item)}</div>`}
      ${m.ability && html`<div class="ln"><i>${tr('Talent', 'Ability')} :</i> ${nm(m.ability)}</div>`}
      ${m.nature && html`<div class="ln"><i>Nature :</i> ${nm(m.nature)}</div>`}
      ${m.tera && html`<div class="ln"><i>Tera :</i> ${nm(m.tera)}</div>`}
      ${spread(m.evs, 0) && html`<div class="ln"><i>EVs :</i> ${spread(m.evs, 0)}</div>`}
      ${spread(m.ivs, 31) && html`<div class="ln"><i>IVs :</i> ${spread(m.ivs, 31)}</div>`}
      <ul>${m.moves.map((mv, k) => html`<li key=${k}>${nm(mv)}</li>`)}</ul>
    </div>`)}</div>
    <div class="src">${tr('Équipe de', 'Team by')} ${t.user} ${tr('sur', 'on')} <a onClick=${() => openExternal(`${SITE}/entity/teams/${t.id}`)}>coupcritique.fr</a></div>
  </div>`;
}
