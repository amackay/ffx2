# SEVEN BELLS NORTH — design bible

An original browser JRPG. Brief: "FFX, but better and gayer." We take the *pleasures* named in
docs/research.md (visible turn queue, free swaps, role-vs-enemy matchups, limit moves, a skill board,
a linear pilgrimage with a lie at its heart, a romance tied to the plot) and build our own world.
**Nothing from Square Enix: no names, places, creatures, plot beats, music or lookalikes.**
No water-world, no summoned beasts, no dream city, no monster-father, no sports minigame.

## Premise
The land of **Aurel** runs north along one old road. Every thirty years **the Hush** comes down that
road: a grey quiet in which sound dies first, then memory, then people (who become **Hollows** —
things that have forgotten what they were). The **Order of Bells** answers it by sending one man, the
**Toll**, north along the **Bell Road** to ring the seven great bells in turn. When the Seventh — the
Last Bell, at the Mouth of the world — is rung, the Hush withdraws for a generation. The Toll does not
come home. The Order teaches that he "becomes the note": a holy death.

**The lie.** The Toll does not die. Ringing the Last Bell feeds the Hush one whole man: everyone who
ever knew him forgets him — name, face, the shape he left. That is why no Toll's name is recorded
("the Nameless"), and why every family in Aurel has an empty chair nobody can explain. The first
Precentor rang the Last Bell centuries ago, on purpose, to make a grieving country forget the dead of the Grey Summer (a fever that took every third man in one season).
The Hush is that forgetting, grown hungry; it returns each generation for more. The bells don't drive
it back. They are its dinner bell.

**The answer.** The Last Bell can be rung *open* instead of shut: the note is held, not ended, and
everything forgotten comes back — every grief, and every Nameless man's name. To hold the note without
being unmade, the ringer must be **known**: someone must hold his name while the Hush pulls at it.
That is the romance mechanic made literal. Love = being known and remembered.

Tone: sincere, warm, wry. Melancholy with jokes in it. Men being tender with each other without
apology. Nobody is punished for being gay; in Aurel nobody thinks it worth remarking. **No bury-your-gays:
every route ends alive and hopeful.**

## Cast (all adult men)
Player character — **Orrin Vael**, 26. Journeyman bell-founder from Caldmere (apprenticed to Tam, finished years ago); hands scarred from
casting. Chosen as Toll by lot (he suspects, rightly, the lot was fixed: he has no family to miss him).
Dry, observant, kinder than he lets on, afraid of being nobody. Battle: **Tones** — bell-magic:
support, and the only clean damage against Hollows; learns a **Peal** (big strike) at each bell.

Love interests / party:
1. **Haldane "Hal" Brandt**, 34 — Warden of the Order, sworn to deliver the Toll north. Huge, quiet,
   devout, gentle with animals, terrible at lying. Carries a war-hammer and thirty years of obedience.
   His elder brother was the last Toll; Hal cannot remember having a brother, only that he hates an
   empty chair at his father's table. Arc: obedience → conscience. Romance: slow burn, guilt, devotion.
   Battle: **vanguard** — tank, Cover, hammer breaks **armored** foes.
2. **Jasko "Jas" Marrow**, 27 — barge-folk smuggler and road guide. Quick, vain, funny, flirts as
   armour. The barge-folk keep **name-ledgers** (they write everyone down; they distrust bells) — Jas
   has a ledger page with a name on it he can't place. Arc: running → staying. Romance: banter that
   turns sincere when he stops joking. Battle: **knives** — fastest, never misses **swift** foes,
   steals, delays enemy turns.
3. **Ilyas Venn**, 30 — archivist of Lanthorn, defrocked for asking what the bells are *for*.
   Precise, sarcastic, spectacles, ink on his cuffs, forgets to eat. Arc: needing to be right →
   letting himself be cared for. Romance: intellectual sparring, then startling softness.
   Battle: **mage** — flame/frost/storm, cracks **warded** foes.
4. **Lucan Ashby**, 27 — First Voice of the Highchoir and its best archer; he trained all his life to
   be the Toll and was passed over for a journeyman founder. Proud, beautiful, lonely, carries secret orders
   to take the rope if Orrin falters. Arc: wanting to be chosen → choosing. Romance: rivals to lovers.
   Battle: **archer-chorister** — healing hymns, bow drops **airborne** foes.

Antagonist — **Precentor Ossian Maudlin**, 60s, head of the Order. Gentle, grandfatherly, entirely
sincere: he believes forgetting is mercy. Final form: **the First Ringer**, the Hush wearing a voice.
Recurring — **All-male world note:** every person in the game, on screen, speaking or merely mentioned, is a man (Hal's parent is his father, Maren Brandt; Ilyas's letter-writing parent is his father); NPCs seen on screen are men too
(innkeepers, bargemen, monks, a foundry-master **Old Tam Corrow** who raised Orrin).

## Structure (target 2–3 hours)
0. **Prologue — Caldmere.** The Choosing. Orrin rings the First Bell (tutorial). Leaves with Hal.
1. **The Marrow Fens.** Fog, reed-lamps, barges. Jas hired as guide. Second Bell; boss **the Fen-Warden** (armored).
2. **Lanthorn, the Lamp City.** Archive, canals of lamplight. Ilyas joins. Third Bell under the Archive; boss **the Index** (warded).
3. **The Stair of Saints.** Mountain monastery, wind, snow. Lucan joins "to assist". Fourth Bell; boss **the Choir-Kite** (airborne).
4. **The Hushed Lands.** Grey, silent (music drops to almost nothing). Fifth Bell. They meet a Hollow
   that Hal almost recognises: his brother, **Edric**, the last Toll. The truth comes out. Lucan confesses
   his orders. **Route lock** at the camp that night (clearly signposted). Boss: **the Nameless** (hollow).
5. **The Mouth.** Sixth Bell at the gate, then the Last Bell. Ossian. Final boss two phases:
   **Precentor Ossian** then **the First Ringer**. Orrin rings the bell open; whoever holds his name
   anchors him (route partner; or, on the companions route, all four together). Epilogue by route. Credits.

Each chapter: a road to walk (side-on), visible encounters, people to talk to, chests, a **camp**
(choose one man to sit with: affection scene), a bell shrine with an optional short **ringing
puzzle** (repeat a bell phrase; skippable; bonus if done), a boss, and a new Peal for Orrin.

## Romance rules
- `aff[hal|jas|ilyas|lucan]` rises from dialogue choices and camp scenes (5 camps; Lucan's start in ch3,
  with catch-up so his route is reachable).
- Each man is written as a gay/bi man with his own history and goal; each arc resolves even unromanced.
- **Route lock** at the ch4 camp: Orrin may speak his heart to any man with aff ≥ 6, or keep his own
  counsel (**Companions** route — full, warm, not a consolation prize). `G.route` = hal|jas|ilyas|lucan|none.
- Route changes: ch4 night scene, ch5 road banter, eve-of-the-bell scene (kiss; fade to black at most),
  a **Duet** limit move in battle, the anchor moment in the final fight, the epilogue and ending card.

## Battle (see architecture.md for mechanics)
Turn queue visible, previews shifts. 3 active + reserves, swap for free. Enemy tags: armored (Hal),
swift (Jas), warded (Ilyas), airborne (Lucan), hollow (Orrin). **Resonance** gauge per man with his own
fill condition; full = signature move. No random encounters: foes are visible on the road; optional
respawning "echoes" if the player wants to train. Battle speed toggle, auto-battle, flee always works
outside bosses.

## Progression — the Carillon
Each man has three **strands** of nodes (stat bells and skills) bought in order with **Chimes**
(earned on level-up). Simple, readable, with real choices about which strand first.

## "Better" checklist
Skippable/fast-forward scenes; dialogue log; autosave + 3 slots; no random encounters; battle speed
and auto; no obtuse puzzles; no minigame gates; no grind needed; happy endings; touch-first UI.
