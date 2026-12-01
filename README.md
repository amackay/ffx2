# Seven Bells North

**Play it: https://amackay.github.io/ffx2/**

An original browser JRPG, made in a day as a gift. The brief was one line: *"Final Fantasy X, but better and gayer."*
So: a doomed pilgrimage with a lie at its heart, turn-queue battles, and a road walked by five men, four of whom you can fall in love with. Every character is a man, and all of them are adults. Everything here is original: world, story, characters, art, music.

## The story
Every thirty years the Hush comes down the Bell Road: a grey quiet that eats sound, then memory, then people. The Order of Bells answers by sending one man north to ring the seven great bells. He does not come home. This year it is Orrin Vael, twenty-six, a journeyman bell-founder with nobody to miss him. He does not walk alone for long.

- **Hal**, the Warden sworn to deliver him. Huge, devout, cannot lie.
- **Jas**, a barge-folk smuggler who flirts as armour.
- **Ilyas**, a defrocked archivist who forgets to eat.
- **Lucan**, the chorister who trained his whole life to be chosen, and wasn't.

## How to play
- **Keyboard:** ←/→ or A/D to walk, Enter/Space/↑ to talk and advance, Esc for the menu. In battle: arrows + Enter, Esc to go back.
- **Mouse / touch:** click or tap anywhere on the road to walk there; tap prompts, buttons and enemies. Hold the on-screen arrows to walk.
- **Scenes:** tap to advance. *Fast* fast-forwards, *Skip scene* jumps to the next choice, *Log* shows what was said.
- **Battles:** the strip at the top is the turn order, and it previews how each action changes it. Swap men in and out freely. Match the man to the foe: Hal breaks **armored**, Jas pins **swift**, Ilyas cracks **warded**, Lucan drops **airborne**, and only Orrin's tones bite **hollow** things. *Auto* and speed toggles are top right. Bosses warn before their big blows (⚠) and say which of your men still act before it lands: guard, or let Hal stand before the line.
- **Difficulty:** Gentle, Standard or Stern, asked once at the start and changeable any time in Settings. Lose the same fight twice and you are offered a retry with *the bells' favour*.
- **The Carillon** (in the menu) is where you spend Chimes from level-ups. Spend them, or press *Let the bells choose*.
- **Camps** are where you choose who to sit with. A choice marked with a heart builds a bond. The fourth camp decides the route, and says so.
- The game autosaves as you travel, at save-bells (which also rest the party) and after every boss; there are three manual slots in the menu. Saves live in your browser's localStorage.

## What is in the game
- A complete story in a prologue and five chapters, title to credits: about two to three hours.
- Five endings: a romance route for each of Hal, Jas, Ilyas and Lucan, and a Companions route that is its own full ending.
- Turn-queue battles: the order of turns is always visible and previews how each action changes it. Free swaps, enemy tags, Resonance moves and route Duets; 17 kinds of foe and six bosses, three difficulty settings.
- No random encounters: foes stand on the road where you can see them. Optional echoes if you want to train.
- A short, skippable bell-ringing puzzle at each shrine.
- Optional side content: three "quiet word" scenes with each man as your bond grows, nine *lost names* to find by the roadside (they come home in the ending), wayside characters, a letter from the Precentor, shops and gear.
- Thirty-two illustrated moments: each route's first kiss, morning after, last night and epilogue, the finale, and a handful of gestures along the road.
- **Keepsakes** on the title screen after your first ending: a gallery of illustrations you have seen, a jukebox, and the endings you have reached. New Game can then skip text you have already read.
- All art drawn in code (Canvas 2D); all music and sound synthesised live (WebAudio): 22 tracks built on one seven-note bell motif, including a theme for each man.
- No dependencies, no build step, no backend.

## Development
```
python3 -m http.server 8080     # then open http://localhost:8080/
npm test                        # 11 suites: script and compatibility lints, engine unit tests, UI and battle-view checks, and a headless-browser playthrough of all five routes
SBN_PARALLEL=1 npm test         # the same, one browser at a time (slower, gentler on small machines)
```
`npm test` needs Playwright available to Node (dev only). Deployment: `.github/workflows/deploy.yml` publishes to GitHub Pages on every push to `main`.
Playtest helpers: `tests/make-saves.mjs` writes checkpoint saves for every route (see `tests/saves-README.md`); `tests/shots.mjs <route> <dir> [--phone]` plays a route and writes contact sheets.
See `docs/` for the design bible, architecture, outline, research memo; `decisions.md` for the big calls; `credits.md` for credits.

## Known issues
- Built and tested in headless Chromium only. Safari and Firefox have had a careful code audit (and a lint that guards it), but nobody has yet played on a real Safari, Firefox or phone. Expected to work on Safari 15+, Firefox 78+, Chrome/Edge 88+.
- On an iPhone with the ring/silent switch set to silent, the game is silent too (iOS's rule for web audio). Flip the switch for music.
- iOS lets you pinch-zoom the page even though the game asks it not to.
- On Firefox and Safari before 16, the Carillon's three strands lose their row alignment (cosmetic).
- Older iPads may stutter briefly when a new backdrop is first drawn.
- If the browser blocks storage (private browsing), the game runs but cannot save, and says so on the title screen.
- Nobody has listened to the music with human ears: it was composed and balanced by measurement.
- After the credits, *Continue* returns to the door of the Last Bell and lets you watch the ending again; use *New Game* (with *Skip what I've already read*) to walk another route.
- All playtesting was done by automated agents driving a headless browser, by hand-like input and by script. No person has played it yet. You are the first.
