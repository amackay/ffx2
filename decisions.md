# Decisions (big calls, newest first)

- **Pushing to main directly.** The brief requires HEAD on main and Pages deploys from main; session branch `claude/sharp-fermi-yds8fo` is kept in sync as a mirror.
- **Parallel build by five Opus agents with file ownership** (spine/engine+UI, battle+data, art, audio, head writer), integrated and judged by me. Interfaces fixed in docs/architecture.md.
- **Presentation: side-on road + layered vector illustration**, not tile-based pixel art. Code-drawn vector landscapes and portraits can look genuinely good in a day; the linear "road" also fits a pilgrimage.
- **No build step, no dependencies.** Plain ES modules; Canvas for the stage, DOM for text/controls. Playwright (dev only, preinstalled) for tests.
- **Original IP: "Seven Bells North".** The Hush (a forgetting), the Order of Bells, the Toll. Keeps FFX's *pleasures* (visible turn queue, free swaps, role matchups, limit moves, skill board, linear pilgrimage with a lie, plot-tied romance) with none of its content. Deliberately no water-world, summons, dream city, monster-father or sports minigame.
- **Core theme: love = being known.** The sacrifice isn't death but being forgotten; the romance route partner literally anchors the hero's name in the finale. Every route ends alive and hopeful (no bury-your-gays); the no-romance "Companions" route is a full ending.
- **Four love interests + protagonist, all adult men**: Hal (warden), Jas (smuggler), Ilyas (archivist), Lucan (rival chorister). Fixed-name protagonist Orrin so the writing can be specific.
- **"Better" list** from research: skippable scenes, backlog, autosave, visible (not random) encounters, battle speed + auto, short optional puzzle instead of trials, no minigame gates, no grind.
- **Main stays green:** only commits that pass the full suite are pushed to `main` (which deploys). Untested work-in-progress is pushed to the session branch `claude/sharp-fermi-yds8fo` as a backup.
- **Originality review (playtester flagged FFX-like structure).** Kept: the genre mechanics the brief explicitly asked for (visible turn queue, free swaps, role-vs-enemy matchups, limit gauges, a node board, a linear road with a lie at its heart) — mechanics and genre structure, not anyone's IP. Changed/avoided: no shared names, creatures, places, imagery or lines; subtitle no longer says "pilgrimage"; the hero does not fade away (he is anchored and stays); the sacrifice is being forgotten, not dying; Hollows are stilled, never slain, and come home.

## Difficulty modes (18:55 Nov 30)
Two playtests disagreed: a hands-on phone player lost the Fen-Warden ten times; a scripted desktop player never came close to losing a boss. Rather than pick one audience, the game gets three settings — Gentle, Standard, Stern — offered once at New Game and changeable any time. Standard bosses are tuned so that ignoring matchups is dangerous and using them wins comfortably; the "bells' favour" retry after two defeats stays on every setting.
