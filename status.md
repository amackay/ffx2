# Status (newest first)

START:    Mon Nov 30 09:32:15 UTC 2026
DEADLINE: Tue Dec  1 09:32:15 UTC 2026

## Log
- 18:55 — Desktop playtest (pt4, Hal route to ch5) in. Round 8 dispatched: battle (difficulty modes, boss `lead` man, victory panel, tooltips), spine (equip-on-buy, title overlap, difficulty UI, per-man heart tint, route-lock shows all four, staging sweep), writer (heart_*_3 ×4, morning_* ×5), art (backdrop perf, eve_jas, portrait CG framing). TODO after: place new hearts in areas.js, wire morning_* calls, art gesture CGs + Hal's hammer.
- 18:49 — Shipped phone pass to main (c8baaf4), all 8 suites green: portrait battle foe bar/cards, text floor, 44px targets, choice guard 650ms, held route-lock card (`hold:true`), scene perf (camp4 frame 1423→68 ms at 4x CPU), loading splash, boss balance + "bells' favour" retry after two defeats. Battle sim has `--manual` policy. Waiting on pt4 desktop report for writing direction.
- 18:25 — Phone playtest (pt5) report in: no blockers. Dispatched fixes: UI/spine (choice mis-taps, route-lock card hold, SE text floor, touch targets, Carillon clipping, camp-4 staging, idle redraw perf, loading splash) and battle (portrait layout, dropped taps, touch preview, Fen-Warden balance + favour retry). Desktop playtest (pt4) still running.
- 16:17 — Shipped Keepsakes build to main (2ef9419); deploy run green.
- 15:55 Round 6 running: spine (meta-save, Keepsakes gallery/jukebox/endings, skip-read-text, ending pips), art (distinct eve CGs, vigil/bell_open polish, epi_<man> CGs — script editor must add {cg:"epi_X"} cues after).

- 15:50 Shipped to main: CG illustrations (kiss/eve per man, vigil, bell_open, chair), sit/kneel staging, side content placed (8 heart scenes, 9 lost names + names_roll, 3 wayside NPCs), character themes scored into script. Second playtest wave running (full-route desktop pt4, phone regression pt5).
- 14:50 Shipped to main (1f59cf5): side content script, character themes, battle round 4. Contact sheets reviewed (tests/shots.mjs). Round 5 running: art (js/art/cg.js CGs kiss_*/eve_*/vigil/bell_open/chair, sit/kneel poses, trace/heart props, wisp artifact), spine (place hearts/names/NPCs with `if`, {cg} {pose} {close} commands, completionist test run), battle (exit cleanup, phone hero spacing). THEN: script editor inserts {cg}/{pose} cues; second playtest wave.
- 12:35 Story playtest in (writing praised; continuity + pacing + repetition findings). Round 4 dispatched: script editor (continuity, repetition across routes, more Lucan, new backdrops), battle (final boss -40% HP, hollow packs, Ossian lines, "stilled"), art (7 story backdrops, edric_whole), spine (hushed readability, chimes reminder, personal credits, subtitle).
- 12:20 Desktop playtest in. Round 3 dispatched: spine (scene staging with figures+campfire, back-travel, run, spacing, pause panel, carillon layout, puzzle labels, playtime), battle (invisible swap-in, negative-radius crash, swap HP, hint gating, boss pacing, armor-broken visibility), art (regional camp backdrops, radius clamps, hands, per-man height, adult proportions, NPC variants). Story playtest still running.
- 12:16 Round-2 fixes (engine + battle) shipped to main, deploy green with cache-busting build (tools/build-site.sh). Suite: lint, 18 unit, ui tests, 5 routes (~2 min) + built-site route check in ship script. Waiting on desktop + story playtests. Art todo: road figure heads read a bit boyish (Orrin).
- 11:12 Code review + phone playtest in; 3 blockers fixed and pushed (touch softlock in scripted battles, skippable route lock, Mouth shop). Spine + battle agents on round-2 fix lists. Desktop + story playtests still running. Script todo: hush_arrive needs a neutral/Hal option.
- 10:36 **v1 complete**: title→credits on all 5 routes; `npm test` green (lint + 16 unit + 5 headless-browser playthroughs). Deployed. Next: fresh-eyes playtests, polish.
- 10:15 All script written (ch0-5, camps, 5 routes) and continuity-edited; audio done; spine, battle, art agents still running. Playthrough test reaches ch5.
- 09:55 Five build agents launched (spine, battle, art, audio, head writer). Push access fixed by user at ~09:38.
- 09:32 START. Clock recorded. Beginning research + scaffolding.
