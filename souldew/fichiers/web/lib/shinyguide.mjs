// Guide de l'aventure – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0, comme souldew).
// Guide de l'aventure (ajout) : où aller pour continuer l'histoire, d'après les badges et le lieu que souldew lit en
// direct. L'ordre est celui de l'histoire de Pokémon Black 2 (Bulbapedia, « Walkthrough: Pokémon Black 2 and White 2 »,
// parties 1 à 15), que Boundless Black 2 garde ; les niveaux max sont ceux de Boundless (shared/hackprofiles.mjs, la
// documentation du hack). Les lieux sont écrits comme le jeu les affiche (en anglais) pour les reconnaître.
import { html, useEffect, useState } from '/vendor/htm-preact.mjs';
import { tr, LANG } from './shinycounter.mjs';

const TYPES_EN = {"Acier": "Steel", "Combat": "Fighting", "Dragon": "Dragon", "Eau": "Water", "Glace": "Ice", "Insecte": "Bug", "Normal": "Normal", "Poison": "Poison", "Sol": "Ground", "Spectre": "Ghost", "Vol": "Flying", "Électrik": "Electric", "Champion": "Champion", "Johto": "Johto", "Défi": "Challenge"};
const ty = (t) => (LANG === 'en' ? TYPES_EN[t] || t : t);
const txt = (s) => (LANG === 'en' && s.en ? s.en : s.txt);
const bossEn = (b) => (b === 'Ligue de Johto' ? tr(b, 'Johto League') : b);

/**
 * Par nombre de badges : le niveau max, le prochain champion, et les étapes jusqu'à lui. Une étape : `at` = les lieux
 * où elle se passe (le premier est affiché), `txt` = quoi faire, en court, `opt` = facultative.
 */
export const STORY = [
  { cap: 15, boss: 'Cheren', type: 'Normal', where: 'Aspertia City', steps: [
    { at: ['Aspertia City'], txt: 'Au belvédère, choisis ton starter avec Bianca, puis bats Hugh.', en: 'At the Lookout, pick your starter with Bianca, then beat Hugh.' },
    { at: ['Route 19'], txt: 'Apprends à capturer avec Bianca. Alder t\'emmène ensuite plus loin.', en: 'Learn to catch Pokémon with Bianca. Alder then takes you further.' },
    { at: ['Floccesy Town'], txt: 'Alder te dit que Hugh est parti sur la Route 20.', en: 'Alder tells you Hugh went to Route 20.' },
    { at: ['Floccesy Ranch', 'Route 20'], txt: 'Bats Hugh et retrouve le Herdier caché par la Team Plasma.', en: 'Beat Hugh and find the Herdier hidden by Team Plasma.' },
    { at: ['Floccesy Town'], txt: 'Bats les deux élèves chez Alder : l\'arène rouvre.', en: 'Beat the two students at Alder\'s house: the Gym reopens.' },
    { at: ['Aspertia City'], txt: 'Entre dans l\'arène par l\'École des Dresseurs et bats Cheren.', en: 'Enter the Gym through the Trainers\' School and beat Cheren.' },
  ] },
  { cap: 21, boss: 'Roxie', type: 'Poison', where: 'Virbank City', steps: [
    { at: ['Floccesy Town'], txt: 'Bianca améliore ton Pokédex.', en: 'Bianca upgrades your Pokédex.' },
    { at: ['Route 20'], txt: 'Cheren te donne des Baies Pêcha. Continue vers Virbank City.', en: 'Cheren gives you Pecha Berries. Head on to Virbank City.' },
    { at: ['Virbank Complex'], txt: 'Bats les ouvriers pour la CT Éclate-Roc.', en: 'Beat the workers for TM Rock Smash.', opt: true },
    { at: ['Virbank City'], txt: 'Dans l\'arène, coupe la musique (Nicky, Billy Jo) puis bats Roxie.', en: 'In the Gym, stop the music (Nicky, Billy Jo), then beat Roxie.' },
  ] },
  { cap: 28, boss: 'Burgh', type: 'Insecte', where: 'Castelia City', steps: [
    { at: ['Virbank City'], txt: 'Un dénicheur de talents t\'invite aux Pokéstar Studios, au nord.', en: 'A talent scout invites you to Pokéstar Studios, to the north.' },
    { at: ['Pokéstar Studios'], txt: 'Tourne le film avec Brycen, puis retourne au quai de Virbank.', en: 'Shoot the movie with Brycen, then go back to the Virbank pier.' },
    { at: ['Virbank City'], txt: 'Au quai, bats la Team Plasma avec Roxie et Hugh (CS01 Coupe).', en: 'At the pier, beat Team Plasma with Roxie and Hugh (HM01 Cut).' },
    { at: ['Route 20'], txt: 'Bats le sbire Plasma dans la clairière au sud, puis retourne au quai.', en: 'Beat the Plasma Grunt in the southern clearing, then go back to the pier.' },
    { at: ['Virbank City'], txt: 'Prends le bateau de Hugh pour Castelia City.', en: 'Take Hugh\'s boat to Castelia City.' },
    { at: ['Castelia City'], txt: 'L\'arène est fermée : suis Iris jusqu\'à Thumb Pier et descends aux égouts.', en: 'The Gym is closed: follow Iris to Thumb Pier and go down into the sewers.' },
    { at: ['Castelia Sewers'], txt: 'Suis Hugh et chasse la Team Plasma.', en: 'Follow Hugh and chase Team Plasma away.' },
    { at: ['Castelia City'], txt: 'Bats Burgh dans l\'arène de Gym Street.', en: 'Beat Burgh in the Gym on Gym Street.' },
  ] },
  { cap: 34, boss: 'Elesa', type: 'Électrik', where: 'Nimbasa City', steps: [
    { at: ['Route 4'], txt: 'Bianca te donne le Cherch\'Objet. Bats Colress pour passer.', en: 'Bianca gives you the Dowsing Machine. Beat Colress to get through.' },
    { at: ['Desert Resort', 'Relic Castle'], txt: 'Le Desert Resort et le Relic Castle, à côté de la Route 4, sont facultatifs.', en: 'The Desert Resort and Relic Castle, next to Route 4, are optional.', opt: true },
    { at: ['Join Avenue'], txt: 'Traverse vers Nimbasa City.', en: 'Go through to Nimbasa City.' },
    { at: ['Nimbasa City'], txt: 'Duo contre Ingo et Emmet, aide Hugh contre la Team Plasma, puis bats Elesa.', en: 'Double battle against Ingo and Emmet, help Hugh against Team Plasma, then beat Elesa.' },
  ] },
  { cap: 38, boss: 'Clay', type: 'Sol', where: 'Driftveil City', steps: [
    { at: ['Route 5'], txt: 'Bianca te donne la CS02 Vol. Bats le motard Charles pour passer.', en: 'Bianca gives you HM02 Fly. Beat Biker Charles to get through.' },
    { at: ['Driftveil Drawbridge'], txt: 'Traverse le pont.', en: 'Cross the bridge.' },
    { at: ['Driftveil City'], txt: 'Suis l\'ancien Plasma (Rood, Zorua), puis bats Clay.', en: 'Follow the former Plasma member (Rood, Zorua), then beat Clay.' },
  ] },
  { cap: 45, boss: 'Skyla', type: 'Vol', where: 'Mistralton City', steps: [
    { at: ['Driftveil City', 'Pokémon World Tournament', 'PWT'], txt: 'Gagne le Pokémon World Tournament (sud de la ville), puis va au quai sud.', en: 'Win the Pokémon World Tournament (south of the city), then go to the south pier.' },
    { at: ['Plasma Frigate'], txt: 'Monte à bord avec Hugh et Cheren et bats les sbires.', en: 'Board with Hugh and Cheren and beat the grunts.' },
    { at: ['Route 6'], txt: 'Cheren te donne la CS03 Surf. Sur le pont, Cobalion passe et Rood te parle de lui.', en: 'Cheren gives you HM03 Surf. On the bridge, Cobalion runs past and Rood tells you about it.' },
    { at: ['Mistralton Cave', 'Relic Passage'], txt: 'Mistralton Cave (en surfant vers l\'est) et le Relic Passage (près du PWT) sont facultatifs. Continue vers Chargestone Cave.', en: 'Mistralton Cave (surf east) and Relic Passage (near the PWT) are optional. Head on to Chargestone Cave.', opt: true },
    { at: ['Chargestone Cave'], txt: 'Traverse la grotte.', en: 'Go through the cave.' },
    { at: ['Mistralton City', 'Route 7', 'Celestial Tower'], txt: 'Passe par la Route 7 et la Tour Céleste, puis bats Skyla.', en: 'Go through Route 7 and Celestial Tower, then beat Skyla.' },
  ] },
  { cap: 53, boss: 'Drayden', type: 'Dragon', where: 'Opelucid City', steps: [
    { at: ['Lentimas Town'], txt: 'Juniper t\'envoie voir Drayden. Va vers l\'est.', en: 'Juniper sends you to see Drayden. Head east.' },
    { at: ['Reversal Mountain', 'Strange House'], txt: 'Traverse la montagne avec Bianca.', en: 'Cross the mountain with Bianca.' },
    { at: ['Undella Town', 'Undella Bay'], txt: 'Continue vers la Route 13.', en: 'Head on to Route 13.' },
    { at: ['Lacunosa Town', 'Route 13'], txt: 'Écoute la légende, puis bats Zinzolin avec Hugh.', en: 'Listen to the legend, then beat Zinzolin with Hugh.' },
    { at: ['Route 12', 'Village Bridge', 'Route 11'], txt: 'Routes 12 et 11 jusqu\'à Opelucid City.', en: 'Routes 12 and 11 to Opelucid City.' },
    { at: ['Opelucid City'], txt: 'Iris t\'envoie t\'entraîner sur la Route 9.', en: 'Iris sends you to train on Route 9.' },
    { at: ['Route 9', 'Shopping Mall Nine'], txt: 'Entraîne-toi, puis reviens à Opelucid City.', en: 'Train, then come back to Opelucid City.' },
    { at: ['Opelucid City'], txt: 'Bats Drayden.', en: 'Beat Drayden.' },
  ] },
  { cap: 58, boss: 'Marlon', type: 'Eau', where: 'Humilau City', steps: [
    { at: ['Opelucid City'], txt: 'La Team Plasma gèle la ville : bats 3 sbires, puis Zinzolin à l\'arène. Un membre de la Triade Obscure vole les Pointeaux ADN : suis-le jusqu\'à la porte de la Route 11. Ensuite, retourne à Undella Town.', en: 'Team Plasma freezes the city: beat 3 grunts, then Zinzolin at the Gym. A Shadow Triad member steals the DNA Splicers: follow him to the Route 11 gate. Then go back to Undella Town.' },
    { at: ['Marine Tube', 'Route 9'], txt: 'Depuis Undella Town, prends le Marine Tube (tunnel sous la mer) jusqu\'à Humilau City.', en: 'Take the Marine Tube to Humilau City.' },
    { at: ['Humilau City'], txt: 'Hugh t\'attend à la sortie. Trouve Marlon sur la jetée au nord, puis bats-le à l\'arène.', en: 'Hugh waits at the exit. Find Marlon on the pier to the north, then beat him at the Gym.' },
  ] },
  { cap: 74, boss: 'Iris', type: 'Champion', where: 'Pokémon League', steps: [
    { at: ['Route 22', 'Humilau City'], txt: 'Hugh t\'envoie enquêter sur la Route 22, à l\'ouest de Humilau City (Terrakion est dans le coin, facultatif).', en: 'Hugh sends you to look around Route 22, west of Humilau City (Terrakion is nearby, optional).' },
    { at: ['Seaside Cave', 'Route 21'], txt: 'Utilise Force et la machine de Colress pour passer.', en: 'Use Strength and the Colress Machine to get through.' },
    { at: ['Plasma Frigate'], txt: 'Avec Hugh, bats Zinzolin au poste de commande.', en: 'With Hugh, beat Zinzolin in the command room.' },
    { at: ['Giant Chasm'], txt: 'Affronte la Team Plasma jusqu\'au bout.', en: 'Face Team Plasma to the very end.' },
    { at: ['Route 23'], txt: 'Bats Benjamin et résous le puzzle de rochers.', en: 'Beat Benjamin and solve the boulder puzzle.' },
    { at: ['Victory Road'], txt: 'Monte jusqu\'à la Ligue (8 badges nécessaires).', en: 'Climb up to the League (8 badges needed).' },
    { at: ['Pokémon League'], txt: 'Bats le Conseil 4, puis Iris.', en: 'Beat the Elite Four, then Iris.' },
  ] },
  // Johto de Boundless Black 2 (après la Ligue) : l'histoire DU HACK, pas celle de HeartGold/SoulSilver. Ordre, champions,
  // niveaux (mode Normal) et événements : documentation officielle du hack (magickappy.github.io/boundless-black-2/docs,
  // onglet Trainers, phase Johto, rangé dans l'ordre de l'histoire). On arrive en bateau à Olivine City.
  // Le guide avance par les lieux (romloc.mjs gen5ZoneLocations), les badges de Johto n'étant pas lus.
  { johto: true, cap: null, boss: 'Johto', type: 'Johto', where: 'Johto', steps: [
    { at: ['Olivine City', 'Olivine Lighthouse', 'Route 39'], boss: 'Jasmine', type: 'Acier', where: 'Olivine City', lv: 83,
      txt: 'Le bateau te dépose à Olivine City : bats Jasmine, la première arène de Johto.', en: 'The boat drops you in Olivine City: beat Jasmine, the first Johto Gym.' },
    { at: ['Route 40', 'Route 41', 'Whirl Islands', 'Cianwood City'], boss: 'Chuck', type: 'Combat', where: 'Cianwood City', lv: 82,
      txt: 'Traverse la mer (Routes 40 et 41) jusqu\'à Cianwood City, puis bats Chuck. Eusine t\'y attend aussi.', en: 'Cross the sea (Routes 40 and 41) to Cianwood City, then beat Chuck. Eusine is waiting there too.' },
    { at: ['Route 47', 'Cliff Cave', 'Cliff Edge Gate', 'Route 38', 'Ecruteak City', 'Burned Tower', 'Bell Tower', 'Bellchime Trail', 'Dance Theater'], boss: 'Morty', type: 'Spectre', where: 'Ecruteak City', lv: 84,
      txt: 'Route 47 puis Route 38 jusqu\'à Ecruteak City. La Team Rocket attaque la ville : combats en duo avec Silver puis avec Lyra. Ensuite, bats Morty. La Bell Tower (Hilbert et Hilda, niv. 103) est très dure : garde-la pour la fin.', en: 'Route 47 then Route 38 to Ecruteak City. Team Rocket attacks the city: team up with Silver, then with Lyra. Then beat Morty. The Bell Tower (Hilbert and Hilda, Lv 103) is very hard: keep it for the end.' },
    { at: ['Route 37', 'Route 36', 'Violet City', 'Sprout Tower'], boss: 'Falkner', type: 'Vol', where: 'Violet City', lv: 84,
      txt: 'Routes 37 et 36 jusqu\'à Violet City. Monte la Sprout Tower (Silver et le Sage Li), puis bats Falkner.', en: 'Routes 37 and 36 to Violet City. Climb the Sprout Tower (Silver and Elder Li), then beat Falkner.' },
    { at: ['Route 32', 'Ruins of Alph', 'Union Cave', 'Route 33', 'Azalea Town', 'Slowpoke Well', 'Route 31', 'Route 30', 'Route 29', 'Cherrygrove City', 'New Bark Town', 'Dark Cave'], boss: 'Bugsy', type: 'Insecte', where: 'Azalea Town', lv: 89,
      txt: 'Route 32 et Union Cave jusqu\'à Azalea Town. La Team Flare (l\'admin Mable) occupe le Slowpoke Well : chasse-la, puis bats Bugsy. Les Routes 29 à 31 sont facultatives.', en: 'Route 32 and Union Cave to Azalea Town. Team Flare (admin Mable) is in the Slowpoke Well: drive them out, then beat Bugsy. Routes 29 to 31 are optional.' },
    { at: ['Ilex Forest', 'Route 34', 'Route 35', 'National Park', 'Goldenrod City'], boss: 'Whitney', type: 'Normal', where: 'Goldenrod City', lv: 92,
      txt: 'Ilex Forest (Team Rocket, en duo avec Lyra) puis Route 34 jusqu\'à Goldenrod City. La Team Flare y est, avec Bryony et leur chef Lysandre : bats-les, puis bats Whitney.', en: 'Ilex Forest (Team Rocket, team up with Lyra), then Route 34 to Goldenrod City. Team Flare is there with Bryony and their boss Lysandre: beat them, then beat Whitney.' },
    { at: ['Route 42', 'Mt. Mortar', 'Route 43', 'Lake of Rage', 'Mahogany Town'], boss: 'Pryce', type: 'Glace', where: 'Mahogany Town', lv: 93,
      txt: 'Repasse par Ecruteak et prends la Route 42 (Mt. Mortar) jusqu\'à Mahogany Town et au Lake of Rage. Bats la Team Flare de Mahogany (Xerosic et Aliana, en duo avec Calem), puis Pryce.', en: 'Go back through Ecruteak and take Route 42 (Mt. Mortar) to Mahogany Town and the Lake of Rage. Beat Team Flare in Mahogany (Xerosic and Aliana, team up with Calem), then Pryce.' },
    { at: ['Route 44', 'Ice Path', 'Blackthorn City', 'Dragon\'s Den'], boss: 'Clair', type: 'Dragon', where: 'Blackthorn City', lv: 93,
      txt: 'Route 44 et Ice Path jusqu\'à Blackthorn City : bats Clair. Dans le Dragon\'s Den, Proton de la Team Rocket t\'attend.', en: 'Route 44 and Ice Path to Blackthorn City: beat Clair. In the Dragon\'s Den, Team Rocket\'s Proton is waiting.' },
    { at: ['Route 45', 'Route 46', 'Route 27', 'Route 26', 'Tohjo Falls', 'Victory Road', 'Indigo Plateau'], boss: 'Ligue de Johto', type: 'Champion', where: 'Indigo Plateau', lv: 99,
      txt: 'Routes 45 et 46, puis Routes 27 et 26 et la Victory Road (Silver t\'y attend) jusqu\'à l\'Indigo Plateau : bats Will, Koga, Bruno, Karen, puis Lance.', en: 'Routes 45 and 46, then Routes 27 and 26 and Victory Road (Silver is waiting) to the Indigo Plateau: beat Will, Koga, Bruno, Karen, then Lance.' },
    { at: ['Mt. Silver', 'Mt. Silver Summit', 'Sinjoh Ruins'], boss: 'Red', type: 'Défi', where: 'Mt. Silver', lv: 103, opt: true,
      txt: 'Défi final : Red t\'attend au sommet du Mt. Silver. Cynthia est aussi aux Sinjoh Ruins, et Hilbert et Hilda à la Bell Tower.', en: 'Final challenge: Red is waiting at the top of Mt. Silver. Cynthia is also at the Sinjoh Ruins, and Hilbert and Hilda at the Bell Tower.' },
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
    return html`<div class="panel gd"><h3>Guide</h3><div class="empty">${tr('Le guide suit l\'histoire de Pokémon Black 2 / White 2 (et Boundless Black 2). Il n\'est pas disponible pour ce jeu.', 'The guide follows the story of Pokémon Black 2 / White 2 (and Boundless Black 2). It is not available for this game.')}</div></div>`;
  }
  if (!Number.isInteger(badges)) {
    return html`<div class="panel gd"><h3>Guide</h3><div class="empty">${tr('Lance ta partie : le guide suit tes badges et le lieu où tu es.', 'Start your game: the guide follows your badges and where you are.')}</div></div>`;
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
      <div class="gbad" title=${jo ? tr(`${nb} arène(s) de Johto passée(s) sur 8`, `${nb} of 8 Johto Gyms done`) : tr(`${Math.min(badges, 8)} badge(s) sur 8`, `${Math.min(badges, 8)} of 8 badges`)}>
        ${Array.from({ length: 8 }, (_, i) => html`<span key=${i} class=${i < nb ? 'on' : ''}></span>`)}
      </div>
    </div>

    <div class="gobj">
      <div>
        <small>${jo ? (champ ? tr('LIGUE DE JOHTO', 'JOHTO LEAGUE') : cur.type === 'Défi' ? tr('DÉFI FINAL', 'FINAL CHALLENGE') : tr(`BADGE DE JOHTO ${g.step + 1}`, `JOHTO BADGE ${g.step + 1}`)) : champ ? tr('OBJECTIF FINAL', 'FINAL GOAL') : `BADGE ${badges + 1}`}</small>
        <b>${jo ? (champ ? tr('Conseil 4 · Lance', 'Elite Four · Lance') : cur.type === 'Défi' ? 'Red' : `${cur.boss} · ${ty(cur.type)}`) : champ ? tr('Ligue Pokémon · Iris', 'Pokémon League · Iris') : `${S.boss} · ${ty(S.type)}`}</b>
        <span class="gw">${jo ? cur.where : champ ? 'Victory Road' : S.where}</span>
      </div>
      ${cap != null ? html`<div class=${`gcap${over ? ' over' : ''}`} title=${over ? tr('Au-dessus du niveau max, ton Pokémon ne gagne plus d\'expérience', 'Above the level cap, your Pokémon gains no more experience') : tr('Niveau max avant ce combat', 'Level cap before this battle')}>
        <small>${tr('NIV. MAX', 'LEVEL CAP')}</small><b>${cap}</b>${top ? html`<span>${over ? '⚠ ' : ''}${tr('toi', 'you')} : ${top}</span>` : ''}
      </div>` : jo && cur.lv ? html`<div class=${`gcap${top && top < cur.lv - 5 ? ' over' : ''}`} title=${tr('Niveau du meilleur Pokémon de l\'adversaire (mode Normal)', 'Level of the opponent\'s best Pokémon (Normal mode)')}>
        <small>${tr('SON AS', 'THEIR ACE')}</small><b>${cur.lv}</b>${top ? html`<span>${top < cur.lv - 5 ? '⚠ ' : ''}${tr('toi', 'you')} : ${top}</span>` : ''}
      </div>` : top ? html`<div class="gcap"><small>${tr('TON ÉQUIPE', 'YOUR TEAM')}</small><b>${top}</b><span>${tr('niv. max', 'top level')}</span></div>` : ''}
    </div>

    <div class="gnext">
      <div class="gtop"><small>${tr('À FAIRE MAINTENANT', 'DO THIS NOW')}</small><span class="gn">${g.step + 1} / ${n}</span></div>
      <span class="gplace">📍 ${jo ? next.where : next.at[0]}</span>
      <div class="gtxt">${txt(next)}</div>
      <div class="gprog"><i style=${`width:${(g.step / n) * 100}%`}></i></div>
    </div>

    <button class="gall" onClick=${() => setAll(!all)}>${all ? tr('Masquer les étapes', 'Hide the steps') : (jo ? tr(`Voir les ${n} étapes de Johto`, `See the ${n} Johto steps`) : tr(`Voir les ${n} étapes jusqu'au badge`, `See the ${n} steps to the badge`))} ${all ? '▴' : '▾'}</button>
    ${all && html`<ol class="gl">${S.steps.map((s, i) => html`<li key=${i} class=${i < g.step ? 'ok' : i === g.step ? 'cur' : ''}>
        <span class="dot">${i < g.step ? '✓' : i + 1}</span>
        <div><b>${jo ? `${s.where} · ${bossEn(s.boss)}` : s.at[0]}${s.opt ? html` <em>${tr('facultatif', 'optional')}</em>` : ''}</b><span>${txt(s)}</span></div></li>`)}</ol>`}

    ${jo ? html`<div class="gfoot">${tr('Johto de Boundless Black 2 : ordre, champions et niveaux (mode Normal) de la documentation officielle du hack. Johto n\'a pas de niveau max. Le guide avance avec les lieux où tu vas.', 'Boundless Black 2 Johto: order, leaders and levels (Normal mode) from the hack\'s official documentation. Johto has no level cap. The guide moves on with the places you visit.')}</div>`
      : badges >= 8 && html`<div class="gfoot">${tr('Après la Ligue, Boundless ouvre Johto. D\'après des joueurs : va chez Hilbert/Hilda (N t\'attend dehors), appelle Bianca, puis N t\'appelle : rejoins-le à la grande roue de Nimbasa City, et prends le bateau au port de Castelia City. Le guide passe à Johto dès que tu y arrives.', 'After the League, Boundless opens Johto. According to players: go to Hilbert/Hilda\'s house (N is waiting outside), call Bianca, then N calls you: meet him at the Nimbasa City Ferris wheel and take the boat at the Castelia City port. The guide switches to Johto as soon as you get there.')}</div>`}
    ${place && html`<div class="gfoot">${tr('Tu es à', 'You are at')} <b>${place}</b> · ${tr('le guide avance tout seul', 'the guide moves on by itself')}</div>`}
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
