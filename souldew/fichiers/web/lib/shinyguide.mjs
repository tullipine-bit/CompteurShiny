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
const subTxt = (u) => (LANG === 'en' && u.en ? u.en : u.t);
// la sous-étape où l'on est : la première dont un lieu est celui du joueur (-1 si aucune)
const subAt = (step, place) => (step?.sub || []).findIndex((u) => u.at && atPlace({ at: u.at }, place));
/** Les sous-étapes d'une étape, numérotées « n.1, n.2… » ; `cur` = celle où l'on est (les précédentes sont cochées). */
function SubList({ step, n, cur = -1, done = false }) {
  if (!step?.sub?.length) return null;
  return html`<ol class="gsub">${step.sub.map((u, k) => html`<li key=${k} class=${done || k < cur ? 'ok' : k === cur ? 'cur' : ''}>
    <span class="sn">${done || k < cur ? '✓' : `${n}.${k + 1}`}</span><span>${subTxt(u)}</span></li>`)}</ol>`;
}

// Une sous-étape : `t` (français), `en` (anglais), `at` (facultatif) = les lieux où elle se passe, pour la surligner.
const S = (t, en, at = null) => ({ t, en, at });

/**
 * L'histoire complète, par badge. Une étape : `at` = les lieux où elle se passe (le premier est affiché), `txt` = quoi
 * faire, en court, `opt` = facultative, `sub` = le détail (sous-étapes 1.1, 1.2…). Unys : Bulbapedia, « Appendix:Black 2
 * and White 2 walkthrough », parties 1 à 15 (Boundless garde l'histoire de Noir 2) ; ajouts de Boundless (DexNav, Key
 * Stone, Méga-Gemmes des champions) : documentation officielle du hack, onglet Key Items.
 */
export const STORY = [
  { cap: 15, boss: "Cheren", type: "Normal", where: "Aspertia City", steps: [
    { at: ["Aspertia City"], txt: "Au belvédère, choisis ton starter avec Bianca, puis bats Hugh.", en: "At the Lookout, pick your starter with Bianca, then beat Hugh.", sub: [
      S("Chez toi, ta mère te dit que Bianca te cherche. Hugh propose de t'aider à la trouver.", "At home, your mom says Bianca is looking for you. Hugh offers to help find her."),
      S("Au belvédère d'Aspertia, Bianca te fait choisir ton starter (Snivy, Tepig ou Oshawott) et te donne le Pokédex.", "At the Aspertia Lookout, Bianca lets you pick your starter (Snivy, Tepig or Oshawott) and gives you the Pokédex."),
      S("Hugh te défie juste après : premier combat contre ton rival.", "Hugh challenges you right away: your first rival battle."),
      S("Au Centre Pokémon, Bianca te fait visiter et te donne 10 Poké Balls. Dehors, ta mère te donne les Chaussures de course et la sœur de Hugh la Carte.", "At the Pokémon Center, Bianca shows you around and gives you 10 Poké Balls. Outside, your mom gives you the Running Shoes and Hugh's sister the Town Map."),
    ] },
    { at: ["Route 19"], txt: "Apprends à capturer avec Bianca. Alder t'emmène ensuite plus loin.", en: "Learn to catch Pokémon with Bianca. Alder then takes you further.", sub: [
      S("Bianca te montre comment capturer un Pokémon. Dans Boundless, elle te donne aussi le DexNav.", "Bianca shows you how to catch a Pokémon. In Boundless she also gives you the DexNav."),
      S("Alder propose d'entraîner tes Pokémon, puis t'emmène à Floccesy Town.", "Alder offers to train your Pokémon, then takes you to Floccesy Town."),
    ] },
    { at: ["Floccesy Town"], txt: "Alder te dit que Hugh est parti sur la Route 20.", en: "Alder tells you Hugh went to Route 20.", sub: [
      S("Alder te dit qu'on a vu Hugh sur la Route 20, et te demande pourquoi tu as deux Cartes.", "Alder says Hugh was seen on Route 20 and asks why you have two Town Maps."),
    ] },
    { at: ["Floccesy Ranch", "Route 20"], txt: "Bats Hugh et retrouve le Herdier caché par la Team Plasma.", en: "Beat Hugh and find the Herdier hidden by Team Plasma.", sub: [
      S("Route 20 : un Montagnard bloque l'escalier à l'est. Traverse le pont au nord vers le Ranch.", "Route 20: a Hiker blocks the east stairs. Cross the bridge north to the Ranch.", ["Route 20"]),
      S("Au Ranch, bats Hugh et donne-lui la deuxième Carte.", "At the Ranch, beat Hugh and give him the second Town Map.", ["Floccesy Ranch"]),
      S("Aide à chercher le Herdier perdu. Dans le bois, un sbire de la Team Plasma l'avait : il te donne la CT21 Frustration et s'enfuit.", "Help look for the lost Herdier. In the woods, a Team Plasma Grunt had it: he gives you TM21 Frustration and runs off.", ["Floccesy Ranch"]),
    ] },
    { at: ["Floccesy Town"], txt: "Bats les deux élèves chez Alder : l'arène rouvre.", en: "Beat the two students at Alder's house: the Gym reopens.", sub: [
      S("Chez Alder, bats ses deux élèves, Seymour et Cassie.", "At Alder's house, beat his two students, Seymour and Cassie."),
      S("Dehors, M. Médaille te donne la Boîte à Médailles. Alder t'annonce que l'arène d'Aspertia a rouvert.", "Outside, Mr. Medal gives you the Medal Box. Alder tells you the Aspertia Gym has reopened."),
    ] },
    { at: ["Aspertia City"], txt: "Entre dans l'arène par l'École des Dresseurs et bats Cheren.", en: "Enter the Gym through the Trainers' School and beat Cheren.", sub: [
      S("Passe par l'École des Dresseurs, puis bats Cheren (Normal) : Badge Basique.", "Go through the Trainers' School, then beat Cheren (Normal): Basic Badge."),
      S("Bianca te donne la CT27 Retour et le C-Gear.", "Bianca gives you TM27 Return and the C-Gear."),
    ] },
  ] },
  { cap: 21, boss: "Roxie", type: "Poison", where: "Virbank City", steps: [
    { at: ["Floccesy Town"], txt: "Bianca améliore ton Pokédex.", en: "Bianca upgrades your Pokédex.", sub: [
      S("Bianca ajoute la liste des habitats à ton Pokédex.", "Bianca adds the Habitat List to your Pokédex."),
    ] },
    { at: ["Route 20"], txt: "Cheren te donne des Baies Pêcha. Continue vers Virbank City.", en: "Cheren gives you Pecha Berries. Head on to Virbank City.", sub: [
      S("Cheren te donne des Baies Pêcha, utiles contre l'arène Poison.", "Cheren gives you Pecha Berries, useful against the Poison Gym."),
      S("À Virbank City, ta mère t'appelle. Roxie se dispute avec son père, le capitaine.", "In Virbank City, your mom calls you. Roxie argues with her father, the ship captain.", ["Virbank City"]),
    ] },
    { at: ["Virbank Complex"], txt: "Bats les trois ouvriers pour la CT Éclate-Roc.", en: "Beat the three workers for TM Rock Smash.", sub: [
      S("Bats les trois nouveaux ouvriers (Isaac, Mitchell, Nathan) : leur chef te donne la CT94 Éclate-Roc.", "Beat the three new Workers (Isaac, Mitchell, Nathan): their boss gives you TM94 Rock Smash."),
    ] },
    { at: ["Virbank City"], txt: "Dans l'arène, bats Nicky et Billy Jo, puis Roxie.", en: "In the Gym, beat Nicky and Billy Jo, then Roxie.", sub: [
      S("Bats Nicky et Billy Jo, puis Roxie (Poison) : Badge Toxique et CT09 Choc Venin.", "Beat Nicky and Billy Jo, then Roxie (Poison): Toxic Badge and TM09 Venoshock."),
    ] },
  ] },
  { cap: 28, boss: "Burgh", type: "Insecte", where: "Castelia City", steps: [
    { at: ["Virbank City"], txt: "Un dénicheur de talents t'invite aux Pokéstar Studios, au nord.", en: "A talent scout invites you to Pokéstar Studios, to the north." },
    { at: ["Pokéstar Studios"], txt: "Tourne un film avec Brycen, puis retourne au quai de Virbank.", en: "Shoot a movie with Brycen, then go back to the Virbank pier." },
    { at: ["Virbank City"], txt: "Au quai, bats la Team Plasma avec Roxie et Hugh.", en: "At the pier, beat Team Plasma with Roxie and Hugh.", sub: [
      S("Roxie et Hugh se battent contre la Team Plasma. Roxie te donne ensuite la CS01 Coupe.", "Roxie and Hugh fight Team Plasma. Roxie then gives you HM01 Cut."),
    ] },
    { at: ["Route 20"], txt: "Bats le sbire Plasma dans la clairière au sud, puis retourne au quai.", en: "Beat the Plasma Grunt in the southern clearing, then go back to the pier.", sub: [
      S("Le sbire est dans une clairière au sud de l'escalier central. Hugh apprend que la Team Plasma voyage en bateau.", "The Grunt is in a clearing south of the central stairs. Hugh learns that Team Plasma travels by ship."),
    ] },
    { at: ["Virbank City"], txt: "Prends le bateau pour Castelia City avec Hugh.", en: "Take the boat to Castelia City with Hugh.", sub: [
      S("Le père de Roxie reprend son métier de capitaine et vous emmène à Castelia City.", "Roxie's father goes back to being a captain and takes you to Castelia City."),
    ] },
    { at: ["Castelia City"], txt: "L'arène est fermée : suis Iris jusqu'à Thumb Pier et descends aux égouts.", en: "The Gym is closed: follow Iris to Thumb Pier and go down into the sewers.", sub: [
      S("Sur Oceanfront Road, un Clown te donne le Vélo.", "On Oceanfront Road, a Harlequin gives you the Bicycle."),
      S("Sur Gym Street, Clyde bloque l'arène : Burgh est absent. Iris t'envoie aux égouts par Thumb Pier.", "On Gym Street, Clyde blocks the Gym: Burgh is away. Iris sends you to the sewers through Thumb Pier."),
    ] },
    { at: ["Castelia Sewers"], txt: "Suis Hugh et chasse la Team Plasma.", en: "Follow Hugh and chase Team Plasma away.", sub: [
      S("Combat en duo avec Hugh contre des sbires de la Team Plasma.", "Double battle with Hugh against Team Plasma Grunts."),
      S("Hugh te donne la CS04 Force. Colress te félicite et s'en va.", "Hugh gives you HM04 Strength. Colress praises you and leaves."),
    ] },
    { at: ["Castelia City"], txt: "Bats Burgh dans l'arène de Gym Street.", en: "Beat Burgh in the Gym on Gym Street.", sub: [
      S("Bats les Clowns Gary et Anders, puis Burgh (Insecte) : Badge Élytre. Dans Boundless, il te donne aussi le Scizorite.", "Beat Harlequins Gary and Anders, then Burgh (Bug): Insect Badge. In Boundless he also gives you the Scizorite."),
      S("Sur la Central Plaza, Colress te défie : il t'attend sur la Route 4.", "On the Central Plaza, Colress challenges you: he waits on Route 4."),
    ] },
  ] },
  { cap: 34, boss: "Elesa", type: "Électrik", where: "Nimbasa City", steps: [
    { at: ["Route 4"], txt: "Bianca te donne le Cherch'Objet. Bats Colress pour passer.", en: "Bianca gives you the Dowsing Machine. Beat Colress to get through.", sub: [
      S("À la porte de Castelia, Bianca te donne le Cherch'Objet.", "At the Castelia gate, Bianca gives you the Dowsing Machine."),
      S("Colress dégage les Crustle qui bloquent la route, puis te défie. Dans Boundless, il te donne la Key Stone (Méga-Évolution).", "Colress clears the Crustle blocking the road, then battles you. In Boundless he gives you the Key Stone (Mega Evolution)."),
    ] },
    { at: ["Desert Resort", "Relic Castle"], txt: "Le Desert Resort et le Relic Castle, à côté de la Route 4, sont facultatifs.", en: "The Desert Resort and Relic Castle, next to Route 4, are optional.", opt: true },
    { at: ["Join Avenue"], txt: "Traverse Join Avenue vers Nimbasa City.", en: "Go through Join Avenue to Nimbasa City.", sub: [
      S("Le propriétaire te demande de devenir le gérant de l'avenue.", "The owner asks you to become the Avenue's manager."),
    ] },
    { at: ["Nimbasa City"], txt: "Duo contre Ingo et Emmet, aide Hugh contre la Team Plasma, puis bats Elesa.", en: "Double battle against Ingo and Emmet, help Hugh against Team Plasma, then beat Elesa.", sub: [
      S("Devant la gare, fais équipe avec Rosa (ou Nate) contre Ingo et Emmet : tu reçois le Vs. Recorder.", "Outside Gear Station, team up with Rosa (or Nate) against Ingo and Emmet: you get the Vs. Recorder."),
      S("Devant le Big Stadium, Hugh affronte quatre sbires de la Team Plasma.", "Outside Big Stadium, Hugh takes on four Team Plasma Grunts."),
      S("Arène : le défilé s'allume à chaque dresseur. Bats Elesa (Électrik) : Badge Volt.", "Gym: the runway lights up at each Trainer. Beat Elesa (Electric): Bolt Badge."),
    ] },
  ] },
  { cap: 38, boss: "Clay", type: "Sol", where: "Driftveil City", steps: [
    { at: ["Route 5"], txt: "Bianca te donne la CS02 Vol. Bats le motard Charles pour passer.", en: "Bianca gives you HM02 Fly. Beat Biker Charles to get through.", sub: [
      S("Juste à la sortie de Nimbasa, Bianca te donne la CS02 Vol.", "Just outside Nimbasa, Bianca gives you HM02 Fly."),
      S("À l'ouest, bats le motard Charles : la foule part et le pont s'ouvre.", "To the west, beat Biker Charles: the crowd leaves and the bridge opens."),
    ] },
    { at: ["Driftveil Drawbridge"], txt: "Traverse le pont.", en: "Cross the bridge." },
    { at: ["Driftveil City"], txt: "Suis l'ancien Plasma (Rood, Zorua), puis bats Clay.", en: "Follow the former Plasma member (Rood, Zorua), then beat Clay.", sub: [
      S("À l'entrée, un ancien de la Team Plasma se dispute avec un membre actuel, puis Hugh arrive.", "At the entrance, a former Team Plasma member argues with a current one, then Hugh arrives."),
      S("Dans l'ancienne base Plasma, à l'ouest de l'arène, bats Rood : il te confie un Zorua.", "In the former Plasma base, west of the Gym, beat Rood: he gives you a Zorua."),
      S("Bats Clay (Sol) : Badge Séisme. Dans Boundless, il te donne aussi l'Excadrite.", "Beat Clay (Ground): Quake Badge. In Boundless he also gives you the Excadrite."),
    ] },
  ] },
  { cap: 45, boss: "Skyla", type: "Vol", where: "Mistralton City", steps: [
    { at: ["Driftveil City", "Pokémon World Tournament", "PWT"], txt: "Gagne le Pokémon World Tournament (sud de la ville), puis va au quai sud.", en: "Win the Pokémon World Tournament (south of the city), then go to the south pier.", sub: [
      S("Hugh et Clay t'emmènent au PWT. Gagne 3 combats d'affilée (Hugh, Cheren, Colress). Les objets sont interdits.", "Hugh and Clay take you to the PWT. Win 3 battles in a row (Hugh, Cheren, Colress). Items are banned."),
      S("Dehors, des sbires Plasma passent : Hugh les poursuit jusqu'au quai sud.", "Outside, Plasma Grunts walk by: Hugh chases them to the south pier."),
    ] },
    { at: ["Plasma Frigate"], txt: "Monte à bord avec Hugh et Cheren et bats les sbires.", en: "Board with Hugh and Cheren and beat the grunts.", sub: [
      S("Bats les deux premiers sbires seul, puis les autres avec Cheren et Hugh.", "Beat the first two Grunts alone, then the rest with Cheren and Hugh."),
      S("Zinzolin annonce que la Team Plasma va régner sur Unys. La Triade Obscure te téléporte hors du navire.", "Zinzolin says Team Plasma will rule Unova. The Shadow Triad teleports you off the ship."),
    ] },
    { at: ["Route 6"], txt: "Cheren te donne la CS03 Surf. Sur le pont, Cobalion passe et Rood te parle de lui.", en: "Cheren gives you HM03 Surf. On the bridge, Cobalion runs past and Rood tells you about it.", sub: [
      S("Devant le labo des saisons, Cheren te donne la CS03 Surf.", "Outside the Season Research Lab, Cheren gives you HM03 Surf."),
      S("Sur le pont à l'ouest, Cobalion passe en courant. Rood, un des Sept Sages, te parle de lui.", "On the west bridge, Cobalion runs past. Rood of the Seven Sages tells you about it."),
    ] },
    { at: ["Mistralton Cave", "Relic Passage"], txt: "Mistralton Cave (en surfant vers l'est) et le Relic Passage (près du PWT) sont facultatifs. Continue vers Chargestone Cave.", en: "Mistralton Cave (surf east) and Relic Passage (near the PWT) are optional. Head on to Chargestone Cave.", opt: true },
    { at: ["Chargestone Cave"], txt: "Traverse la grotte.", en: "Go through the cave.", sub: [
      S("Sur le pont, une voix inconnue dit qu'elle doit sauver les Pokémon et arrêter un ami.", "On the bridge, an unknown voice says it must save Pokémon and stop a friend."),
      S("Au sous-sol, Bianca étudie les Tynamo. Continue vers l'est jusqu'à la sortie vers Mistralton City.", "In the basement, Bianca is studying Tynamo. Keep going east to the exit to Mistralton City."),
    ] },
    { at: ["Mistralton City", "Route 7", "Celestial Tower"], txt: "Passe par la Route 7 et la Tour Céleste, puis bats Skyla.", en: "Go through Route 7 and Celestial Tower, then beat Skyla.", sub: [
      S("Juniper te remercie pour le Pokédex et te donne une Master Ball. Skyla vous rejoint.", "Juniper thanks you for the Pokédex and gives you a Master Ball. Skyla joins you.", ["Mistralton City"]),
      S("Route 7 et Tour Céleste : en haut, la cloche (facultatif).", "Route 7 and Celestial Tower: the bell at the top is optional.", ["Route 7", "Celestial Tower"]),
      S("Arène : avance quand le vent s'arrête. Bats Skyla (Vol) : Badge Jet. Dans Boundless, elle te donne aussi l'Altarianite.", "Gym: move when the wind stops. Beat Skyla (Flying): Jet Badge. In Boundless she also gives you the Altarianite."),
      S("Skyla vous emmène en avion, Juniper, Bianca et toi, jusqu'à Lentimas Town.", "Skyla flies you, Juniper and Bianca to Lentimas Town."),
    ] },
  ] },
  { cap: 53, boss: "Drayden", type: "Dragon", where: "Opelucid City", steps: [
    { at: ["Lentimas Town"], txt: "Juniper t'envoie voir Drayden à Opelucid City. Va vers l'est.", en: "Juniper sends you to see Drayden in Opelucid City. Head east.", sub: [
      S("La Maison Étrange, à côté, est facultative (une Plume Lune à rendre à Cresselia).", "The Strange House nearby is optional (a Lunar Wing to return to Cresselia).", ["Strange House"]),
    ] },
    { at: ["Reversal Mountain", "Strange House"], txt: "Traverse la montagne avec Bianca.", en: "Cross the mountain with Bianca.", sub: [
      S("Bianca t'accompagne et veut voir la salle du bas, où vivrait Heatran.", "Bianca comes with you and wants to see the chamber below, where Heatran may live."),
    ] },
    { at: ["Undella Town", "Undella Bay"], txt: "Hugh te défie à la porte, puis continue vers la Route 13.", en: "Hugh challenges you at the gate, then head on to Route 13.", sub: [
      S("Hugh te rattrape à la porte : combat de rival.", "Hugh catches you at the gate: rival battle."),
    ] },
    { at: ["Lacunosa Town", "Route 13"], txt: "Écoute la légende, puis bats Zinzolin avec Hugh.", en: "Listen to the legend, then beat Zinzolin with Hugh.", sub: [
      S("Route 13 : un Cobalion sauvage t'attend au nord (facultatif).", "Route 13: a wild Cobalion waits to the north (optional).", ["Route 13"]),
      S("À Lacunosa Town, Juniper et Bianca t'emmènent écouter la légende du Gouffre Géant.", "In Lacunosa Town, Juniper and Bianca take you to hear the Giant Chasm legend.", ["Lacunosa Town"]),
      S("Hugh, Zinzolin et un sbire arrivent : duo avec Hugh contre eux.", "Hugh, Zinzolin and a Grunt show up: team up with Hugh against them.", ["Lacunosa Town"]),
    ] },
    { at: ["Route 12", "Village Bridge", "Route 11"], txt: "Routes 12 et 11 jusqu'à Opelucid City.", en: "Routes 12 and 11 to Opelucid City.", sub: [
      S("Zinzolin s'enfuit vers l'ouest, Hugh le poursuit sur la Route 12.", "Zinzolin flees west, Hugh chases him on Route 12.", ["Route 12"]),
      S("Traverse le Village Bridge, puis la Route 11 jusqu'à Opelucid City.", "Cross Village Bridge, then Route 11 to Opelucid City.", ["Village Bridge", "Route 11"]),
    ] },
    { at: ["Opelucid City"], txt: "Iris t'envoie t'entraîner sur la Route 9.", en: "Iris sends you to train on Route 9." },
    { at: ["Route 9", "Shopping Mall Nine"], txt: "Entraîne-toi, puis reviens à Opelucid City.", en: "Train, then come back to Opelucid City." },
    { at: ["Opelucid City"], txt: "Bats Drayden.", en: "Beat Drayden.", sub: [
      S("Arène : bats au moins un dresseur par étage pour que les statues de dragons t'ouvrent le passage. Bats Drayden (Dragon).", "Gym: beat at least one Trainer per level so the dragon statues open the way. Beat Drayden (Dragon)."),
    ] },
  ] },
  { cap: 58, boss: "Marlon", type: "Eau", where: "Humilau City", steps: [
    { at: ["Opelucid City"], txt: "La Team Plasma gèle la ville. Bats-la, puis suis la Triade Obscure.", en: "Team Plasma freezes the city. Beat them, then follow the Shadow Triad.", sub: [
      S("Le Plasma Frigate gèle la ville. Zinzolin réclame les Pointeaux ADN, Drayden refuse.", "The Plasma Frigate freezes the city. Zinzolin demands the DNA Splicers, Drayden refuses."),
      S("Bats 3 sbires en ville, puis Zinzolin à l'arène.", "Beat 3 Grunts in the city, then Zinzolin at the Gym."),
      S("Un membre de la Triade Obscure vole les Pointeaux ADN : affronte-le à la porte de la Route 11.", "A Shadow Triad member steals the DNA Splicers: face him at the Route 11 gate."),
      S("Hugh et Cheren t'appellent : le navire est près de Humilau City. Retourne à Undella Town.", "Hugh and Cheren call: the ship is near Humilau City. Go back to Undella Town."),
    ] },
    { at: ["Marine Tube"], txt: "Depuis Undella Town, prends le Marine Tube (tunnel sous la mer) jusqu'à Humilau City.", en: "From Undella Town, take the Marine Tube (undersea tunnel) to Humilau City." },
    { at: ["Humilau City"], txt: "Hugh t'attend à la sortie. Trouve Marlon sur la jetée au nord, puis bats-le à l'arène.", en: "Hugh waits at the exit. Find Marlon on the pier to the north, then beat him at the Gym.", sub: [
      S("Hugh t'attend à la sortie du Marine Tube.", "Hugh waits at the Marine Tube exit."),
      S("Marche vers le nord : Marlon saute sur la jetée, puis retourne à son arène.", "Walk north: Marlon jumps onto the pier, then goes back to his Gym."),
      S("Arène : résous le puzzle des nénuphars. Bats Marlon (Eau) : Badge Vague.", "Gym: solve the lily-pad puzzle. Beat Marlon (Water): Wave Badge."),
    ] },
  ] },
  { cap: 74, boss: "Iris", type: "Champion", where: "Pokémon League", steps: [
    { at: ["Route 22", "Humilau City"], txt: "Hugh t'envoie enquêter sur la Route 22, à l'ouest de Humilau City.", en: "Hugh sends you to look around Route 22, west of Humilau City.", sub: [
      S("Colress t'arrête et te donne la machine de Colress. Terrakion est au centre de la route (facultatif).", "Colress stops you and gives you the Colress Machine. Terrakion is in the middle of the route (optional).", ["Route 22"]),
      S("Deux sbires bloquent le Gouffre Géant. Pousse le gros rocher avec Force pour ouvrir un raccourci.", "Two Grunts block the Giant Chasm. Push the big boulder with Strength to open a shortcut.", ["Route 22"]),
      S("Suis le conseil de Colress : va à la Seaside Cave, sur la Route 21 au sud de Humilau.", "Follow Colress's advice: go to Seaside Cave, on Route 21 south of Humilau."),
    ] },
    { at: ["Seaside Cave", "Route 21"], txt: "Traverse la Seaside Cave avec Surf et Force.", en: "Go through Seaside Cave with Surf and Strength.", sub: [
      S("Surf pour nager vers le nord, Force pour les rochers du sous-sol. Bats le Karatéka Rocky pour ouvrir la sortie sud.", "Surf to swim north, Strength for the basement boulders. Beat Black Belt Rocky to open the south exit."),
      S("À la sortie, Hugh te rejoint devant le Plasma Frigate.", "At the exit, Hugh joins you in front of the Plasma Frigate."),
    ] },
    { at: ["Plasma Frigate"], txt: "Avec Hugh, bats Zinzolin au poste de commande.", en: "With Hugh, beat Zinzolin in the command room.", sub: [
      S("Bats les sbires à l'entrée avec Hugh. Marlon quitte le navire sans se battre.", "Beat the Grunts at the entrance with Hugh. Marlon leaves the ship without fighting."),
      S("Barrière électrique : dans Noir 2, active les quatre interrupteurs.", "Electric barrier: in Black 2, flip the four switches."),
      S("Au poste de commande, duo avec Hugh contre Zinzolin et des sbires.", "In the command room, team up with Hugh against Zinzolin and Grunts."),
      S("Le navire s'envole vers le Gouffre Géant. Retourne à Humilau et prends le raccourci de la Route 22.", "The ship flies off to the Giant Chasm. Go back to Humilau and take the Route 22 shortcut."),
    ] },
    { at: ["Giant Chasm"], txt: "Affronte la Team Plasma jusqu'au bout.", en: "Face Team Plasma to the very end.", sub: [
      S("Hugh retient les sbires à l'arrière du navire. Zinzolin t'attend devant la cage de Kyurem.", "Hugh holds off the Grunts at the back of the ship. Zinzolin waits at Kyurem's cage."),
      S("Bats Colress dans la salle de contrôle : il t'indique le téléporteur.", "Beat Colress in the Control Room: he points you to the warp panel."),
      S("Chez Ghetsis, bats la Triade Obscure : le Pokémon de la sœur de Hugh lui est rendu.", "In Ghetsis's quarters, beat the Shadow Triad: Hugh's sister's Pokémon is returned."),
      S("Au fond du gouffre, N arrive sur Zekrom (ou Reshiram). Bats Kyurem Noir (ou Blanc), puis Ghetsis.", "Deep in the chasm, N arrives on Zekrom (or Reshiram). Beat Black (or White) Kyurem, then Ghetsis."),
    ] },
    { at: ["Route 23"], txt: "Bats Benjamin et résous le puzzle de rochers.", en: "Beat Benjamin and solve the boulder puzzle.", sub: [
      S("Le Karatéka Benjamin te défie pour libérer le passage. Pousse les rochers avec Force vers le nord.", "Black Belt Benjamin challenges you to clear the path. Push the boulders north with Strength."),
    ] },
    { at: ["Victory Road"], txt: "Monte jusqu'à la Ligue (8 badges nécessaires).", en: "Climb up to the League (8 badges needed).", sub: [
      S("À l'entrée, N te donne la CS05 Cascade.", "At the entrance, N gives you HM05 Waterfall."),
      S("Dans le tunnel nord, Hugh te défie. Il te donne ensuite la CT24 Tonnerre.", "In the north tunnel, Hugh challenges you. He then gives you TM24 Thunderbolt."),
    ] },
    { at: ["Pokémon League"], txt: "Bats le Conseil 4, puis Iris.", en: "Beat the Elite Four, then Iris.", sub: [
      S("Conseil 4, dans l'ordre que tu veux : Shauntal, Grimsley, Caitlin, Marshal.", "Elite Four, in any order: Shauntal, Grimsley, Caitlin, Marshal."),
      S("Bats la Maîtresse Iris.", "Beat Champion Iris."),
    ] },
  ] },
  // Johto de Boundless Black 2 (après la Ligue) : l'histoire DU HACK, pas celle de HeartGold/SoulSilver. Ordre, champions,
  // niveaux (mode Normal) et événements : documentation officielle du hack (magickappy.github.io/boundless-black-2/docs,
  // onglets Trainers et Key Items, phase Johto, rangés dans l'ordre de l'histoire). On arrive en bateau à Olivine City.
  // Le guide avance par les lieux (romloc.mjs gen5ZoneLocations), les badges de Johto n'étant pas lus.
  { johto: true, cap: null, boss: "Johto", type: "Johto", where: "Johto", steps: [
    { at: ["Route 40", "Route 41", "Whirl Islands", "Cianwood City"], boss: "Chuck", type: "Combat", where: "Cianwood City", lv: 82,
      txt: "Le bateau te dépose à Olivine City. Traverse la mer (Routes 40 et 41) jusqu'à Cianwood City et bats Chuck, le premier champion de Johto dans BB2.", en: "The boat drops you in Olivine City. Cross the sea (Routes 40 and 41) to Cianwood City and beat Chuck, BB2's first Johto Gym Leader.", sub: [
        S("Arrivée en bateau à Olivine City, depuis le port de Castelia City.", "Arrive by boat in Olivine City, from the Castelia City port.", ["Olivine City"]),
        S("Au sud d'Olivine, surfe sur les Routes 40 et 41 (les Whirl Islands sont à côté).", "South of Olivine, surf along Routes 40 and 41 (the Whirl Islands are nearby).", ["Route 40", "Route 41", "Whirl Islands"]),
        S("À Cianwood City, Eusine te défie.", "In Cianwood City, Eusine challenges you.", ["Cianwood City"]),
        S("Bats Chuck (Combat, niv. 82 max).", "Beat Chuck (Fighting, up to Lv 82).", ["Cianwood City"]),
      ] },
    { at: ["Olivine City", "Olivine Lighthouse", "Route 39", "Route 47", "Cliff Cave", "Cliff Edge Gate"], after: "Cianwood City", boss: "Jasmine", type: "Acier", where: "Olivine City", lv: 83,
      txt: "Reviens à Olivine City et bats Jasmine.", en: "Go back to Olivine City and beat Jasmine.", sub: [
        S("La Route 47 (Cliff Cave), à l'ouest de Cianwood, est facultative.", "Route 47 (Cliff Cave), west of Cianwood, is optional.", ["Route 47", "Cliff Cave", "Cliff Edge Gate"]),
        S("Reviens à Olivine City en surfant. Le phare et la Route 39 ont des dresseurs vers le niveau 79-80.", "Surf back to Olivine City. The lighthouse and Route 39 have Trainers around level 79-80.", ["Olivine Lighthouse", "Route 39"]),
        S("Bats Jasmine (Acier, niv. 83 max).", "Beat Jasmine (Steel, up to Lv 83).", ["Olivine City"]),
      ] },
    { at: ["Route 38", "Ecruteak City", "Burned Tower", "Bell Tower", "Bellchime Trail", "Dance Theater"], boss: "Morty", type: "Spectre", where: "Ecruteak City", lv: 84,
      txt: "À l'est d'Olivine, Route 38 jusqu'à Ecruteak City. La Team Rocket attaque la ville, puis bats Morty.", en: "East of Olivine, Route 38 to Ecruteak City. Team Rocket attacks the city, then beat Morty.", sub: [
        S("Depuis Olivine City, prends la Route 38 vers l'est.", "From Olivine City, take Route 38 east.", ["Route 38"]),
        S("La Team Rocket attaque Ecruteak : combats en duo avec Silver, puis avec Lyra.", "Team Rocket attacks Ecruteak: team up with Silver, then with Lyra.", ["Ecruteak City"]),
        S("Bats Morty (Spectre, niv. 84 max).", "Beat Morty (Ghost, up to Lv 84).", ["Ecruteak City"]),
        S("La Bell Tower (Hilbert et Hilda, niv. 103) est très dure : garde-la pour la fin.", "The Bell Tower (Hilbert and Hilda, Lv 103) is very hard: keep it for the end.", ["Bell Tower", "Bellchime Trail"]),
      ] },
    { at: ["Route 37", "Route 36", "Violet City", "Sprout Tower"], boss: "Falkner", type: "Vol", where: "Violet City", lv: 84,
      txt: "Routes 37 et 36 jusqu'à Violet City. Monte la Sprout Tower, puis bats Falkner.", en: "Routes 37 and 36 to Violet City. Climb the Sprout Tower, then beat Falkner.", sub: [
        S("Routes 37 et 36 jusqu'à Violet City.", "Routes 37 and 36 to Violet City.", ["Route 37", "Route 36"]),
        S("Sprout Tower : bats Silver (niv. 84 max), puis le Sage Li en haut.", "Sprout Tower: beat Silver (up to Lv 84), then Elder Li at the top.", ["Sprout Tower"]),
        S("Bats Falkner (Vol, niv. 84 max).", "Beat Falkner (Flying, up to Lv 84).", ["Violet City"]),
      ] },
    { at: ["Route 32", "Ruins of Alph", "Union Cave", "Route 33", "Azalea Town", "Slowpoke Well", "Route 31", "Route 30", "Route 29", "Cherrygrove City", "New Bark Town", "Dark Cave"], boss: "Bugsy", type: "Insecte", where: "Azalea Town", lv: 89,
      txt: "Route 32 et Union Cave jusqu'à Azalea Town. Chasse la Team Flare du Slowpoke Well, puis bats Bugsy.", en: "Route 32 and Union Cave to Azalea Town. Drive Team Flare out of the Slowpoke Well, then beat Bugsy.", sub: [
        S("Les Routes 29 à 31 (vers New Bark Town) sont facultatives.", "Routes 29 to 31 (towards New Bark Town) are optional.", ["Route 31", "Route 30", "Route 29", "Cherrygrove City", "New Bark Town"]),
        S("Descends la Route 32 (les Ruins of Alph sont à côté).", "Go down Route 32 (the Ruins of Alph are nearby).", ["Route 32", "Ruins of Alph"]),
        S("Traverse Union Cave et la Route 33 jusqu'à Azalea Town.", "Go through Union Cave and Route 33 to Azalea Town.", ["Union Cave", "Route 33"]),
        S("Slowpoke Well : bats les sbires de la Team Flare et l'admin Mable.", "Slowpoke Well: beat the Team Flare Grunts and admin Mable.", ["Slowpoke Well"]),
        S("Bats Bugsy (Insecte, niv. 89 max).", "Beat Bugsy (Bug, up to Lv 89).", ["Azalea Town"]),
      ] },
    { at: ["Ilex Forest", "Route 34", "Route 35", "National Park", "Goldenrod City"], boss: "Whitney", type: "Normal", where: "Goldenrod City", lv: 92,
      txt: "Ilex Forest puis Route 34 jusqu'à Goldenrod City. Bats la Team Flare et Lysandre, puis Whitney.", en: "Ilex Forest, then Route 34 to Goldenrod City. Beat Team Flare and Lysandre, then Whitney.", sub: [
        S("Ilex Forest : la Team Rocket est là, combat en duo avec Lyra.", "Ilex Forest: Team Rocket is there, team up with Lyra.", ["Ilex Forest"]),
        S("Route 34 jusqu'à Goldenrod City.", "Route 34 to Goldenrod City.", ["Route 34"]),
        S("Goldenrod City : bats la Team Flare, l'admin Bryony et leur chef Lysandre.", "Goldenrod City: beat Team Flare, admin Bryony and their boss Lysandre.", ["Goldenrod City"]),
        S("Après le test de la Team Flare dans le souterrain de Goldenrod, N te donne la CS07 Escalade.", "After Team Flare's field test in the Goldenrod Underground, N gives you HM07 Rock Climb.", ["Goldenrod City"]),
        S("Bats Whitney (Normal, niv. 92 max).", "Beat Whitney (Normal, up to Lv 92).", ["Goldenrod City"]),
      ] },
    { at: ["Route 42", "Mt. Mortar", "Route 43", "Lake of Rage", "Mahogany Town"], boss: "Pryce", type: "Glace", where: "Mahogany Town", lv: 93,
      txt: "Repasse par Ecruteak, prends la Route 42 jusqu'à Mahogany Town. Bats la Team Flare, puis Pryce.", en: "Go back through Ecruteak and take Route 42 to Mahogany Town. Beat Team Flare, then Pryce.", sub: [
        S("Depuis Ecruteak, Route 42 et Mt. Mortar jusqu'à Mahogany Town.", "From Ecruteak, Route 42 and Mt. Mortar to Mahogany Town.", ["Route 42", "Mt. Mortar"]),
        S("Route 43 et Lake of Rage, au nord.", "Route 43 and the Lake of Rage, to the north.", ["Route 43", "Lake of Rage"]),
        S("Mahogany Town : bats la Team Flare, Xerosic et l'admin Aliana, en duo avec Calem.", "Mahogany Town: beat Team Flare, Xerosic and admin Aliana, teaming up with Calem.", ["Mahogany Town"]),
        S("Bats Pryce (Glace, niv. 93 max).", "Beat Pryce (Ice, up to Lv 93).", ["Mahogany Town"]),
      ] },
    { at: ["Route 44", "Ice Path", "Blackthorn City", "Dragon's Den"], boss: "Clair", type: "Dragon", where: "Blackthorn City", lv: 93,
      txt: "Route 44 et Ice Path jusqu'à Blackthorn City : bats Clair. Proton t'attend au Dragon's Den.", en: "Route 44 and Ice Path to Blackthorn City: beat Clair. Proton waits in the Dragon's Den.", sub: [
        S("Route 44, puis l'Ice Path jusqu'à Blackthorn City.", "Route 44, then the Ice Path to Blackthorn City.", ["Route 44", "Ice Path"]),
        S("Bats Clair (Dragon, niv. 93 max).", "Beat Clair (Dragon, up to Lv 93).", ["Blackthorn City"]),
        S("Dragon's Den : bats Proton, de la Team Rocket.", "Dragon's Den: beat Team Rocket's Proton.", ["Dragon's Den"]),
      ] },
    { at: ["Route 45", "Route 46", "Route 27", "Route 26", "Tohjo Falls", "Victory Road", "Indigo Plateau"], boss: "Ligue de Johto", type: "Champion", where: "Indigo Plateau", lv: 99,
      txt: "Routes 45 et 46, puis Routes 27 et 26 et la Victory Road jusqu'à l'Indigo Plateau : bats le Conseil 4, puis Lance.", en: "Routes 45 and 46, then Routes 27 and 26 and Victory Road to the Indigo Plateau: beat the Elite Four, then Lance.", sub: [
        S("Routes 45 et 46 vers le sud.", "Routes 45 and 46 to the south.", ["Route 45", "Route 46"]),
        S("Routes 27 et 26 (Tohjo Falls) jusqu'à la Victory Road.", "Routes 27 and 26 (Tohjo Falls) to Victory Road.", ["Route 27", "Route 26", "Tohjo Falls"]),
        S("Victory Road : Silver t'attend (niv. 96 max).", "Victory Road: Silver is waiting (up to Lv 96).", ["Victory Road"]),
        S("Indigo Plateau : Will (95), Koga (96), Bruno (97), Karen (98), puis Lance (99).", "Indigo Plateau: Will (95), Koga (96), Bruno (97), Karen (98), then Lance (99).", ["Indigo Plateau"]),
      ] },
    { at: ["Mt. Silver", "Mt. Silver Summit", "Sinjoh Ruins"], boss: "Red", type: "Défi", where: "Mt. Silver", lv: 103, opt: true,
      txt: "Défi final : Red t'attend au sommet du Mt. Silver.", en: "Final challenge: Red is waiting at the top of Mt. Silver.", sub: [
        S("Red, au sommet du Mt. Silver (niv. 103 max).", "Red, at the top of Mt. Silver (up to Lv 103).", ["Mt. Silver"]),
        S("Cynthia t'attend aux Sinjoh Ruins.", "Cynthia waits at the Sinjoh Ruins.", ["Sinjoh Ruins"]),
        S("Hilbert et Hilda t'attendent à la Bell Tower d'Ecruteak (niv. 103).", "Hilbert and Hilda wait at Ecruteak's Bell Tower (Lv 103)."),
      ] },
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
  const [whole, setWhole] = useState(false);   // « Toute l'histoire »
  const [openSeg, setOpenSeg] = useState(null);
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
      <${SubList} step=${next} n=${g.step + 1} cur=${subAt(next, place)} />
      <div class="gprog"><i style=${`width:${(g.step / n) * 100}%`}></i></div>
    </div>

    <button class="gall" onClick=${() => setAll(!all)}>${all ? tr('Masquer les étapes', 'Hide the steps') : (jo ? tr(`Voir les ${n} étapes de Johto`, `See the ${n} Johto steps`) : tr(`Voir les ${n} étapes jusqu'au badge`, `See the ${n} steps to the badge`))} ${all ? '▴' : '▾'}</button>
    ${all && html`<ol class="gl">${S.steps.map((s, i) => html`<li key=${i} class=${i < g.step ? 'ok' : i === g.step ? 'cur' : ''}>
        <span class="dot">${i < g.step ? '✓' : i + 1}</span>
        <div><b>${jo ? `${s.where} · ${bossEn(s.boss)}` : s.at[0]}${s.opt ? html` <em>${tr('facultatif', 'optional')}</em>` : ''}</b><span>${txt(s)}</span>${i === g.step ? '' : html`<${SubList} step=${s} n=${i + 1} done=${i < g.step} />`}</div></li>`)}</ol>`}

    <button class="gall" onClick=${() => { setWhole(!whole); setOpenSeg(g.seg); }}>📖 ${whole ? tr('Masquer toute l\'histoire', 'Hide the whole story') : tr('Toute l\'histoire de BB2', 'The whole BB2 story')} ${whole ? '▴' : '▾'}</button>
    ${whole && html`<div class="gwhole">${STORY.map((T, si) => {
      const head = T.johto ? tr('Johto', 'Johto') : si === UNOVA_LAST ? tr('Ligue Pokémon · Iris', 'Pokémon League · Iris') : `${tr('Badge', 'Badge')} ${si + 1} · ${T.boss} (${ty(T.type)})`;
      const st = si < g.seg ? 'ok' : si === g.seg ? 'cur' : '';
      const open = openSeg === si;
      return html`<div key=${si} class=${`gseg ${st}`}>
        <button class="gsh" onClick=${() => setOpenSeg(open ? null : si)}><span>${si < g.seg ? '✓ ' : ''}${head}</span><small>${T.cap ? `${tr('niv. max', 'cap')} ${T.cap} · ` : ''}${T.steps.length} ${tr('étapes', 'steps')} ${open ? '▴' : '▾'}</small></button>
        ${open && html`<ol class="gl">${T.steps.map((s2, i) => {
          const ok = si < g.seg || (si === g.seg && i < g.step), cur = si === g.seg && i === g.step;
          return html`<li key=${i} class=${ok ? 'ok' : cur ? 'cur' : ''}><span class="dot">${ok ? '✓' : i + 1}</span>
            <div><b>${T.johto ? `${s2.where} · ${bossEn(s2.boss)}` : s2.at[0]}${s2.opt ? html` <em>${tr('facultatif', 'optional')}</em>` : ''}</b><span>${txt(s2)}</span>
            <${SubList} step=${s2} n=${i + 1} cur=${cur ? subAt(s2, place) : -1} done=${ok} /></div></li>`;
        })}</ol>`}
      </div>`;
    })}</div>`}

    ${jo ? html`<div class="gfoot">${tr('Johto de Boundless Black 2 : champions et niveaux (mode Normal) de la documentation officielle du hack, arènes dans l\'ordre de leurs niveaux (Chuck 82, Jasmine 83…). Johto n\'a pas de niveau max. Le guide avance avec les lieux où tu vas.', 'Boundless Black 2 Johto: order, leaders and levels (Normal mode) from the hack\'s official documentation. Johto has no level cap. The guide moves on with the places you visit.')}</div>`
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
.scx .gd .gsub{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:4px}
.scx .gd .gsub li{display:flex;gap:8px;font-size:12px;font-weight:600;color:#c8cde8;line-height:1.35}
.scx .gd .gsub .sn{flex:none;min-width:30px;font-size:11px;font-weight:900;color:#8c93c4}
.scx .gd .gsub li.ok{opacity:.5}.scx .gd .gsub li.ok .sn{color:#47e38a}
.scx .gd .gsub li.cur{color:#fff}.scx .gd .gsub li.cur .sn{color:#3be3ff}
.scx .gd .gnext .gsub{border-top:1px solid #3be3ff33;padding-top:8px}
.scx .gd .gwhole{display:flex;flex-direction:column;gap:6px}
.scx .gd .gseg{background:#141a40;border:1px solid #2c3672;border-radius:10px;padding:2px 10px}
.scx .gd .gseg.cur{border-color:#3be3ff88}.scx .gd .gseg.ok{opacity:.75}
.scx .gd .gsh{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;font:inherit;color:#e9ecff;background:none;border:0;padding:7px 0;cursor:pointer;text-align:left}
.scx .gd .gsh span{font-size:13px;font-weight:900}.scx .gd .gseg.cur .gsh span{color:#3be3ff}.scx .gd .gseg.ok .gsh span{color:#47e38a}
.scx .gd .gsh small{font-size:11px;white-space:nowrap}
.scx .gd .gj{font-size:12px;font-weight:900;color:#ff4fd8;background:#ff4fd81f;border-radius:999px;padding:2px 9px;vertical-align:middle}.scx .gd .gfoot b{color:#c8cde8}`;
