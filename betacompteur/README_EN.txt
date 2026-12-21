SHINY COUNTER v1.8 - Pokemon Gen 4 and 5: Platinum, HGSS, Black/White 1 and 2, Boundless Black 2 (melonDS, DeSmuME, Souldew)
==================================================================================

NEW (v1.8): Gen 4 now counts by itself too: Diamond, Pearl, Platinum, HeartGold,
SoulSilver and their hacks (Renegade Platinum...). The counter finds the generation
by itself. (Where to find and the Guide stay Gen 5.)

NEW (v1.7): LinkCable and RetroArch are detected like melonDS and DeSmuME.
Another emulator? Right-click (or ⚙) > "My emulator is not detected":
pick it in the list of open programs and the counter reads it too.

NEW (v1.6): the same buttons as the Souldew counter (except the Guide):
History, Where to find (each route's Pokemon, read from YOUR ROM, even
randomized), Teams (Coup Critique) and ⚙ (settings).

NEW (v1.5): the Guide button is replaced by TEAMS (Coup Critique).
Type a Pokemon (e.g. Greninja / Amphinobi): competitive teams from
coupcritique.fr show up; double-click = the full sheet (items, abilities,
natures, EVs, moves) with "Copy for Showdown" and "Open on Coup Critique".
Needs internet.

Made by tullipine-bit - (c) 2026 tullipine-bit - github.com/tullipine-bit/CompteurShiny

ENGLISH: right-click the window > "Language: English". (Clic droit > "Langue : Francais" pour revenir.)

INSTALL
  1. Unzip this folder anywhere (e.g. Documents\CompteurShiny).
  2. Start melonDS, DeSmuME or Souldew and load your game.
  3. Double-click CompteurShiny.exe. Nothing else to install.
     If Windows shows "Windows protected your PC": "More info" then "Run anyway".
  4. Bottom of the window: "Watching your game" in green = ready.

EVERYTHING IS AUTOMATIC
  - every wild Pokemon you BATTLE is counted (never trainers, never your own Pokemon,
    never the ones only visible on the map with the Overworld Encounters patch);
  - several melonDS windows at once are all watched;
  - your hunt is guessed after 3 encounters of the same species (or the Choose button);
  - ENCOUNTERS / CHAIN / SHINIES FOUND, time, encounters per hour, phases;
  - shiny: golden banner, sound, Windows notification. The shiny check is the game's
    exact rule: no false shinies. The odds (right-click, 1/171 with the Shiny Charm by
    default) are only used for the estimates.

BUTTONS
  Choose       list of all Pokemon to set your hunt
  Pokedex      all Pokemon, star = shiny found or already in your game
  My shinies   gallery with picture and encounter count (right-click = delete)
  History      the last 50 encounters counted
  Where to find  pick your ROM (.nds) once: each Pokemon and where it appears, route by
               route (method, levels, %), or each place and its Pokemon. Works with
               randomized games. Double-click or "Hunt this Pokemon" = hunt it. The ROM
               is only read, never changed.
  Sound        mute / unmute the shiny sound
  No spoil     the shiny is announced only after 8 s, once the game shows it
  ⚙            settings: language, shiny odds, pause, sound, back up / restore (= right-click)
  Mini         small window (double-click the window too)
  Teams        teams from coupcritique.fr: search a Pokemon (your hunted Pokemon is
               filled in), pick the generation, double-click a team = its sheet.
               "Copy for Showdown" puts the team in your clipboard.
  -1 / +1      under ENCOUNTERS and CHAIN: fix the current hunt by hand
  ENCOUNTERS card (click): history of the last 50 encounters

SHORTCUTS (even in game)
  Ctrl+F11  pause / resume
  Ctrl+F12  mini mode

BACK UP YOUR NUMBERS
  Right-click > "Back up my numbers" / "Restore a backup".

FILES
  compteur_shiny.txt      your numbers (keep it to lose nothing)
  compteur_shiny_noms.txt names you gave to the hack's Pokemon
  images\                 pictures downloaded once
  shiny.wav (optional)    your own shiny sound

Your game file and your save are never modified.
CREDITS
  Teams: data from coupcritique.fr (thanks to their authors; each sheet links back to the site).
  JSON reading: cJSON (c) Dave Gamble and contributors, MIT license.
