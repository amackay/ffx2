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

## Current state (21:45 Nov 30) — main at 72b986c or later, deploy green
Done since 13:00: side content placed, CGs (31), Keepsakes, skip-read, phone pass, difficulty modes (gentle/standard/stern) + bells' favour retry, boss matchup mechanics + `lead`, First Ringer normalised, telegraph markers, equip-on-buy, per-man hearts, route lock shows all four, heart_*_3 ×4, morning_* ×5 with `morning` track, Safari/Firefox compat audit + compat lint, battle-view regression suite, keyboard-complete menus, early economy. Three playtest waves done (pt1–pt7).
Test suite: `npm test` = 10 suites (lint, compat lint, unit, ui, battle-view, 5 routes). Driver retries boss defeats (fails at 3), prints defeats per route.
- Running: battle (undefined/NaN text guard in tests), spine (phone road party cropping, toast placement).
- NEXT ideas, in priority order: another fresh-eyes wave on the latest build (a hands-on Fen-Warden on Standard has still not been done by a playtester; phone "ring the bell open"; skip-read in real play); balance check of casual policy; more side content only if playtests ask; art polish (heart3_ilyas CG is dark-on-dark); README/credits final check; at DEADLINE: `git checkout main`, fast-forward, `npm test`, `git status`, `date -u`.
- Workflow: work on branch claude/sharp-fermi-yds8fo (WIP backups via scratchpad/me/wip.sh); tested pushes to main via scratchpad/me/ship.sh (full suite + built-site route; refuses if the tree changed during tests).
- Agent ids (resume via SendMessage): spine ac90b468f630ae178, battle a19dff3e78dfef763, art a5cfb6d5813cde087, audio a127a4c35c8940eb6, script editor a577f6215d1e42df8, side writer ac2192c44234ffed5.
