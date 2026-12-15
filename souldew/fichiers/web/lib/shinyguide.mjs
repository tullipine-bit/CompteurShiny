// Guide de l'aventure – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0, comme souldew).
// Guide de l'aventure (ajout) : où aller pour continuer l'histoire, d'après les badges et le lieu que souldew lit en
// direct. L'ordre est celui de l'histoire de Pokémon Black 2 (Bulbapedia, « Walkthrough: Pokémon Black 2 and White 2 »,
// parties 1 à 15), que Boundless Black 2 garde ; les niveaux max sont ceux de Boundless (shared/hackprofiles.mjs, la
// documentation du hack). Les lieux sont écrits comme le jeu les affiche (en anglais) pour les reconnaître.
import { html, useEffect, useState } from '/vendor/htm-preact.mjs';

/**
 * Par nombre de badges : le niveau max, le prochain champion, et les étapes jusqu'à lui. Une étape : `at` = les lieux
 * où elle se passe (le premier est affiché), `txt` = quoi faire, en court, `opt` = facultative.
 */
export const STORY = [
  { cap: 15, boss: 'Cheren', type: 'Normal', where: 'Aspertia City', steps: [
    { at: ['Aspertia City'], txt: 'Au belvédère, choisis ton starter avec Bianca, puis bats Hugh.' },
    { at: ['Route 19'], txt: 'Apprends à capturer avec Bianca. Alder t\'emmène ensuite plus loin.' },
    { at: ['Floccesy Town'], txt: 'Alder te dit que Hugh est parti sur la Route 20.' },
    { at: ['Floccesy Ranch', 'Route 20'], txt: 'Bats Hugh et retrouve le Herdier caché par la Team Plasma.' },
    { at: ['Floccesy Town'], txt: 'Bats les deux élèves chez Alder : l\'arène rouvre.' },
    { at: ['Aspertia City'], txt: 'Entre dans l\'arène par l\'École des Dresseurs et bats Cheren.' },
  ] },
  { cap: 21, boss: 'Roxie', type: 'Poison', where: 'Virbank City', steps: [
    { at: ['Floccesy Town'], txt: 'Bianca améliore ton Pokédex.' },
    { at: ['Route 20'], txt: 'Cheren te donne des Baies Pêcha. Continue vers Virbank City.' },
    { at: ['Virbank Complex'], txt: 'Bats les ouvriers pour la CT Éclate-Roc.', opt: true },
    { at: ['Virbank City'], txt: 'Dans l\'arène, coupe la musique (Nicky, Billy Jo) puis bats Roxie.' },
  ] },
  { cap: 28, boss: 'Burgh', type: 'Insecte', where: 'Castelia City', steps: [
    { at: ['Virbank City'], txt: 'Un dénicheur de talents t\'invite aux Pokéstar Studios, au nord.' },
    { at: ['Pokéstar Studios'], txt: 'Tourne le film avec Brycen, puis retourne au quai de Virbank.' },
    { at: ['Virbank City'], txt: 'Au quai, bats la Team Plasma avec Roxie et Hugh (CS01 Coupe).' },
    { at: ['Route 20'], txt: 'Bats le sbire Plasma dans la clairière au sud, puis retourne au quai.' },
    { at: ['Virbank City'], txt: 'Prends le bateau de Hugh pour Castelia City.' },
    { at: ['Castelia City'], txt: 'L\'arène est fermée : suis Iris jusqu\'à Thumb Pier et descends aux égouts.' },
    { at: ['Castelia Sewers'], txt: 'Suis Hugh et chasse la Team Plasma.' },
    { at: ['Castelia City'], txt: 'Bats Burgh dans l\'arène de Gym Street.' },
  ] },
  { cap: 34, boss: 'Elesa', type: 'Électrik', where: 'Nimbasa City', steps: [
    { at: ['Route 4'], txt: 'Bianca te donne le Cherch\'Objet. Bats Colress pour passer.' },
    { at: ['Desert Resort', 'Relic Castle'], txt: 'Désert et Château Enfoui.', opt: true },
    { at: ['Join Avenue'], txt: 'Traverse vers Nimbasa City.' },
    { at: ['Nimbasa City'], txt: 'Duo contre Ingo et Emmet, aide Hugh contre la Team Plasma, puis bats Elesa.' },
  ] },
  { cap: 38, boss: 'Clay', type: 'Sol', where: 'Driftveil City', steps: [
    { at: ['Route 5'], txt: 'Bianca te donne la CS02 Vol. Bats le motard Charles pour passer.' },
    { at: ['Driftveil Drawbridge'], txt: 'Traverse le pont.' },
    { at: ['Driftveil City'], txt: 'Suis l\'ancien Plasma (Rood, Zorua), puis bats Clay.' },
  ] },
  { cap: 45, boss: 'Skyla', type: 'Vol', where: 'Mistralton City', steps: [
    { at: ['Driftveil City', 'Pokémon World Tournament', 'PWT'], txt: 'Gagne le Pokémon World Tournament (sud de la ville), puis va au quai sud.' },
    { at: ['Plasma Frigate'], txt: 'Monte à bord avec Hugh et Cheren et bats les sbires.' },
    { at: ['Route 6'], txt: 'Cheren te donne la CS03 Surf.' },
    { at: ['Mistralton Cave', 'Relic Passage'], txt: 'Grotte Chênesquelette et Passage Antique.', opt: true },
    { at: ['Chargestone Cave'], txt: 'Traverse la grotte.' },
    { at: ['Mistralton City', 'Route 7', 'Celestial Tower'], txt: 'Passe par la Route 7 et la Tour Céleste, puis bats Skyla.' },
  ] },
  { cap: 53, boss: 'Drayden', type: 'Dragon', where: 'Opelucid City', steps: [
    { at: ['Lentimas Town'], txt: 'Juniper t\'envoie voir Drayden. Va vers l\'est.' },
    { at: ['Reversal Mountain', 'Strange House'], txt: 'Traverse la montagne avec Bianca.' },
    { at: ['Undella Town', 'Undella Bay'], txt: 'Continue vers la Route 13.' },
    { at: ['Lacunosa Town', 'Route 13'], txt: 'Écoute la légende, puis bats Zinzolin avec Hugh.' },
    { at: ['Route 12', 'Village Bridge', 'Route 11'], txt: 'Routes 12 et 11 jusqu\'à Opelucid City.' },
    { at: ['Opelucid City'], txt: 'Iris t\'envoie t\'entraîner sur la Route 9.' },
    { at: ['Route 9', 'Shopping Mall Nine'], txt: 'Entraîne-toi, puis reviens à Opelucid City.' },
    { at: ['Opelucid City'], txt: 'Bats Drayden.' },
  ] },
  { cap: 58, boss: 'Marlon', type: 'Eau', where: 'Humilau City', steps: [
    { at: ['Opelucid City'], txt: 'La Team Plasma attaque la ville.' },
    { at: ['Marine Tube', 'Route 9'], txt: 'Prends le tunnel sous-marin jusqu\'à Humilau City.' },
    { at: ['Humilau City'], txt: 'Retrouve Hugh, puis bats Marlon.' },
  ] },
  { cap: 74, boss: 'Iris', type: 'Champion', where: 'Pokémon League', steps: [
    { at: ['Route 22', 'Humilau City'], txt: 'Va voir Terrakion, puis reviens à Humilau.' },
    { at: ['Seaside Cave', 'Route 21'], txt: 'Utilise Force et la machine de Colress pour passer.' },
    { at: ['Plasma Frigate'], txt: 'Avec Hugh, bats Zinzolin au poste de commande.' },
    { at: ['Giant Chasm'], txt: 'Affronte la Team Plasma jusqu\'au bout.' },
    { at: ['Route 23'], txt: 'Bats Benjamin et résous le puzzle de rochers.' },
    { at: ['Victory Road'], txt: 'Monte jusqu\'à la Ligue (8 badges nécessaires).' },
    { at: ['Pokémon League'], txt: 'Bats le Conseil 4, puis Iris.' },
  ] },
  // Johto (Boundless Black 2, après la Ligue) : l'ordre des arènes de HeartGold/SoulSilver – les champions de la
  // documentation du hack, dans cet ordre (Falkner, Bugsy, Whitney, Morty, Chuck, Jasmine, Pryce, Clair) ; les lieux
  // tels que la ROM les nomme (zones de Johto, romloc.mjs gen5ZoneLocations). Le hack ne dit pas son ordre exact :
  // le guide avance par les lieux, pas par les badges (ceux de Johto ne sont pas lus).
  { johto: true, cap: null, boss: 'Johto', type: 'Johto', where: 'Johto', steps: [
    { at: ['New Bark Town', 'Route 29', 'Cherrygrove City', 'Route 30', 'Route 31', 'Dark Cave', 'Violet City', 'Sprout Tower', 'Ruins of Alph'],
      boss: 'Falkner', type: 'Vol', where: 'Violet City', txt: 'Va jusqu\'à Violet City et bats Falkner (Vol).' },
    { at: ['Route 32', 'Union Cave', 'Route 33', 'Azalea Town', 'Slowpoke Well'],
      boss: 'Bugsy', type: 'Insecte', where: 'Azalea Town', txt: 'Route 32 et Union Cave jusqu\'à Azalea Town : chasse la Team Rocket du Slowpoke Well, puis bats Bugsy.' },
    { at: ['Ilex Forest', 'Ilex Forest Gate', 'Route 34', 'Goldenrod City'],
      boss: 'Whitney', type: 'Normal', where: 'Goldenrod City', txt: 'Traverse Ilex Forest et la Route 34 jusqu\'à Goldenrod City, puis bats Whitney.' },
    { at: ['Route 35', 'National Park', 'Route 36', 'Route 37', 'Ecruteak City', 'Burned Tower', 'Bell Tower'],
      boss: 'Morty', type: 'Spectre', where: 'Ecruteak City', txt: 'Routes 35 à 37 jusqu\'à Ecruteak City (Burned Tower), puis bats Morty.' },
    { at: ['Route 38', 'Route 39', 'Olivine Lighthouse', 'Route 40', 'Route 41', 'Whirl Islands', 'Cianwood City'],
      boss: 'Chuck', type: 'Combat', where: 'Cianwood City', txt: 'Va à Olivine City (Jasmine est au phare), traverse la mer jusqu\'à Cianwood City et bats Chuck.' },
    { at: ['Olivine City', 'Olivine Lighthouse'], after: 'Cianwood City',
      boss: 'Jasmine', type: 'Acier', where: 'Olivine City', txt: 'Rapporte le remède de Cianwood au phare, puis bats Jasmine à Olivine City.' },
    { at: ['Route 42', 'Mt. Mortar', 'Mahogany Town', 'Lake of Rage', 'Route 43'],
      boss: 'Pryce', type: 'Glace', where: 'Mahogany Town', txt: 'Route 42 jusqu\'à Mahogany Town et au Lake of Rage, puis bats Pryce.' },
    { at: ['Route 44', 'Ice Path', 'Blackthorn City', 'Dragon\'s Den'],
      boss: 'Clair', type: 'Dragon', where: 'Blackthorn City', txt: 'Route 44 et Ice Path jusqu\'à Blackthorn City, puis bats Clair.' },
    { at: ['Route 45', 'Route 46', 'Route 27', 'Route 26', 'Tohjo Falls', 'Indigo Plateau', 'Route 28'],
      boss: 'Ligue de Johto', type: 'Champion', where: 'Indigo Plateau', txt: 'Routes 26 et 27 puis Victory Road jusqu\'à l\'Indigo Plateau : bats la Ligue de Johto.' },
  ] },
];
const JOHTO = STORY.length - 1;
const UNOVA_LAST = STORY.length - 2;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const atPlace = (step, place) => { const p = norm(place); return !!p && step.at.some((a) => { const n = norm(a); return p === n || p.startsWith(`${n} `); }); };

/**
 * Où en est le joueur : `g` = { seg, step } gardé (le compteur le sauve), `badges` lus, `place` = le nom du lieu.
 * → le nouveau `g` : un changement de badges repart de la première étape ; un lieu d'une étape plus loin y avance (jamais
 * en arrière – revenir dans une ville déjà vue ne recule pas le guide).
 */
export function advance(g, badges, place, johto = false) {
  if (!Number.isInteger(badges) || badges < 0) return g;
  // à Johto (le lieu est de Johto), et ensuite tant que le guide y était : l'aventure de Johto
  const seg = johto || (g?.seg === JOHTO && badges >= 8) ? JOHTO : Math.min(badges, UNOVA_LAST);
  const out = g && g.seg === seg ? { ...g, seen: [...(g.seen || [])] } : { seg, step: 0, seen: [] };
  out.b = badges;
  if (place && !out.seen.includes(place)) out.seen = [...out.seen, place].slice(-80);
  const steps = STORY[seg].steps;
  for (let i = out.step; i < steps.length; i++) {
    if (atPlace(steps[i], place) && (!steps[i].after || out.seen.includes(steps[i].after))) { out.step = i; break; }
  }
  return out;
}

/** Le panneau « Guide ». */
export function GuidePanel({ counter, badges, place, team, rom = null, zone = null }) {
  const [all, setAll] = useState(false);
  // un lieu de Johto : son index de nom passe 255 (romloc.mjs gen5ZoneLocations)
  const johto = Number.isInteger(zone) && (rom?.data?.mapLoc?.[zone] ?? 0) >= 256;
  useEffect(() => {
    const g = advance(counter.d.guide, badges, place, johto);
    if (JSON.stringify(g) !== JSON.stringify(counter.d.guide)) { counter.d.guide = g; counter.save(); counter.changed(); }
  }, [badges, place, johto]);
  // l'histoire de Black 2 / White 2 seulement (Boundless Black 2 compris) : un autre jeu n'a pas ces étapes
  const family = rom?.data?.family;
  if (family && family !== 'b2w2') {
    return html`<div class="panel gd"><h3>Guide</h3><div class="empty">Le guide suit l'histoire de Pokémon Black 2 / White 2 (et Boundless Black 2). Il n'est pas disponible pour ce jeu.</div></div>`;
  }
  if (!Number.isInteger(badges)) {
    return html`<div class="panel gd"><h3>Guide</h3><div class="empty">Lance ta partie : le guide suit tes badges et le lieu où tu es.</div></div>`;
  }
  const g0 = counter.d.guide;
  const want = johto || (g0?.seg === JOHTO && badges >= 8) ? JOHTO : Math.min(badges, UNOVA_LAST);
  const g = g0 && g0.seg === want ? g0 : advance(null, badges, place, johto);
  const S = STORY[g.seg];
  const jo = !!S.johto;
  const cur = S.steps[g.step];
  const champ = (jo ? cur.type : S.type) === 'Champion';
  const top = Math.max(0, ...(team || []).filter((m) => m && !m.isEgg).map((m) => m.level || 0));
  // le niveau max lu dans la ROM de chacun (Boundless : les siens ; Black 2 normal : l'as du champion), sinon celui de Boundless
  const romCap = jo ? null : g.seg >= 8 ? rom?.caps?.final?.cap : rom?.caps?.caps?.[g.seg];
  const cap = jo ? null : Number.isInteger(romCap) && romCap > 0 ? romCap : S.cap;
  const over = cap != null && top > cap;
  const nb = jo ? Math.min(g.step, 8) : badges;   // les pastilles : badges d'Unys, ou arènes de Johto passées
  const next = S.steps[g.step];
  const n = S.steps.length;
  return html`<div class="panel gd">
    <div class="ghead">
      <h3>Guide${jo ? html` <span class="gj">Johto</span>` : ''}</h3>
      <div class="gbad" title=${jo ? `${nb} arène(s) de Johto passée(s) sur 8` : `${Math.min(badges, 8)} badge(s) sur 8`}>
        ${Array.from({ length: 8 }, (_, i) => html`<span key=${i} class=${i < nb ? 'on' : ''}></span>`)}
      </div>
    </div>

    <div class="gobj">
      <div>
        <small>${jo ? (champ ? 'OBJECTIF FINAL DE JOHTO' : `BADGE DE JOHTO ${g.step + 1}`) : champ ? 'OBJECTIF FINAL' : `BADGE ${badges + 1}`}</small>
        <b>${jo ? (champ ? 'Ligue de Johto' : `${cur.boss} · ${cur.type}`) : champ ? 'Ligue Pokémon · Iris' : `${S.boss} · ${S.type}`}</b>
        <span class="gw">${jo ? cur.where : champ ? 'Victory Road' : S.where}</span>
      </div>
      ${cap != null ? html`<div class=${`gcap${over ? ' over' : ''}`} title=${over ? 'Au-dessus du niveau max, ton Pokémon ne gagne plus d\'expérience' : 'Niveau max avant ce combat'}>
        <small>NIV. MAX</small><b>${cap}</b>${top ? html`<span>${over ? '⚠ ' : ''}toi : ${top}</span>` : ''}
      </div>` : top ? html`<div class="gcap"><small>TON ÉQUIPE</small><b>${top}</b><span>niv. max</span></div>` : ''}
    </div>

    <div class="gnext">
      <div class="gtop"><small>À FAIRE MAINTENANT</small><span class="gn">${g.step + 1} / ${n}</span></div>
      <span class="gplace">📍 ${jo ? next.where : next.at[0]}</span>
      <div class="gtxt">${next.txt}</div>
      <div class="gprog"><i style=${`width:${(g.step / n) * 100}%`}></i></div>
    </div>

    <button class="gall" onClick=${() => setAll(!all)}>${all ? 'Masquer les étapes' : (jo ? `Voir les ${n} étapes de Johto` : `Voir les ${n} étapes jusqu'au badge`)} ${all ? '▴' : '▾'}</button>
    ${all && html`<ol class="gl">${S.steps.map((s, i) => html`<li key=${i} class=${i < g.step ? 'ok' : i === g.step ? 'cur' : ''}>
        <span class="dot">${i < g.step ? '✓' : i + 1}</span>
        <div><b>${jo ? `${s.where} · ${s.boss}` : s.at[0]}${s.opt ? html` <em>facultatif</em>` : ''}</b><span>${s.txt}</span></div></li>`)}</ol>`}

    ${jo ? html`<div class="gfoot">Johto : ordre des arènes de HeartGold/SoulSilver, Boundless peut le changer. Le guide avance avec les lieux où tu vas. Après les 8 badges, d'après des joueurs : ticket de bateau à Violet City, puis bateau d'Olivine City vers Kanto.</div>`
      : badges >= 8 && html`<div class="gfoot">Après la Ligue, Boundless ouvre Johto : le guide passe à Johto dès que tu y arrives.</div>`}
    ${place && html`<div class="gfoot">Tu es à <b>${place}</b> · le guide avance tout seul</div>`}
  </div>`;
}

export const GUIDE_CSS = `
.scx .gd{display:flex;flex-direction:column;gap:10px}
.scx .gd small{display:block;font-size:10px;font-weight:900;color:#8c93c4;letter-spacing:.06em}
.scx .gd .ghead{display:flex;align-items:center;justify-content:space-between}
.scx .gd .gbad{display:flex;gap:4px}
.scx .gd .gbad span{width:12px;height:12px;border-radius:50%;border:1.5px solid #4a5390;background:transparent}
.scx .gd .gbad span.on{background:#ffd447;border-color:#ffd447;box-shadow:0 0 6px #ffd44788}
.scx .gd .gobj{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#1c2250;border:1px solid #30397a;border-radius:12px;padding:10px 12px}
.scx .gd .gobj b{display:block;color:#ffd447;font-size:18px;font-weight:900;line-height:1.2}
.scx .gd .gobj .gw{color:#c8cde8;font-size:12px}
.scx .gd .gcap{flex:none;text-align:center;background:#10143a;border:1px solid #47e38a66;border-radius:10px;padding:4px 10px;min-width:64px}
.scx .gd .gcap b{color:#47e38a;font-size:20px}.scx .gd .gcap span{display:block;font-size:11px;color:#8c93c4}
.scx .gd .gcap.over{border-color:#ff6b6b}.scx .gd .gcap.over b,.scx .gd .gcap.over span{color:#ff6b6b}
.scx .gd .gnext{background:linear-gradient(#173a58,#122a44);border:1px solid #3be3ff66;border-radius:12px;padding:10px 12px}
.scx .gd .gtop{display:flex;justify-content:space-between;align-items:center}
.scx .gd .gn{font-size:11px;font-weight:900;color:#3be3ff}
.scx .gd .gplace{display:inline-block;margin:6px 0 4px;font-size:12px;font-weight:800;color:#3be3ff;background:#3be3ff1a;border-radius:999px;padding:2px 10px}
.scx .gd .gtxt{font-size:15px;font-weight:800;line-height:1.35}
.scx .gd .gprog{height:4px;border-radius:2px;background:#ffffff1a;margin-top:10px;overflow:hidden}
.scx .gd .gprog i{display:block;height:100%;background:#3be3ff;border-radius:2px;transition:width .4s}
.scx .gd .gall{align-self:flex-start;font:inherit;font-size:12px;font-weight:800;color:#8c93c4;background:none;border:0;padding:0;cursor:pointer}
.scx .gd .gall:hover{color:#e9ecff}
.scx .gd .gl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.scx .gd .gl li{display:flex;gap:10px;padding:6px 0;position:relative}
.scx .gd .gl li:not(:last-child)::after{content:"";position:absolute;left:10px;top:28px;bottom:-4px;width:2px;background:#30397a}
.scx .gd .gl .dot{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:900;background:#1c2250;border:1.5px solid #4a5390;color:#8c93c4;z-index:1}
.scx .gd .gl li div{display:flex;flex-direction:column;font-size:13px}
.scx .gd .gl li b{font-size:12px;color:#c8cde8}.scx .gd .gl li b em{font-weight:600;color:#8c93c4}
.scx .gd .gl li span{color:#c8cde8}
.scx .gd .gl li.ok{opacity:.45}.scx .gd .gl li.ok .dot{background:#47e38a;border-color:#47e38a;color:#0a1a10}
.scx .gd .gl li.cur .dot{background:#3be3ff;border-color:#3be3ff;color:#00222c}
.scx .gd .gl li.cur b{color:#3be3ff}.scx .gd .gl li.cur span{color:#fff;font-weight:700}
.scx .gd .gfoot{font-size:11px;color:#8c93c4}
.scx .gd .gj{font-size:12px;font-weight:900;color:#ff4fd8;background:#ff4fd81f;border-radius:999px;padding:2px 9px;vertical-align:middle}.scx .gd .gfoot b{color:#c8cde8}`;
