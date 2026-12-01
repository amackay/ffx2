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

## Current state (03:20 Dec 1) — main at 58a498f or later, deploy green
Test suite: `npm test` = 11 suites (lint, compat lint, unit, ui, battle-view, battle-load-retry, 5 routes). Driver retries boss defeats (fails at 3). Rounds 1–13 shipped; five playtest waves + code review done (see status.md).
Since 21:45: all-male cast pass (Hal's father Maren), finale staging + costumes + ending cards, boss fairness (wind-up windows, Open Peal killing blow), module-load retry, checkpoints after bosses, key-repeat guard, Keepsakes viewer, eve/morning settings, Ossian's letter, Lucan chestnut scene, fresh line edits.
- Running: pt13 new-player hour; originality/brief audit. Act on their findings (bugs first), then keep polishing.
- Tools: tests/make-saves.mjs (checkpoint saves → scratchpad/saves), tests/saves-README.md, tests/shots.mjs <route> <dir> [--phone] (contact sheets through credits). ONE browser job at a time (container restarts under load).
- Workflow: branch claude/sharp-fermi-yds8fo; WIP backups by plain commit+push to the session branch; tested pushes to main via scratchpad/me/ship.sh "msg" (full suite + built-site route; refuses if tree changed). If the scratchpad is lost: ship = `node tests/run-all.mjs` && `bash tools/build-site.sh <dir> x && SBN_ROOT=<dir> node tests/playthrough.mjs none` then commit and `git push origin HEAD:main HEAD:claude/sharp-fermi-yds8fo`.
- AT DEADLINE (09:32:15 UTC): final README/credits check; `git checkout main && git merge --ff-only claude/sharp-fermi-yds8fo` (or reset main to the tested HEAD), `npm test`, `git status`, `git push origin main`, `date -u` — all shown in chat.
- Agent ids (resume via SendMessage): spine ac90b468f630ae178, battle a19dff3e78dfef763, art a5cfb6d5813cde087, audio a127a4c35c8940eb6, script editor a577f6215d1e42df8, side writer ac2192c44234ffed5.
