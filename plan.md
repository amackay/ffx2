# Plan (keep current)

Title: **Seven Bells North**. Bible: docs/design.md. Interfaces: docs/architecture.md. Scene plan: docs/outline.md (head writer).

## Phases
1. [x] Research, design bible, architecture, stubs, deploy workflow (09:32–09:55)
2. [x] Parallel build v1 (agents: spine, battle, art, audio, head writer) → playable prologue+ch1 live by 11:32
3. [x] Writers for ch2–5, camps, routes, endings (parallel, after outline.md lands)
4. [x] Integration: full playthrough test on 5 routes green; deploy
5. [x] Fresh-eyes playtests (agents), screenshot review, editing pass on script
6. [ ] Balance, bugs, polish; deeper routes/side content; art/audio/UI polish — until DEADLINE
7. [ ] README (live URL, how to play, contents, known issues), credits.md, final status

## Standing rules
- Commit+push at least every 30 min; `npm test` must pass before push once it exists.
- Only I run git. Agents own disjoint files.
- End every chat turn with one line: `date -u` + DEADLINE.

## Integration notes (for areas.js placement)
- ch0/1: flags bell1 (cald_bell), bell2 (fens_bell). fens_arrive trigger near start. Items given: copper_bell, tonic, honeycake, smokepot, bellsalt, draught.
- ch2: lan_npc1 Dace (look elder; place before archive exit), lan_npc2 Master Holloway (scholar), lan_npc3 Bram (innkeep). All after x>400. Items: lantern_shard, strong_tonic, draught, honeycake.
- ch3: stair_npc1 Brother Fenn (monk), stair_npc2 Shem (elder), stair_npc3 Brother Osk (monk). Items: quick_rope, bellsalt, strong_tonic.
- ch4: hush_npc1 trader "by the Abandoned Stall" after hush_edric; hush_npc2 (Hollow that almost speaks) ~x1600 before camp. ch5: mouth_npc1 behind the Last Market ~x2300. Flags bell5, bell6, bell7.
- Routes: files routes_<man>.js with night_/banter_/eve_/anchor_/epi_. All script written by 10:10; continuity editor agent running (creates tests/lint-script.mjs, docs/continuity.md).

## Current wave (13:00) — after rounds 1–4 shipped to main (HEAD 206831e, deploy green)
- spine: tests/shots.mjs contact-sheet tool + visual fixes (running)
- audio round 2: character themes theme_hal/jas/ilyas/lucan, final2, longer battle, measured mix (running)
- side-content writer: js/data/script/side.js — heart_<man>_1/2 (8), name_1..9 + names_roll, 3 wayside NPCs (running)
- NEXT: spine places side scenes (area objects need `if`, a 'spot' type), add 'side' to SCRIPT_FILES, call names_roll in last_bell; route scenes use theme_<man> music; second fresh-eyes playtest wave; README known issues.
- Workflow: work on branch claude/sharp-fermi-yds8fo (WIP backups via scratchpad/me/wip.sh); tested pushes to main via scratchpad/me/ship.sh (runs full suite + built-site route). Before final: `git checkout main` and fast-forward.
- Agent ids (resume via SendMessage): spine ac90b468f630ae178, battle a19dff3e78dfef763, art a5cfb6d5813cde087, audio a127a4c35c8940eb6, script editor a577f6215d1e42df8, side writer ac2192c44234ffed5.
