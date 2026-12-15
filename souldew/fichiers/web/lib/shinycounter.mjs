// Compteur Shiny – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0, comme souldew).
// Compteur shiny (ajout) : la fenêtre du « Compteur Shiny » dans souldew. Elle compte les combats sauvages par espèce,
// la chaîne depuis le dernier shiny et les shinies trouvés, à partir des lectures de combat de souldew
// (shared/live/parse.mjs playerBattle) – les mêmes que le panneau de combat. Les combats de dresseurs ne comptent pas.
// Les chiffres restent dans souldew (localStorage), d'une session à l'autre.
import { html, useState, useEffect } from '/vendor/htm-preact.mjs';
import { Sprite } from './ui.mjs';
import { speciesName, FAKEMON } from './data.mjs';
import { wildBattle } from './missed.mjs';
import { GuidePanel, GUIDE_CSS } from './shinyguide.mjs';
import { TeamsPanel, CC_CSS } from './ccteams.mjs';
import { WherePanel, WHERE_CSS } from './shinywhere.mjs';

const KEY = 'souldew.shinyCounter.v1';
/** La langue de l'affichage ('fr' | 'en') : le réglage du compteur (bouton FR/EN), gardé avec ses chiffres. */
export let LANG = 'fr';
export const setLang = (l) => { LANG = l === 'en' ? 'en' : 'fr'; };
/** Le texte dans la langue choisie. */
export const tr = (fr, en) => (LANG === 'en' ? en : fr);
const LOC = () => (LANG === 'en' ? 'en-GB' : 'fr-FR');
/** Lectures « sauvage » qu'il faut avant de compter un combat (une lecture isolée ne décide rien). */
const READS = 2;
/** Rencontres de la même espèce, parmi les dernières, pour deviner la chasse. */
const GUESS = 3;
/** Un combat qui « revient » moins de 1,6 s après sa dernière lecture est le même (une lecture qui a clignoté). */
const FLICKER_MS = 1600;
/** Au-delà de 5 min sans rencontre, la pause ne compte pas dans le temps de chasse. */
const IDLE_MS = 5 * 60 * 1000;
/** No spoil : l'alerte arrive 8 s après le début du combat. */
const NOSPOIL_MS = 8000;

const vide = () => ({ total: 0, esp: {}, dep: {}, temps: {}, shinies: [], chasse: 0, verrou: false, rec: [], taux: 171, muet: false, nospoil: false, lastAt: 0 });

export class ShinyCounter {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.d = vide();
    try {
      const raw = storage?.getItem(KEY);
      if (raw) this.d = { ...vide(), ...JSON.parse(raw) };
      setLang(this.d.lang);
    } catch { /* stockage indisponible : on compte quand même, sans garder */ }
    // (une fois : le joueur a le Charme Chroma – Boundless 1 sur 171)
    if (!this.d.charme171) { this.d.charme171 = 1; this.d.taux = 171; this.save(); }
    this.session = 0;
    this.cur = null; // le combat en cours : { wild, trainer, foes: Map, counted, last }
    this.lastEnd = null;
    this.hit = null; // la dernière alerte montrée : { species, n, phase, chasse, at }
    this.listeners = new Set();
  }

  save() {
    try { this.storage?.setItem(KEY, JSON.stringify(this.d)); } catch { /* plein ou refusé */ }
  }

  changed() { for (const f of this.listeners) { try { f(); } catch { /* */ } } }

  /** Une lecture de combat (null hors combat) → { species, shiny, level, n, phase } au moment où un combat sauvage est compté. */
  see(fight, now = Date.now()) {
    if (!fight || !fight.enemy?.species || fight.tutorial) {
      if (fight) return null; // (un combat sans adversaire lu : il continue)
      let out = null;
      const c0 = this.cur;
      // un combat très court (avance rapide, fuite immédiate) : vu sauvage, jamais dresseur → il compte à sa fin
      if (c0 && !c0.counted && c0.wild >= 1 && c0.trainer === 0) {
        c0.counted = true;
        out = this.count(this.foe(), now);
      }
      if (c0) this.lastEnd = { foe: this.foe(), at: c0.last, counted: c0.counted };
      this.cur = null;
      return out;
    }
    // un autre Pokémon (autre PID) sans écran entre les deux : le combat d'avant est fini
    let prev = null;
    if (this.cur && fight.enemy.pid != null && this.cur.pid != null && fight.enemy.pid !== this.cur.pid) prev = this.see(null, now);
    if (!this.cur) {
      const e = fight.enemy;
      // le même combat qui revient (une lecture qui a clignoté) : même Pokémon – même PID quand souldew le donne
      const lf = this.lastEnd?.foe;
      const back = this.lastEnd && now - this.lastEnd.at < FLICKER_MS && lf && lf.species === e.species && lf.level === e.level
        && (lf.pid == null || e.pid == null || lf.pid === e.pid);
      this.cur = { wild: 0, trainer: 0, foes: new Map(), counted: !!(back && this.lastEnd.counted), pid: e.pid ?? null };
    }
    const c = this.cur;
    c.last = now;
    c[fight.kind === 'wild' ? 'wild' : 'trainer']++;
    const k = `${fight.enemy.species}/${fight.enemy.level ?? ''}/${fight.enemy.shiny ? 1 : 0}/${fight.enemy.pid ?? ''}`;
    c.foes.set(k, { n: (c.foes.get(k)?.n || 0) + 1, enemy: fight.enemy });
    if (c.counted || c.wild < READS || !wildBattle(c)) return prev;
    c.counted = true;
    return this.count(this.foe(), now) || prev;
  }

  /** Le Pokémon du combat : celui que le plus de lectures ont montré. */
  foe() {
    if (!this.cur?.foes?.size) return null;
    return [...this.cur.foes.values()].reduce((a, x) => (x.n > a.n ? x : a)).enemy;
  }

  count(e, now = Date.now()) {
    const d = this.d;
    if (e.pid != null) {
      this.pids = this.pids || [];
      if (this.pids.includes(e.pid)) return null; // (ce Pokémon-là est déjà compté)
      this.pids = [...this.pids, e.pid].slice(-40);
    }
    const sp = e.species;
    // le temps passé depuis la rencontre d'avant va à la chasse (une longue pause ne compte pas)
    const gap = d.lastAt ? now - d.lastAt : 0;
    d.lastAt = now;
    d.total++;
    this.session++;
    d.esp[sp] = (d.esp[sp] || 0) + 1;
    d.dep[sp] = (d.dep[sp] || 0) + 1;
    d.rec = [...d.rec, sp].slice(-30);
    d.hist = [...(d.hist || []), { sp, lvl: e.level ?? null, sh: e.shiny ? 1 : 0, at: now }].slice(-50);
    this.guess();
    const ch = d.chasse || sp;
    if (gap > 0 && gap < IDLE_MS) d.temps[ch] = (d.temps[ch] || 0) + gap;
    let out = { species: sp, shiny: !!e.shiny, level: e.level ?? null, n: d.dep[sp], phase: false };
    if (e.shiny) {
      const phase = !!d.chasse && d.chasse !== sp;
      const n = phase ? d.dep[d.chasse] || 0 : d.dep[sp];
      d.shinies.push({ sp, n, lvl: e.level ?? null, chasse: d.chasse || 0, date: new Date(now).toISOString() });
      if (!phase) d.temps[sp] = 0;
      d.dep[sp] = 0;
      out = { ...out, n, phase, chasse: d.chasse || 0 };
    }
    this.save();
    this.changed();
    return out;
  }

  guess() {
    const d = this.d;
    if (d.verrou) return;
    const c = {};
    let best = 0, bn = 0;
    for (const s of d.rec) {
      c[s] = (c[s] || 0) + 1;
      if (c[s] > bn || (c[s] === bn && s === d.rec[d.rec.length - 1])) { bn = c[s]; best = s; }
    }
    if (bn >= GUESS) d.chasse = best;
  }

  choose(sp) {
    if (sp) { this.d.chasse = sp; this.d.verrou = true; } else { this.d.verrou = false; this.d.chasse = 0; this.guess(); }
    this.save(); this.changed();
  }

  toggle(k) { this.d[k] = !this.d[k]; this.save(); this.changed(); }

  setLanguage(l) { this.d.lang = l === 'en' ? 'en' : 'fr'; setLang(this.d.lang); this.save(); this.changed(); }

  /** L'équipe lue par souldew : ses Pokémon shiny sont « dans ma partie » (gardés même après les avoir rangés). */
  noteParty(team) {
    let add = false;
    const pos = { ...(this.d.possede || {}) };
    for (const x of team || []) {
      if (!x?.shiny || x.isEgg || !x.species || pos[x.species]) continue;
      pos[x.species] = new Date().toISOString();
      add = true;
    }
    if (add) { this.d.possede = pos; this.save(); this.changed(); }
  }

  /** Un nom à soi pour un Pokémon (vide : le nom du jeu). */
  rename(sp, txt) {
    this.d.noms = { ...(this.d.noms || {}) };
    if (txt && txt.trim()) this.d.noms[sp] = txt.trim(); else delete this.d.noms[sp];
    this.save(); this.changed();
  }

  removeShiny(i) { this.d.shinies.splice(i, 1); this.save(); this.changed(); }

  setRate(n) { this.d.taux = n; this.save(); this.changed(); }

  /** +1 / −1 à la main sur la chasse en cours, jamais sous 0 : `what` = 'chaine' (la chaîne seule) ou 'renc' (les
   * rencontres de ce Pokémon et le total, avec l'historique). */
  adjust(delta, what = 'chaine') {
    const d = this.d, sp = d.chasse;
    if (!sp) return;
    if (what === 'chaine') {
      if (delta < 0 && !(d.dep[sp] > 0)) return;
      d.dep[sp] = Math.max(0, (d.dep[sp] || 0) + delta);
    } else {
      if (delta < 0 && !(d.esp[sp] > 0)) return;
      d.esp[sp] = Math.max(0, (d.esp[sp] || 0) + delta);
      d.total = Math.max(0, d.total + delta);
      if (delta > 0) d.hist = [...(d.hist || []), { sp, lvl: null, sh: 0, at: Date.now(), main: 1 }].slice(-50);
      else {
        const h = [...(d.hist || [])];
        for (let i = h.length - 1; i >= 0; i--) if (h[i].sp === sp && !h[i].sh) { h.splice(i, 1); break; }
        d.hist = h;
      }
    }
    this.save(); this.changed();
  }

  /** Une sauvegarde des chiffres (fichier .json) – à garder, ou pour passer sur un autre PC. */
  exportFile() {
    const blob = new Blob([JSON.stringify(this.d, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `compteur-shiny-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  importFile(onDone) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      try {
        const j = JSON.parse(await inp.files[0].text());
        if (typeof j !== 'object' || !j || typeof j.total !== 'number' || !Array.isArray(j.shinies)) throw new Error('format');
        this.d = { ...vide(), ...j };
        this.save(); this.changed(); onDone?.(true);
      } catch { onDone?.(false); }
    };
    inp.click();
  }

  /** Chance (0–1) d'avoir déjà eu au moins un shiny en `n` rencontres. */
  odds(n) { return 1 - (1 - 1 / (this.d.taux || 512)) ** n; }

  shinyOf(sp) { return this.d.shinies.filter((x) => x.sp === sp).length; }
  phasesOf(sp) { return this.d.shinies.filter((x) => x.chasse === sp && x.sp !== sp).length; }

  /** Un shiny compté : l'alerte (son, bannière), tout de suite ou après 8 s en « No spoil ». */
  reveal(hit, show) {
    const go = () => {
      this.hit = { ...hit, at: Date.now() };
      if (!this.d.muet) chime();
      // une notification Windows aussi (utile quand souldew est derrière une autre fenêtre)
      try {
        if (!this.d.nonotif && globalThis.Notification) {
          const nm = speciesName(hit.species, LANG);
          const body = hit.phase ? tr(`PHASE : ${nm} shiny (chasse : ${speciesName(hit.chasse, LANG)})`, `PHASE: shiny ${nm} (hunting ${speciesName(hit.chasse, LANG)})`) : tr(`${nm} shiny après ${hit.n} rencontre(s) !`, `Shiny ${nm} after ${hit.n} encounter(s)!`);
          const send = () => new Notification('✦ SHINY ! ✦', { body, silent: true });
          if (Notification.permission === 'granted') send();
          else if (Notification.permission !== 'denied') Notification.requestPermission().then((p) => { if (p === 'granted') send(); });
        }
      } catch { /* pas de notifications ici */ }
      show?.(this.hit);
      this.changed();
    };
    if (this.d.nospoil) setTimeout(go, NOSPOIL_MS); else go();
  }
}

// ---- les Pokémon de la zone (les tables de rencontres de la ROM : shared/live/romloc.mjs gen5Encounters) ---------------

const METHODS_FR = ['Herbe', 'Herbe sombre', 'Herbe bruissante', 'Surf', 'Surf (remous)', 'Pêche', 'Pêche (remous)'];
const METHODS_EN = ['Grass', 'Dark grass', 'Rustling grass', 'Surf', 'Surf (ripples)', 'Fishing', 'Fishing (ripples)'];

/**
 * Où est le joueur et qui vit là : `here` = { id (lieu), map (zone) } (shared/live/location.mjs readB2W2), `rom` =
 * romDataNow() (web/views/location.mjs). → { place, groups: [{ label, mons: [{ id, form, lo, hi, p }] }] } ou null.
 * Les méthodes aux mêmes Pokémon (herbe et herbe bruissante souvent) n'en font qu'une.
 */
export function zoneMons(here, rom) {
  const d = rom?.data;
  if (!d?.enc5 || !d.zoneHeaders || !Number.isInteger(here?.map)) return null;
  const at = (here.map * 48 + 0x14) * 2;
  if (at + 2 > d.zoneHeaders.length) return null;
  const set = parseInt(d.zoneHeaders.substr(at, 2), 16);
  const place = here.name || d.names?.[here.id] || '';
  if (set === 255 || !d.enc5[set]) return { place, groups: [] };
  const sp = rom.species;
  const app = (n) => (sp?.map ? sp.map[n] || (sp.unknown?.[n] ? FAKEMON + n : 0) : n);
  const by = new Map();
  for (const [m, n, form, lo, hi, p] of d.enc5[set]) {
    const id = app(n);
    if (!id) continue;
    if (!by.has(m)) by.set(m, []);
    by.get(m).push({ id, form, lo, hi, p });
  }
  const groups = [];
  for (const m of [...by.keys()].sort((a, b) => a - b)) {
    const mons = by.get(m).sort((a, b) => b.p - a.p);
    const sig = mons.map((x) => `${x.id}/${x.form}/${x.p}`).join(',');
    const same = groups.find((g) => g.sig === sig);
    const METHODS = LANG === 'en' ? METHODS_EN : METHODS_FR;
    if (same) same.label += ` · ${METHODS[m].toLowerCase()}`;
    else groups.push({ label: METHODS[m] || '?', sig, mons });
  }
  return { place, groups };
}

// ---- affichage : la même fenêtre que sur le site -----------------------------------------------------------------

const CSS = `
.scx{background:linear-gradient(#181e48,#0a0c1c);border:2px solid #34469a;border-radius:16px;padding:14px;color:#e9ecff;transition:border-color .2s,box-shadow .2s;position:relative;margin-top:8px;font-family:Nunito,"Segoe UI",system-ui,sans-serif;line-height:1.4}
.scx *{box-sizing:border-box;min-width:0}
.scx.flash{border-color:#ffd447;box-shadow:0 0 26px #ffd44788}
.scx .wtitle{display:flex;justify-content:space-between;align-items:center;color:#8c93c4;font-size:13px;margin:-4px 0 8px}
.scx .lg{display:inline-flex;margin-left:8px;border:1px solid #34408a;border-radius:999px;overflow:hidden;vertical-align:middle}
.scx .lg button{font:inherit;font-size:11px;font-weight:900;background:transparent;color:#8c93c4;border:0;padding:2px 8px;cursor:pointer}
.scx .lg button.on{background:#3be3ff;color:#00222c}
.scx .lg.big{margin:0 0 6px;align-self:flex-start}.scx .lg.big button{font-size:13px;padding:5px 12px}
.scx .head{display:flex;gap:14px;align-items:center}
.scx .ava{width:96px;height:96px;flex:none;border-radius:50%;background:#3be3ff30;border:2px solid #3be3ffcc;display:grid;place-items:center;overflow:visible}
.scx.flash .ava{background:#ffd44770;border-color:#ffd447}
.scx .ava .sprite img{image-rendering:pixelated}
.scx .hn{font-size:24px;font-weight:900;color:#ffd447;text-transform:uppercase;overflow-wrap:anywhere;line-height:1.08}
.scx .hs{color:#8c93c4;font-size:13px}.scx .ht{font-size:13px}
.scx .st{font-size:12px;color:#47e38a;display:flex;align-items:center;gap:6px}.scx .st::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
.scx .ban{margin:12px 0 0;background:linear-gradient(#ffde6e,#ffaa28);color:#281800;border-radius:12px;padding:10px;text-align:center;font-weight:900;cursor:pointer}
.scx .cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
.scx .cd{background:#1c2250;border:1px solid #30397a;border-radius:14px;padding:10px 4px 8px;text-align:center}
.scx .cd i{display:block;height:4px;border-radius:2px;margin:0 14px 8px}
.scx .cd small{display:block;font-size:10px;font-weight:900;color:#8c93c4}
.scx .cd b{display:block;font-size:28px;font-weight:900;line-height:1.2}
.scx .cd.c{cursor:pointer}.scx .cd.c:hover{border-color:#ffd447}
.scx .odds{text-align:center;color:#ffd447;font-weight:900;font-size:14px;margin:12px 0 2px}
.scx .stats{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;color:#8c93c4;font-size:12px}
.scx .stats .ph{color:#ff4fd8}
.scx .btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.scx .btns button{background:#1e2450;color:#e9ecff;border:1px solid #34408a;border-radius:20px;padding:8px 14px;font:inherit;font-weight:800;font-size:13px;min-height:40px;cursor:pointer}
.scx .btns button:hover,.scx .btns button.on{border-color:#3be3ff;color:#ffd447}
.scx.mini .ava{width:64px;height:64px}
.scx .mininb{font-size:34px;font-weight:900;color:#ff4fd8;line-height:1}
.scx .pick{margin-top:10px;max-height:380px;overflow:auto;background:#10143a;border:1px solid #34408a;border-radius:12px}
.scx .pick button{display:flex;gap:10px;align-items:center;width:100%;background:none;border:0;color:#e9ecff;padding:6px 10px;text-align:left;min-height:44px;font:inherit;cursor:pointer}
.scx .pick button:hover{background:#232a60}
.scx .panel{margin-top:10px;background:linear-gradient(#181e48,#0c0f24);border:1px solid #34407e;border-radius:14px;padding:12px;max-height:420px;overflow:auto}
.scx .panel h3{font-size:20px;font-weight:900;margin:0}
.scx .panel .sub{color:#ffd447;font-weight:800;font-size:13px;margin:2px 0 10px}
.scx .dex{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px}
.scx .dx{position:relative;background:#1c2250;border:1px solid #30397a;border-radius:12px;text-align:center;padding:4px 2px 6px;font-size:12px;cursor:pointer}
.scx .dx.s{border-color:#ffd447;background:#2c2854}.scx .dx.s .nm{color:#ffd447}
.scx .dx .star{position:absolute;right:6px;top:2px;color:#ffd447;font-size:18px}
.scx .dx .nm,.scx .gc .nm{font-weight:900;overflow-wrap:anywhere}.scx .dx .rc{color:#8c93c4}
.scx .gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}
.scx .gc{position:relative;background:linear-gradient(#2a2a60,#18193e);border:1.5px solid #ffd447aa;border-radius:14px;text-align:center;padding:6px 4px 8px}
.scx .gc .n{font-size:24px;font-weight:900;color:#ffd447;line-height:1.1}.scx .gc small{display:block;color:#8c93c4;font-size:11px}
.scx .gc .p{color:#ff4fd8}
.scx .gc .x{position:absolute;right:4px;top:2px;background:none;border:0;color:#8c93c4;cursor:pointer;font-size:14px}
.scx .gc .x:hover{color:#ff6b6b}
.scx .empty{color:#8c93c4;font-size:14px}
.scx .zt{padding:8px 10px 2px;color:#ffd447;font-weight:900;font-size:13px}
.scx .zg{padding:6px 10px 0;color:#8c93c4;font-size:11px;font-weight:900;text-transform:uppercase}
.scx .pick .zm{display:flex;justify-content:space-between}
.scx .pick .zm .pc{margin-left:auto;color:#3be3ff;font-weight:900;font-size:12px}
.scx .pick .zm .lv{color:#8c93c4;font-size:12px}
.scx .pick hr{border:0;border-top:1px solid #34408a;margin:6px 0}
.scx .pk{margin-top:10px;background:#10143a;border:1px solid #34408a;border-radius:12px;padding:8px}
.scx .pkt{color:#ffd447;font-weight:900;font-size:13px;margin:2px 2px 8px}
.scx .pkf{display:flex;gap:8px}
.scx .pkf input,.scx .pkf select{font:inherit;font-size:13px;background:#1e2450;color:#e9ecff;border:1px solid #34408a;border-radius:6px;padding:6px 8px;min-height:34px}
.scx .pkf input{flex:1}.scx .pkf select{flex:none;max-width:45%}
.scx .pkl{margin-top:8px;max-height:340px;overflow:auto;background:#141a4a;border:1px solid #34408a;border-radius:6px}
.scx .pkr{display:flex;gap:10px;align-items:baseline;width:100%;background:none;border:0;color:#e9ecff;padding:5px 8px;text-align:left;font:inherit;font-size:13px;cursor:pointer}
.scx .pkr:hover{background:#232a60}.scx .pkr.sel{background:#0a64c8}
.scx .pkr .n{color:#c8cde8;font-variant-numeric:tabular-nums;flex:none}.scx .pkr .cur{color:#ffd447;font-weight:800}
.scx .pkr .rc{color:#c8cde8}.scx .pkr .stp{color:#ffd447}.scx .pkr .pc{margin-left:auto;color:#3be3ff;font-weight:900}
.scx .pkr.sel .cur,.scx .pkr.sel .rc,.scx .pkr.sel .n{color:#fff}
.scx .pkb{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.scx .pkb button{flex:1 1 auto;font:inherit;font-size:12px;font-weight:700;background:#fff;color:#141a40;border:1px solid #9aa0c8;border-radius:4px;padding:7px 10px;cursor:pointer;white-space:normal}
.scx .shl{display:flex;flex-direction:column;gap:6px}
.scx .shr{display:flex;align-items:center;gap:10px;background:linear-gradient(#2a2a60,#18193e);border:1.5px solid #ffd447aa;border-radius:12px;padding:4px 10px;cursor:pointer}
.scx .shr:hover{border-color:#ffd447}
.scx .shr .n{color:#c8cde8;font-variant-numeric:tabular-nums}.scx .shr b{color:#ffd447}.scx .shr .stx{color:#ffd447;font-weight:900}
.scx .shi{flex:1}.scx .shd{color:#8c93c4;font-size:12px}
.scx .shr .tag{flex:none;background:#47e38a22;color:#47e38a;border:1px solid #47e38a88;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800}
.scx .dxt button{min-height:34px;padding:5px 12px}
.scx .pkb button:hover{border-color:#0a64c8}
.scx .pm{display:flex;justify-content:center;gap:6px;margin-top:4px}
.scx .pm button{font:inherit;font-size:13px;font-weight:900;min-width:40px;min-height:30px;border-radius:999px;border:1px solid #ff4fd888;background:#2a1f4a;color:#ff4fd8;cursor:pointer}
.scx .pm button:hover{background:#ff4fd8;color:#1a0f2a}
.scx .pm.c button{border-color:#3be3ff88;background:#14304a;color:#3be3ff}.scx .pm.c button:hover{background:#3be3ff;color:#00222c}.scx .pm.c button:disabled{background:#14304a;color:#3be3ff}.scx .pm button:disabled{opacity:.35;cursor:default;background:#2a1f4a;color:#ff4fd8}
.scx .bar{position:relative;height:20px;margin:6px 0 6px;background:#10143a;border:1px solid #34408a;border-radius:10px;overflow:hidden}
.scx .bar .bf{position:absolute;left:0;top:0;bottom:0;opacity:.55;transition:width .4s}
.scx .bar span{position:relative;display:block;text-align:center;font-size:11px;font-weight:800;line-height:18px;color:#e9ecff}
.scx .lk{color:#c8cde8;font-size:12px;margin:-4px 0 10px}.scx .lk b{color:#ffd447}
.scx .hl{display:flex;flex-direction:column;gap:2px}
.scx .hr{display:flex;align-items:center;gap:8px;font-size:13px;padding:2px 6px;border-radius:8px}
.scx .hr:nth-child(odd){background:#1c2250}.scx .hr.s{background:#4a3a14;color:#ffe9a8}
.scx .hr .n{color:#8c93c4;font-variant-numeric:tabular-nums}.scx .hr .stx{color:#ffd447;font-weight:900}
.scx .hr .lv{margin-left:auto;color:#8c93c4}.scx .hr .tm{color:#8c93c4;font-variant-numeric:tabular-nums;width:62px;text-align:right}
.scx .setl{display:flex;flex-direction:column;gap:10px;font-size:13px}
.scx .setl label{display:flex;flex-direction:column;gap:4px;font-weight:800}
.scx .setl label.ck{flex-direction:row;align-items:center;gap:8px;font-weight:700}
.scx .setl select{font:inherit;background:#1e2450;color:#e9ecff;border:1px solid #34408a;border-radius:6px;padding:6px 8px}.scx .pkb button:disabled{opacity:.5;cursor:default}`;

const PW_CSS = `
.scx .pw{margin-top:10px}
.scx .pw .pbar{display:flex;align-items:center;gap:6px;background:#1e2450;border:1px solid #34407e;border-radius:12px 12px 0 0;padding:5px 6px 5px 12px}
.scx .pw.fold .pbar{border-radius:12px}
.scx .pw .pbar b{flex:1;font-size:13px;font-weight:900;color:#ffd447}
.scx .pw .pbar button{font:inherit;font-size:12px;font-weight:800;background:#2a3270;color:#e9ecff;border:1px solid #3a4590;border-radius:8px;padding:4px 10px;cursor:pointer}
.scx .pw .pbar button:hover{border-color:#3be3ff}
.scx .pw .pbar button.x{padding:4px 9px}
.scx .pw .pbar button.x:hover{background:#ff4f6d;border-color:#ff4f6d}
.scx .pw.fold .pin{display:none}
.scx .pw .pin>.panel,.scx .pw .pin>.pk{margin-top:0;border-top-left-radius:0;border-top-right-radius:0}`;

function useCss() {
  useEffect(() => {
    if (document.getElementById('scx-css')) return;
    const s = document.createElement('style');
    s.id = 'scx-css';
    s.textContent = CSS + GUIDE_CSS + CC_CSS + PW_CSS + WHERE_CSS;
    document.head.appendChild(s);
  }, []);
}

const fmtDate = (iso) => {
  try { const d = new Date(iso); return `${d.toLocaleDateString(LOC())} ${d.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' })}`; } catch { return ''; }
};

const TITRES = () => ({ pick: tr('Choisir', 'Choose'), dex: 'Pokédex', gal: tr('Mes shinies', 'My shinies'), hist: tr('Historique', 'History'), guide: 'Guide', where: tr('Où trouver', 'Where to find'), teams: tr('Équipes', 'Teams'), set: tr('Réglages', 'Settings') });

/** La fenêtre du compteur, dans la carte « lieu » de souldew. */
export function ShinyCounterCard({ counter, gen = 5, here = null, rom = null, team = null, badges = null }) {
  useCss();
  const [, tick] = useState(0);
  const [mini, setMini] = useState(false);
  const [open, setOpen] = useState(''); // '' | 'pick' | 'dex' | 'gal'
  const [, clock] = useState(0);
  useEffect(() => {
    if (!counter) return undefined;
    const f = () => tick((v) => v + 1);
    counter.listeners.add(f);
    const id = setInterval(() => { if (counter.hit) clock((v) => v + 1); }, 1000); // (l'alerte s'efface toute seule)
    return () => { counter.listeners.delete(f); clearInterval(id); };
  }, [counter]);
  useEffect(() => { counter?.noteParty(team); }, [team]);
  if (!counter) return null;
  const d = counter.d;
  setLang(d.lang);
  const sp = d.chasse;
  const name = (s) => d.noms?.[s] || speciesName(s, LANG) || `#${s}`;
  const hit = counter.hit && Date.now() - counter.hit.at < 9000 ? counter.hit : null;
  const flash = counter.hit && Date.now() - counter.hit.at < 2400;
  const [fold, setFold] = useState(false); // l'onglet ouvert est « baissé » (replié sur sa barre)
  const tog = (k) => { setFold(false); setOpen(open === k ? '' : k); };

  const t = sp ? (d.temps[sp] || 0) / 1000 : 0, h = t / 3600, chain = sp ? d.dep[sp] || 0 : 0;
  const vit = h > 0.01 ? chain / h : 0;
  const est = vit > 0 ? `≈ ${Math.max(1, Math.round((d.taux || 512) / vit))} h` : '—';
  const ph = sp ? counter.phasesOf(sp) : 0;
  const zone = zoneMons(here, rom);
  const L = d.shinies.map((s, i) => ({ ...s, i })).reverse();
  const moy = L.length ? Math.round(L.reduce((a, s) => a + s.n, 0) / L.length) : 0;

  const banTxt = hit && (hit.phase ? tr(`✦ PHASE ! ${name(hit.species)} shiny (chasse : ${name(hit.chasse)}) ✦`, `✦ PHASE! Shiny ${name(hit.species)} (hunting ${name(hit.chasse)}) ✦`)
    : tr(`✦ SHINY ! ${name(hit.species)} après ${hit.n} rencontre(s) ✦`, `✦ SHINY! ${name(hit.species)} after ${hit.n} encounter(s) ✦`));

  return html`<div class=${`scx${flash ? ' flash' : ''}${mini ? ' mini' : ''}`} aria-live="polite">
    <div class="wtitle"><span>${tr('Compteur Shiny', 'Shiny Counter')} <span class="lg"><button class=${LANG === 'fr' ? 'on' : ''} title="Français" onClick=${() => counter.setLanguage('fr')}>FR</button><button class=${LANG === 'en' ? 'on' : ''} title="English" onClick=${() => counter.setLanguage('en')}>EN</button></span></span><span>${tr('par', 'by')} tullipine-bit</span></div>
    <div class="head">
      <div class="ava" style=${sp ? '' : 'opacity:.25'}>${sp ? html`<${Sprite} id=${sp} shiny=${counter.shinyOf(sp) > 0} size=${mini ? 78 : 110} gen=${gen} />` : null}</div>
      <div>
        <div class="hn">${sp ? name(sp) : tr('Aucune chasse', 'No hunt yet')}</div>
        ${mini ? html`<div class="mininb">${chain}</div>` : html`
          <div class="hs">${sp ? (d.verrou ? tr('Chasse en cours', 'Current hunt') : tr('Chasse détectée automatiquement', 'Hunt detected automatically')) : tr('Le compteur devine votre chasse après 3 rencontres identiques', 'The counter guesses your hunt after 3 identical encounters')}</div>
          <div class="ht">${tr(`Total : ${d.total} rencontres · ${d.shinies.length} shiny`, `Total: ${d.total} encounters · ${d.shinies.length} shiny`)}</div>
          <div class="st">${tr('Surveillance active — Souldew', 'Watching your game — Souldew')}</div>`}
      </div>
    </div>
    ${!mini && html`
      ${hit && html`<div class="ban" onClick=${() => { counter.hit = null; tick((v) => v + 1); }}>${banTxt}</div>`}
      <div class="cards">
        <div class="cd"><i style="background:#3be3ff"></i><small>${tr('RENCONTRES', 'ENCOUNTERS')}</small><b style="color:#3be3ff">${sp ? d.esp[sp] || 0 : 0}</b>
          ${sp && html`<div class="pm c"><button title=${tr('Enlever une rencontre', 'Remove an encounter')} disabled=${!(d.esp[sp] > 0)} onClick=${() => counter.adjust(-1, 'renc')}>−1</button><button title=${tr('Ajouter une rencontre', 'Add an encounter')} onClick=${() => counter.adjust(1, 'renc')}>+1</button></div>`}</div>
        <div class="cd"><i style="background:#ff4fd8"></i><small>${tr('CHAÎNE', 'CHAIN')}</small><b style="color:#ff4fd8">${chain}</b>
          ${sp && html`<div class="pm"><button title=${tr('Baisser la chaîne', 'Lower the chain')} disabled=${!chain} onClick=${() => counter.adjust(-1, 'chaine')}>−1</button><button title=${tr('Monter la chaîne', 'Raise the chain')} onClick=${() => counter.adjust(1, 'chaine')}>+1</button></div>`}</div>
        <div class="cd c" title=${tr('Ouvrir Mes shinies', 'Open My shinies')} onClick=${() => tog('gal')}><i style="background:#ffd447"></i><small>${tr('SHINY TROUVÉS', 'SHINIES FOUND')}</small><b style="color:#ffd447">${sp ? counter.shinyOf(sp) : 0}</b></div>
      </div>
      <div class="odds">${tr(`Chance shiny : 1 sur ${d.taux || 512}`, `Shiny odds: 1 in ${d.taux || 512}`)}</div>
      ${sp && html`<div class="bar" title=${tr('Chance d\'avoir déjà eu au moins un shiny avec cette chaîne', 'Chance of having already found at least one shiny with this chain')}>
        <div class="bf" style=${`width:${Math.min(100, counter.odds(chain) * 100).toFixed(1)}%;background:${chain > 2 * (d.taux || 512) ? '#ff4fd8' : chain > (d.taux || 512) ? '#ffaa28' : '#3be3ff'}`}></div>
        <span>${tr(`${(counter.odds(chain) * 100).toFixed(1).replace('.', ',')} % de chances de l'avoir déjà eu${chain > (d.taux || 512) ? ` · ${(chain / (d.taux || 512)).toFixed(1).replace('.', ',')}× le taux, courage !` : ''}`, `${(counter.odds(chain) * 100).toFixed(1)}% chance you should have found it${chain > (d.taux || 512) ? ` · ${(chain / (d.taux || 512)).toFixed(1)}× the odds, hang in there!` : ''}`)}</span></div>`}
      <div class="stats"><span>${tr(`Temps ${Math.floor(t / 3600)}h${String(Math.floor(t / 60) % 60).padStart(2, '0')} · ${Math.round(vit)} renc./h · shiny estimé ${est} · session ${counter.session}`, `Time ${Math.floor(t / 3600)}h${String(Math.floor(t / 60) % 60).padStart(2, '0')} · ${Math.round(vit)} enc./h · shiny expected ${est} · session ${counter.session}`)}</span>
        <span class="ph">${ph ? tr(`Phases : ${ph}`, `Phases: ${ph}`) : ''}</span></div>`}
    <div class="btns">
      ${!mini && html`
        <button class=${open === 'pick' ? 'on' : ''} onClick=${() => tog('pick')}>${tr('Choisir', 'Choose')}</button>
        <button class=${open === 'dex' ? 'on' : ''} onClick=${() => tog('dex')}>Pokédex</button>
        <button class=${open === 'gal' ? 'on' : ''} onClick=${() => tog('gal')}>${tr('Mes shinies', 'My shinies')}</button>
        <button class=${open === 'hist' ? 'on' : ''} onClick=${() => tog('hist')}>${tr('Historique', 'History')}</button>
        <button class=${open === 'guide' ? 'on' : ''} onClick=${() => tog('guide')}>Guide</button>
        <button class=${open === 'where' ? 'on' : ''} title=${tr('Où vit chaque Pokémon dans ton jeu, route par route', 'Where each Pokémon lives in your game, route by route')} onClick=${() => tog('where')}>${tr('Où trouver', 'Where')}</button>
        <button class=${open === 'teams' ? 'on' : ''} title=${tr('Équipes stratégiques de Coup Critique', 'Strategy teams from Coup Critique')} onClick=${() => tog('teams')}>${tr('Équipes', 'Teams')}</button>
        <button class=${d.muet ? 'on' : ''} onClick=${() => counter.toggle('muet')}>${d.muet ? tr('Son coupé', 'Muted') : tr('Son', 'Sound')}</button>
        <button class=${d.nospoil ? 'on' : ''} title=${tr('L\'alerte shiny arrive 8 s après le début du combat', 'The shiny alert comes 8 s after the battle starts')} onClick=${() => counter.toggle('nospoil')}>${d.nospoil ? tr('No spoil : oui', 'No spoil: on') : 'No spoil'}</button>`}
      ${!mini && html`<button class=${open === 'set' ? 'on' : ''} title=${tr('Réglages', 'Settings')} onClick=${() => tog('set')}>⚙</button>`}
      <button onClick=${() => { setMini(!mini); setOpen(''); }}>${mini ? tr('Agrandir', 'Expand') : 'Mini'}</button>
    </div>
    ${!mini && open && html`<div class=${`pw${fold ? ' fold' : ''}`}>
      <div class="pbar"><b>${TITRES()[open] || ''}</b>
        <button title=${fold ? tr('Rouvrir l\'onglet', 'Open the tab again') : tr('Baisser l\'onglet (il garde sa place)', 'Fold the tab (it keeps its place)')} onClick=${() => setFold(!fold)}>${fold ? tr('▾ Ouvrir', '▾ Open') : tr('▴ Baisser', '▴ Fold')}</button>
        <button class="x" title=${tr('Fermer l\'onglet', 'Close the tab')} onClick=${() => setOpen('')}>✕</button></div>
      <div class="pin">
    ${!mini && open === 'pick' && html`<${PickList} counter=${counter} gen=${gen} zone=${zone} name=${name} onDone=${() => setOpen('')} />`}
    ${!mini && open === 'dex' && html`<${DexPanel} counter=${counter} gen=${gen} name=${name} onDone=${() => setOpen('')} />`}
    ${!mini && open === 'guide' && html`<${GuidePanel} counter=${counter} badges=${badges} place=${here?.name || ''} team=${team} rom=${rom} zone=${here?.map ?? null} />`}
    ${!mini && open === 'where' && html`<${WherePanel} counter=${counter} rom=${rom} here=${here} gen=${gen} name=${name} />`}
    ${!mini && open === 'teams' && html`<${TeamsPanel} hunt=${sp ? name(sp) : ''} team=${(team || []).filter((x) => x?.species && !x.isEgg).map((x) => name(x.species))} />`}
    ${!mini && open === 'hist' && html`<div class="panel">
      <h3>${tr('Historique', 'History')}</h3>
      <div class="sub">${tr('Les dernières rencontres comptées (les combats de dresseurs ne comptent pas)', 'The last encounters counted (trainer battles never count)')}</div>
      ${(d.hist || []).length ? html`<div class="hl">${[...d.hist].reverse().map((h, i) => html`<div key=${i} class=${`hr${h.sh ? ' s' : ''}`}>
          <${Sprite} id=${h.sp} shiny=${!!h.sh} size=${32} gen=${gen} /><span class="n">${num4(h.sp)}</span><b>${name(h.sp)}</b>${h.sh ? html`<span class="stx">★ SHINY</span>` : ''}
          <span class="lv">${h.main ? tr('ajouté à la main', 'added by hand') : h.lvl ? tr(`niv. ${h.lvl}`, `Lv. ${h.lvl}`) : ''}</span><span class="tm">${new Date(h.at).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span></div>`)}</div>`
        : html`<div class="empty">${tr('Aucune rencontre depuis l\'ajout de l\'historique.', 'No encounter yet.')}</div>`}
    </div>`}
    ${!mini && open === 'set' && html`<div class="panel">
      <h3>${tr('Réglages', 'Settings')}</h3>
      <div class="sub">${tr('Tout reste automatique : ces réglages changent seulement l\'affichage et les alertes.', 'Everything stays automatic: these settings only change the display and the alerts.')}</div>
      <div class="setl">
        <label>Langue · Language
          <span class="lg big"><button class=${LANG === 'fr' ? 'on' : ''} onClick=${() => counter.setLanguage('fr')}>Français</button><button class=${LANG === 'en' ? 'on' : ''} onClick=${() => counter.setLanguage('en')}>English</button></span></label>
        <label>${tr('Chance shiny de ton jeu', 'Shiny odds of your game')}
          <select value=${String(d.taux || 512)} onChange=${(e) => counter.setRate(Number(e.currentTarget.value))}>
            ${[[171, tr('1 sur 171 (Boundless + Charme Chroma)', '1 in 171 (Boundless + Shiny Charm)')], [512, tr('1 sur 512 (Boundless sans charme)', '1 in 512 (Boundless without charm)')], [1365, tr('1 sur 1365 (Gen 6+ + Charme Chroma)', '1 in 1365 (Gen 6+ + Shiny Charm)')], [4096, tr('1 sur 4096 (Gen 6+)', '1 in 4096 (Gen 6+)')], [8192, tr('1 sur 8192 (Gen 2–5)', '1 in 8192 (Gen 2–5)')]].map(([v, l]) => html`<option value=${String(v)}>${l}</option>`)}
          </select></label>
        <label class="ck"><input type="checkbox" checked=${!d.nonotif} onChange=${() => counter.toggle('nonotif')} /> ${tr('Notification Windows quand un shiny sort', 'Windows notification when a shiny appears')}</label>
        <div class="btns" style="margin-top:4px">
          <button onClick=${() => counter.exportFile()}>💾 ${tr('Sauvegarder mes chiffres', 'Back up my numbers')}</button>
          <button onClick=${() => counter.importFile((ok) => alert(ok ? tr('Chiffres restaurés.', 'Numbers restored.') : tr('Ce fichier n\'est pas une sauvegarde du compteur.', 'This file is not a counter backup.')))}>📂 ${tr('Restaurer', 'Restore')}</button>
        </div>
        <div class="empty" style="font-size:12px">${tr('La sauvegarde est un petit fichier .json : garde-le avant une mise à jour de Souldew ou pour changer de PC.', 'The backup is a small .json file: keep it before a Souldew update or to move to another PC.')}</div>
      </div>
    </div>`}
    ${!mini && open === 'gal' && html`<div class="panel">
      <h3>${tr('Mes shinies', 'My shinies')}</h3>
      <div class="sub">${L.length ? tr(`${L.length} trouvé${L.length > 1 ? 's' : ''} · moyenne ${moy} rencontres`, `${L.length} found · average ${moy} encounters`) : tr('Aucun pour l\'instant — bonne chasse !', 'None yet — good luck!')}</div>
      ${L.length > 1 && html`<div class="lk">🍀 ${tr('plus rapide', 'fastest')} : <b>${Math.min(...L.map((s) => s.n))}</b> · 🐢 ${tr('plus long', 'longest')} : <b>${Math.max(...L.map((s) => s.n))}</b> · ${moy < (d.taux || 512) ? tr('plus chanceux que la moyenne !', 'luckier than average!') : tr('moins chanceux que la moyenne', 'less lucky than average')}</div>`}
      <div class="gal">${L.map((s) => html`<div key=${s.i} class="gc">
        <button class="x" title=${tr('Supprimer (faux shiny)', 'Delete (false shiny)')} onClick=${() => { if (confirm(tr(`Supprimer ${name(s.sp)} de Mes shinies ?`, `Delete ${name(s.sp)} from My shinies?`))) counter.removeShiny(s.i); }}>✕</button>
        <${Sprite} id=${s.sp} shiny=${true} size=${88} gen=${gen} />
        <div class="nm">${name(s.sp)}</div><div class="n">${s.n}</div>
        ${s.chasse && s.chasse !== s.sp ? html`<small class="p">${tr(`PHASE · chasse ${name(s.chasse)}`, `PHASE · hunting ${name(s.chasse)}`)}</small>` : html`<small>${tr('RENCONTRES', 'ENCOUNTERS')}</small>`}
        <small>${fmtDate(s.date)}${s.lvl ? tr(` · niv. ${s.lvl}`, ` · Lv. ${s.lvl}`) : ''}</small></div>`)}</div>
    </div>`}
      </div></div>`}
  </div>`;
}

const DEX_MAX = 1025;
const GENS = [[1, 151], [152, 251], [252, 386], [387, 493], [494, 649], [650, 721], [722, 809], [810, 905], [906, 1025]];
const ALL = Array.from({ length: DEX_MAX }, (_, i) => i + 1);
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const num4 = (id) => (id > FAKEMON ? '#—' : `#${String(id).padStart(4, '0')}`);

/** « Choisir mon Pokémon à chasser » : tous les Pokémon, une recherche, un filtre ; on clique, on chasse. */
function PickList({ counter, gen, zone, name, onDone }) {
  const d = counter.d;
  const sp = d.chasse;
  const [q, setQ] = useState('');
  const [f, setF] = useState(zone?.groups?.length ? 'zone' : 'all');
  const [sel, setSel] = useState(sp || 0);
  const pct = new Map();
  for (const g of zone?.groups || []) for (const x of g.mons) pct.set(x.id, Math.max(pct.get(x.id) || 0, x.p));
  const met = Object.keys(d.esp).map(Number);
  let ids = f === 'zone' ? [...pct.keys()].sort((a, b) => pct.get(b) - pct.get(a))
    : f === 'met' ? met.sort((a, b) => a - b)
    : f.startsWith('g') ? ALL.slice(GENS[+f.slice(1)][0] - 1, GENS[+f.slice(1)][1])
    : [...ALL, ...met.filter((x) => x > DEX_MAX)];
  const nq = norm(q).trim();
  if (nq) ids = ids.filter((id) => norm(name(id)).includes(nq) || String(id) === nq.replace(/^#?0*/, '') || norm(speciesName(id, 'fr')).includes(nq) || norm(speciesName(id, 'en')).includes(nq));
  const shown = ids.slice(0, 400);
  const hunt = (id) => { counter.choose(id); onDone(); };
  return html`<div class="pk">
    <div class="pkt">${tr('Cliquez sur le Pokémon que vous chassez :', 'Click the Pokémon you are hunting:')}</div>
    <div class="pkf">
      <input type="search" placeholder=${tr('Rechercher (nom ou n°)…', 'Search (name or no.)…')} value=${q} onInput=${(e) => setQ(e.currentTarget.value)} />
      <select value=${f} onChange=${(e) => setF(e.currentTarget.value)}>
        <option value="all">${tr('Toutes', 'All')}</option>
        ${zone && html`<option value="zone">${tr('Cette zone', 'This area')}${zone.place ? ` (${zone.place})` : ''}</option>`}
        <option value="met">${tr('Déjà rencontrés', 'Already met')}</option>
        ${GENS.map((_, i) => html`<option value=${`g${i}`}>${tr('Génération', 'Generation')} ${i + 1}</option>`)}
      </select>
    </div>
    <div class="pkl">
      ${shown.length ? shown.map((id) => html`<button key=${id} class=${`pkr${id === sel ? ' sel' : ''}`} onClick=${() => setSel(id)} onDblClick=${() => hunt(id)}>
          <span class="n">${num4(id)}</span><span class="nm">${name(id)}</span>
          ${id === sp && html`<span class="cur">➞ ${tr('chasse en cours', 'current hunt')}</span>`}
          ${d.esp[id] ? html`<span class="rc">· ${d.esp[id]} ${tr('renc.', 'enc.')}</span>` : ''}
          ${counter.shinyOf(id) ? html`<span class="stp">★</span>` : ''}
          ${pct.has(id) && html`<span class="pc">${pct.get(id)} %</span>`}</button>`)
        : html`<div class="empty" style="padding:10px">${f === 'zone' ? tr('Pas de Pokémon sauvage dans cette zone.', 'No wild Pokémon in this area.') : tr('Aucun Pokémon trouvé.', 'No Pokémon found.')}</div>`}
      ${ids.length > shown.length && html`<div class="empty" style="padding:8px 10px">… ${tr(`${ids.length - shown.length} autres : tapez un nom pour les trouver.`, `${ids.length - shown.length} more: type a name to find them.`)}</div>`}
    </div>
    <div class="pkb">
      <button disabled=${!sel} onClick=${() => hunt(sel)}>${tr('Chasser ce Pokémon', 'Hunt this Pokémon')}</button>
      <button disabled=${!sel} onClick=${() => { const t = prompt(tr(`Nom pour ${speciesName(sel, LANG) || num4(sel)} (vide = nom du jeu) :`, `Name for ${speciesName(sel, LANG) || num4(sel)} (empty = game name):`), d.noms?.[sel] || ''); if (t !== null) counter.rename(sel, t); }}>${tr('Nommer…', 'Rename…')}</button>
      <button onClick=${() => hunt(0)}>${tr('Mode automatique', 'Automatic mode')}</button>
    </div>
  </div>`;
}

/** Le Pokédex : tous les Pokémon, une étoile pour ceux déjà eus en shiny ; un clic pour les chasser. Onglet « Mes shinies ★ » :
 * la liste de ceux que j'ai, avec leur numéro, combien, en combien de rencontres, quand, et s'ils sont dans ma partie. */
function DexPanel({ counter, gen, name, onDone }) {
  const d = counter.d;
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('all');
  const pos = d.possede || {};
  const has = (id) => counter.shinyOf(id) > 0 || !!pos[id];
  const met = Object.keys(d.esp).map(Number);
  const extra = [...new Set([...met, ...d.shinies.map((s) => s.sp), ...Object.keys(pos).map(Number)])].filter((x) => x > DEX_MAX);
  let ids = [...ALL, ...extra];
  const owned = ids.filter(has);
  if (tab === 'shiny') ids = owned;
  if (tab === 'met') ids = ids.filter((id) => d.esp[id]);
  const nq = norm(q).trim();
  if (nq) ids = ids.filter((id) => norm(name(id)).includes(nq) || String(id) === nq.replace(/^#?0*/, ''));
  const shown = ids.slice(0, tab === 'shiny' ? 2000 : 120);
  const tabBtn = (k, label) => html`<button class=${tab === k ? 'on' : ''} onClick=${() => setTab(k)}>${label}</button>`;
  const rowOf = (id) => {
    const list = d.shinies.filter((s) => s.sp === id);
    const last = list[list.length - 1];
    const moy = list.length ? Math.round(list.reduce((a, s) => a + s.n, 0) / list.length) : 0;
    return html`<div key=${id} class="shr" title=${tr('Chasser ce Pokémon', 'Hunt this Pokémon')} onClick=${() => { counter.choose(id); onDone(); }}>
      <${Sprite} id=${id} shiny=${true} size=${48} gen=${gen} />
      <div class="shi"><div><span class="n">${num4(id)}</span> <b>${name(id)}</b> <span class="stx">★${list.length > 1 ? ` ×${list.length}` : ''}</span></div>
        <div class="shd">${list.length ? tr(`${list.length > 1 ? `moyenne ${moy}` : `${last.n}`} rencontre${(list.length > 1 ? moy : last.n) > 1 ? 's' : ''} · ${fmtDate(last.date)}${last.lvl ? ` · niv. ${last.lvl}` : ''}`, `${list.length > 1 ? `average ${moy}` : `${last.n}`} encounter${(list.length > 1 ? moy : last.n) > 1 ? 's' : ''} · ${fmtDate(last.date)}${last.lvl ? ` · Lv. ${last.lvl}` : ''}`) : tr('trouvé avant le compteur', 'found before the counter')}</div></div>
      ${pos[id] && html`<span class="tag">${tr('dans ma partie', 'in my game')}</span>`}</div>`;
  };
  return html`<div class="panel">
    <h3>Pokédex</h3>
    <div class="sub">${tr(`★ ${owned.length} shiny obtenu${owned.length > 1 ? 's' : ''} sur ${DEX_MAX} · étoile = déjà eu en shiny`, `★ ${owned.length} of ${DEX_MAX} caught as shiny · star = already had it shiny`)}</div>
    <div class="btns dxt" style="margin:0 0 8px">${tabBtn('all', tr('Tous', 'All'))}${tabBtn('shiny', tr(`★ Mes shinies (${owned.length})`, `★ My shinies (${owned.length})`))}${tabBtn('met', tr('Rencontrés', 'Met'))}</div>
    <div class="pkf" style="padding:0 0 10px">
      <input type="search" placeholder=${tr('Rechercher (nom ou n°)…', 'Search (name or no.)…')} value=${q} onInput=${(e) => setQ(e.currentTarget.value)} />
    </div>
    ${tab === 'shiny'
      ? (shown.length ? html`<div class="shl">${shown.map(rowOf)}</div>` : html`<div class="empty">${tr(`Pas encore de shiny${nq ? ' pour cette recherche' : ''} — bonne chasse !`, `No shiny yet${nq ? ' for this search' : ''} — good luck!`)}</div>`)
      : html`<div class="dex">${shown.map((id) => {
        const s = has(id);
        return html`<div key=${id} class=${`dx${s ? ' s' : ''}`} title=${tr('Chasser ce Pokémon', 'Hunt this Pokémon')} onClick=${() => { counter.choose(id); onDone(); }}>
          ${s && html`<span class="star">★</span>`}<${Sprite} id=${id} shiny=${s} size=${64} gen=${gen} />
          <div class="nm">${name(id)}</div><div class="rc">${num4(id)}${d.esp[id] ? ` · ${d.esp[id]} ${tr('renc.', 'enc.')}` : ''}</div></div>`;
      })}</div>`}
    ${ids.length > shown.length && html`<div class="empty" style="padding-top:8px">… ${tr(`${ids.length - shown.length} autres : tapez un nom pour les trouver.`, `${ids.length - shown.length} more: type a name to find them.`)}</div>`}
  </div>`;
}

/** Petit carillon (sans fichier son). */
export function chime() {
  try {
    const ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    [1319, 1568, 2093, 2637].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + i * 0.11;
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + 0.55);
    });
    setTimeout(() => ac.close(), 1500);
  } catch { /* audio bloqué */ }
}

/** La bannière « SHINY ! » par-dessus le jeu, quelques secondes (en plus de celle de la fenêtre). */
export function ShinyToast({ hit, onDone }) {
  useEffect(() => { const id = setTimeout(() => onDone?.(), 9000); return () => clearTimeout(id); }, [hit?.at]);
  if (!hit) return null;
  const txt = hit.phase ? tr(`PHASE ! ${speciesName(hit.species, LANG)} shiny (chasse : ${speciesName(hit.chasse, LANG)})`, `PHASE! Shiny ${speciesName(hit.species, LANG)} (hunting ${speciesName(hit.chasse, LANG)})`)
    : tr(`SHINY ! ${speciesName(hit.species, LANG)} après ${hit.n} rencontre${hit.n > 1 ? 's' : ''}`, `SHINY! ${speciesName(hit.species, LANG)} after ${hit.n} encounter${hit.n > 1 ? 's' : ''}`);
  return html`<div role="alert" onClick=${() => onDone?.()} style=${`position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:99999;cursor:pointer;
      background:linear-gradient(#ffde6e,#ffaa28);color:#281800;font-weight:900;font-size:18px;padding:12px 22px;border-radius:14px;
      box-shadow:0 0 30px rgba(255,212,71,.8);display:flex;align-items:center;gap:10px;font-family:Nunito,"Segoe UI",system-ui,sans-serif`}>
    <${Sprite} id=${hit.species} shiny=${true} size=${48} gen=${hit.gen || 5} /> ✦ ${txt} ✦</div>`;
}
