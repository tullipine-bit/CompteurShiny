# ✨ Compteur Shiny

**Créé par [tullipine-bit](https://github.com/tullipine-bit)** · © 2026 tullipine-bit · 🇬🇧 [English below](#-english)

[![Téléchargements](https://img.shields.io/github/downloads/tullipine-bit/CompteurShiny/total?label=t%C3%A9l%C3%A9chargements&color=ffd447&style=for-the-badge)](https://github.com/tullipine-bit/CompteurShiny/releases) [![Version](https://img.shields.io/github/v/release/tullipine-bit/CompteurShiny?label=version&color=3be3ff&style=for-the-badge)](https://github.com/tullipine-bit/CompteurShiny/releases/latest)


Un compteur de shinies **100 % automatique** pour les Pokémon DS de **4ᵉ et 5ᵉ génération** (Diamant, Perle, Platine, HeartGold, SoulSilver, Noir/Blanc 1 et 2) et leurs hacks comme **Boundless Black 2** ou Renegade Platinum : il reconnaît chaque Pokémon sauvage combattu, devine ta chasse, compte la chaîne et te prévient dès qu'un shiny apparaît.

Il existe en deux versions sur PC, plus une version téléphone :

> 📱 **Sur téléphone** (DraStic, melonDS, RetroArch… Android et iPhone) : **[tullipine-bit.github.io/CompteurShiny/telephone](https://tullipine-bit.github.io/CompteurShiny/telephone/)**. Compteur **à la main** (+1 / −1, Shiny trouvé !), Pokédex et shinies lus dans ta sauvegarde, Où trouver lu dans ta ROM, Équipes Coup Critique, historique, réglages. Ouvre le lien puis « Ajouter à l'écran d'accueil ». Tout reste sur le téléphone ; ça marche aussi sans internet.

| | **BetaCompteur** (programme Windows) | **Compteur intégré à Souldew** |
|---|---|---|
| Pour qui | melonDS, DeSmuME, LinkCable, RetroArch, Souldew (+ tout autre émulateur choisi dans ⚙) | Souldew 3.3.2 |
| Rencontres, chaîne, shinies, phases | ✅ | ✅ |
| Alerte (bannière, son, notification), No spoil | ✅ | ✅ |
| Choisir sa chasse, Pokédex, Mes shinies | ✅ | ✅ |
| Boutons −1 / +1, historique, sauvegarde des chiffres | ✅ | ✅ |
| Plusieurs fenêtres d'émulateur en même temps | ✅ | — |
| Guide de l'aventure | — | ✅ en direct |
| Pokémon de la zone (avec % d'apparition) | — | ✅ |
| **Où trouver** : chaque Pokémon, route par route (même randomisé) | ✅ (choisis ta ROM `.nds`) | ✅ |
| **Équipes** de Coup Critique (recherche, fiches, copie Showdown) | ✅ | ✅ |
| Onglets à baisser / fermer | — | ✅ |

## Télécharger

Les fichiers sont aussi sur la page [Releases](https://github.com/tullipine-bit/CompteurShiny/releases/latest).


- **BetaCompteur** : [**BetaCompteur.zip**](https://github.com/tullipine-bit/CompteurShiny/releases/latest/download/BetaCompteur.zip) — extraire, puis lancer `CompteurShiny.exe`. Rien à installer.
- **Version Souldew** : [**CompteurShiny-Souldew.zip**](https://github.com/tullipine-bit/CompteurShiny/releases/latest/download/CompteurShiny-Souldew.zip) — fermer Souldew, extraire, lancer `INSTALLER.bat`. `DESINSTALLER.bat` remet Souldew comme avant.

Windows peut afficher « Windows a protégé votre ordinateur » (programme non signé) : **Informations complémentaires** → **Exécuter quand même**.

## Tutoriel

![Le compteur pendant une chasse](docs/images/compteur.webp)

1. **Lancer** – melonDS / DeSmuME : ouvre ta partie puis `CompteurShiny.exe`. Souldew : `INSTALLER.bat` une fois, puis ouvre Souldew. « Surveillance active » en vert = prêt. (Clic droit → « S'ouvrir tout seul avec mes jeux ».)
2. **Choisir la chasse** – automatique après 3 rencontres du même Pokémon, ou bouton **Choisir** (recherche par nom / n°). Dans Souldew, le filtre **Cette zone** montre les Pokémon de l'endroit avec leur % d'apparition.
3. **Chasser** – chaque combat sauvage compte (jamais les dresseurs ni tes Pokémon). La barre donne tes chances d'avoir déjà vu le shiny. **−1 / +1** pour corriger, **Historique** pour les 50 dernières rencontres. Raccourcis (programme Windows) : `Ctrl+F11` pause, `Ctrl+F12` mini.
4. **Le shiny** – bannière, son, notification (**No spoil** : 8 s de délai). Autre espèce = **phase**, la chaîne continue. Tout est gardé dans **Mes shinies**.
5. **La collection** – **Pokédex** (étoile = déjà eu en shiny) et son onglet **★ Mes shinies** (numéro, rencontres, date, « dans ma partie »).
6. **Le Guide** – prochain badge, niveau max et étape à faire. Souldew : en direct. Programme Windows : choisis ta sauvegarde `.sav` (mise à jour à chaque sauvegarde en jeu).
7. **Où trouver** (Souldew et BetaCompteur, qui te demande ta ROM `.nds` une fois) – *Par Pokémon* : tous les lieux où il vit (méthode, niveaux, %), bouton 🎯 Chasser. *Par lieu* : tous les Pokémon d'une route. C'est lu dans **ta** ROM : si ton jeu est randomisé, ce sont **tes** Pokémon, même sur les routes pas encore visitées.
8. **Équipes** (Souldew et BetaCompteur) – cherche un Pokémon (ex. *Amphinobi*) parmi les équipes de [Coup Critique](https://www.coupcritique.fr), clique pour voir la fiche (objets, talents, EVs, attaques) et **📋 Copier pour Showdown**. Internet nécessaire.
9. **Les onglets** – chaque onglet a une barre : **▴ Baisser** pour le replier, **✕** pour le fermer.
10. **Garder ses chiffres** – clic droit → *Sauvegarder mes chiffres* (programme), bouton ⚙ → 💾 (Souldew, avant chaque mise à jour).

| Choisir (Cette zone) | Mes shinies | Guide |
|---|---|---|
| ![Choisir](docs/images/zone.webp) | ![Mes shinies](docs/images/galerie.webp) | ![Guide](docs/images/guide.webp) |

| Où trouver (par Pokémon) | Où trouver (par lieu) | Équipes (Coup Critique) |
|---|---|---|
| ![Où trouver](docs/images/ou-trouver.webp) | ![Par lieu](docs/images/ou-trouver-lieu.webp) | ![Équipes](docs/images/equipe-fiche.webp) |

Le site avec le tutoriel illustré : **https://tullipine-bit.github.io/CompteurShiny/**

## Comment ça marche

- Le compteur lit la mémoire de l'émulateur : il ne modifie **jamais** la ROM ni la sauvegarde.
- Un Pokémon est **shiny** selon la règle exacte du jeu (valeur shiny < 8, vérifiée dans le code ARM9 de Black 2 et de Boundless). Le taux affiché (1 sur 171 avec le Charme Chroma, réglable) ne sert qu'aux estimations.
- Les Pokémon des dresseurs et tes propres Pokémon (ils ont une date de capture) ne comptent jamais.
- Le **Guide** suit l'histoire de Black 2, que Boundless garde. Il lit tes badges et ton lieu (en direct dans Souldew, dans la sauvegarde `.sav` pour BetaCompteur). À Johto, il suit **l'histoire de Johto de Boundless Black 2** (documentation officielle du hack) : Chuck à Cianwood, Jasmine à Olivine City, Morty, Falkner, Bugsy, Whitney, Pryce, Clair, puis Lance et Red, avec la Team Flare et la Team Rocket. Il montre le niveau de l'as de chaque adversaire et avance avec les lieux visités. Chaque étape a ses **sous-étapes** (3.1, 3.2…), et le bouton **📖 Toute l'histoire de BB2** déroule toute l'aventure, badge par badge, jusqu'à Red.

## Contenu du dépôt

```
betacompteur/   code source du programme Windows (C, Win32) – ./build.sh compile avec mingw-w64
souldew/        les fichiers ajoutés / modifiés dans Souldew 3.3.2 + INSTALLER.bat / DESINSTALLER.bat
docs/           le site (GitHub Pages) et les téléchargements
```

### Compiler BetaCompteur

Depuis Linux (ou WSL) avec `mingw-w64` :

```sh
cd betacompteur
./build.sh
```

### Le module Souldew

`souldew/fichiers/` reprend l'arborescence de Souldew (`resources/app`) :

- `web/lib/shinycounter.mjs` : le compteur (nouveau) ;
- `web/lib/shinyguide.mjs` : le guide de l'aventure (nouveau) ;
- `web/lib/shinywhere.mjs` : l'onglet « Où trouver », lu dans les tables de rencontres de la ROM (nouveau) ;
- `web/lib/ccteams.mjs` : l'onglet « Équipes » (Coup Critique) (nouveau) ; `server/app.mjs` : deux routes `/api/cc/…` qui interrogent coupcritique.fr (cache de 10 minutes) ;
- `web/views/play.mjs`, `web/views/location.mjs`, `shared/live/romloc.mjs`, `shared/live/parse.mjs`, `server/lib/romloc.mjs` : les petites modifications pour brancher le compteur (marquées « ajout compteur shiny »).

Une mise à jour de Souldew efface ces fichiers : il suffit de relancer `INSTALLER.bat` si la nouvelle version est compatible.

---

## 🇬🇧 English

**Shiny Counter** — a fully automatic shiny counter for **Gen 4 and Gen 5 DS Pokémon games** (Diamond, Pearl, Platinum, HeartGold, SoulSilver, Black/White 1 and 2) and their hacks like **Boundless Black 2** or Renegade Platinum, by tullipine-bit.

- 📱 **Phone version** (any emulator, Android and iPhone): **[tullipine-bit.github.io/CompteurShiny/telephone](https://tullipine-bit.github.io/CompteurShiny/telephone/)** – manual counter, Pokédex and shinies read from your save, Where to find read from your ROM, Coup Critique teams, history, settings. Add it to your home screen; works offline.
- Counts every **wild battle** by itself (never trainers, never your own Pokémon), with encounters, chain, phases, time, encounters/hour and an odds bar.
- Shiny alert: banner, sound, Windows notification, "No spoil" mode. Uses the game's exact shiny rule: no false shinies.
- Pokédex with a ★ My shinies tab, shiny gallery, history, −1 / +1 buttons, backup / restore of your numbers.
- **Adventure guide**: next badge, level cap and next story step, for Unova and Boundless Black 2's own Johto story (each opponent's ace level), with sub-steps (3.1, 3.2…) and a whole-story view (Souldew).
- **Where to find** (Souldew and BetaCompteur, which asks for your `.nds` ROM once): every wild Pokémon of *your* ROM, route by route — randomized games included.
- **Teams** (Souldew and BetaCompteur): search the strategy teams of [Coup Critique](https://www.coupcritique.fr), open a team sheet, copy it for Showdown.
- Every tab can be folded (▴) or closed (✕).
- **Interface in English or French**: right-click the window → "Language: English" (Windows app), or the **EN** button at the top of the counter (Souldew).

**Downloads:** [BetaCompteur.zip](https://github.com/tullipine-bit/CompteurShiny/releases/latest/download/BetaCompteur.zip) (Windows app for melonDS / DeSmuME) · [CompteurShiny-Souldew.zip](https://github.com/tullipine-bit/CompteurShiny/releases/latest/download/CompteurShiny-Souldew.zip) (built into Souldew 3.3.2) · each zip has a `README_EN.txt`.

**Website + illustrated tutorial in English:** https://tullipine-bit.github.io/CompteurShiny/en/

It never modifies your game or your save. GPL-3.0 license.

---

## Auteur et licence

Les équipes de l'onglet **Équipes** appartiennent à leurs auteurs et à [Coup Critique](https://www.coupcritique.fr) : chaque fiche renvoie vers sa page d'origine.


Compteur Shiny a été créé par **tullipine-bit**. © 2026 tullipine-bit.

[GPL-3.0](LICENSE), comme [Souldew](https://github.com/souldewapp/souldew), dont le module reprend et modifie des fichiers.

Pokémon et les noms associés appartiennent à Nintendo, Game Freak et The Pokémon Company. Ce projet n'est pas affilié à eux. Aucune ROM n'est fournie.
