# SEVEN BELLS NORTH: scene outline (head writer)

Read this with docs/design.md and the Script DSL in docs/architecture.md. Scene ids are fixed. Bell
flags are `bell1`…`bell7`, set in the scene that rings each bell. Affection is `+n man`. Peal skill
ids come from js/data/skills.js: `peal_ember` (ch1), `peal_rime` (ch2), `peal_gale` (ch3), `peal_true` (ch4);
`peal_open` is the finale.

**Files:** ch0.js, ch1.js, camps.js (camp1–3) are written. Proposed: ch2.js; ch3.js; ch4.js (+camp4);
ch5.js (+camp5); route_<man>.js and route_none.js, each with `night_X banter_X eve_X anchor_X epi_X`.

## The leitmotif: being known
Orrin was picked because nobody would miss him, and he half believes it. The Hush unmakes people by
making them unknown, so every kindness here is *attention*: a cold hand noticed, a meal, a name. The
man who knows Orrin best holds his name at the Last Bell. Write love as noticing, not speeches.

## Running motifs (use them, don't announce them)
- **The empty chair.** Every house keeps one, unexplained. Tam's is by the window; Hal drapes his cloak
  over his father's. The epilogues explain them.
- **Names written down.** Jas's ledger; Ilyas's card index; Lucan's office, which names no Toll. The
  final act turns on saying a name aloud.
- **Orrin's scarred hands.** Casting burns. He rubs them when he lies (Tam told Hal); they ache in cold.
- **Hal can't lie.** When the truth would hurt he goes quiet or says "I won't answer that."
- **Jas's ledger page.** His father's; one name that slides out of your head when you look away. It is
  Edric Brandt. In camp1 Orrin may have his own name written beneath it.
- **Ilyas forgets to eat.** Somebody always hands him bread. By ch5 he hands Orrin some.
- **Lucan's posture.** Perfect until it cracks: a laugh, a slip on ice, the confession.

## The seven bells
1. **The Anvil** (Caldmere): flat and hard, a hammer on cold iron. The Order's word for it is *Wake*.
2. **The Ember** (Marrow Fens): a low hum like a coal breathing under ash. A lamp has burned in its mouth
   for three hundred years. *Keep.*
3. **The Clerk** (under the Lanthorn Archive): a dry double strike, like a seal pressed twice. *Record.*
4. **The Lark** (Stair of Saints): thin and high, and it carries for miles on the wind. *Rise.*
5. **The Mourner** (Hushed Lands): cracked, with a buzz in the note like a sob held in. *Let go.*
6. **The Threshold** (gate of the Mouth): two deep tones, a door closing. *Close.*
7. **The Last Bell.** The Order calls it *the Mercy*. Its founding name, which Ilyas finds, is *the Unsaying*.
   Rung shut, it sounds like every bell at once and then nothing. Rung open, it is a held note "like
   someone saying your name across a room."

Each ringing feeds the Hush a bite (someone nearby loses a name), escalating from ch1 to ch4.

## Voices
**Orrin.** Dry, observant, kinder than he admits.
- He thinks in materials: soot, pour-lines, a bad hang.
- He deflects with understatement and asks questions instead of answering them.
- He softens without warning when someone else is hurting.
> "It's a good bell. Badly hung. Most of us are."
> "I've been nobody's for twenty-six years. I'm good at it."

**Hal.** Big, quiet, literal, devout.
- He uses few words and takes metaphors at face value.
- He cannot lie, so silence is his tell.
- He looks after people with his body: he takes the windward side and stands between.
> "I don't know. I wasn't told. I didn't ask. That last one's mine."
> "I'll be here." (He means all night, and he will be.)

**Jas.** Quick and vain, and he flirts as armour.
- He talks in prices, lists and barge cant ("sweetwater", "on the page").
- His jokes come in threes, and the third one is true.
- When he means something he stops joking and the lines go short.
> "Two coin for the road, three for the company, five to stop talking. Nobody's ever paid five."
> "I'm writing you down. Don't make a face. It's the nicest thing I know how to do."

**Ilyas.** Precise and sarcastic. Ink on the cuffs.
- He corrects in passing and talks in footnotes and categories.
- When he is moved, he goes formal to hide it.
- His softness arrives without warning, and he is as surprised by it as anyone.
> "That isn't a theory. That's a mood with footnotes."
> "You brought me bread. I'm going to have to reorganise several assumptions."

**Lucan.** Formal, trained cadence. Proud and lonely.
- He uses ritual phrases and corrects grips and vowels.
- He is jealous of Orrin, and honest about it under pressure.
- When the posture cracks he is raw and very funny.
> "I have sung the Toll's office every morning for twenty years. You read it once. On a wall."
> "They built me for this. Then they picked you. Do you know what that does to a spine?"

**Ossian.** Gentle and grandfatherly. Calls the young men he loves "my son". He is never cruel.
> "Grief is a debt, my son. I only asked the world to stop paying it."

**Tam.** A gruff foundry-master. Love through work and food. "Don't stand in the door, you're letting the heat out."

## Affection map (before the ch4 lock)
| | ch0 | ch1 | ch2 | ch3 | ch4 pre-lock | max |
|---|---|---|---|---|---|---|
| Hal | 2 | 1 + camp1 3 | 2 + camp2 3 | 1 + camp3 3 | 2 | 17 |
| Jas | – | 3 + camp1 3 | camp2 3 | 1 + camp3 3 | 1 | 14 |
| Ilyas | – | – | 4 + camp2 3 | 1 + camp3 3 | 1 | 12 |
| Lucan | – | – | – | 4 + camp3 3 | 3 | 10 |

The camp sit-with choice gives +2 and the inner choice +1. Split choices (one man or another) are
marked. Locking a route needs aff ≥ 6.

## Chapter 0: Caldmere (written)
- **prologue_open.** Ossian draws Orrin's token, which is *clean*: no year of foundry soot. Orrin may say
  so (`lot_spoken`). Hal's oath; hand up (+1 Hal). "Was it fair?" Hal can't say yes.
- **cald_tam.** "Nobody's boy, was it." The window chair is kept for someone *coming back*. Copper
  Handbell. Optional promise to return (`promised_tam`).
- **cald_townsman.** Cooper Ness: his granda forgot the Toll's name mid-sentence.
- **cald_bell.** Orrin rings the Anvil (he poured its clapper). Ash-echoes (`tut_1`): only a tone bites
  them. Tending Hal's cut +1 Hal. Tam tells Hal about the hands. `bell1`.

## Chapter 1: The Marrow Fens (written)
- **fens_arrive.** Jas on a barge. Split Jas/Hal +1; haggling +1 Jas (`jas_haggled`). Jas asks Hal
  his father's eldest son's name: "I'm the eldest" (a plant). `{join:'jas'}`.
- **fens_bargeman.** Pell, waiting with bread for his brother Wim. Stink-Pot.
- **fens_bell.** Wim names Pell. Puzzle `bell2` (Bell-Salt, `bell2_puzzle`). The empty armour rises
  (`boss_fenwarden`). The Ember rings, `peal_ember`. Wim can't recall his brother's name; only Jas
  notices and writes it down (+1 Jas if Orrin backs him). `wim_forgot`, `bell2`.

## Chapter 2: Lanthorn, the Lamp City
- **lan_arrive.** Canals of lamplight in a city that writes everything down. Ilyas, barred from his own
  Archive, waits at its gate with questions for the Toll: the Archive holds three hundred years of
  *blank* Toll cards. +1 Ilyas for taking him seriously; split Ilyas/Jas +1 over who leads.
  `{join:'ilyas'}`.
- **lan_lamplighter** (npc): one lamp kept lit "for someone". **lan_scholar** (npc): gossip about the
  defrocking ("He cited the Precentor *against* the Precentor"). **lan_inn** (npc): Ilyas hasn't eaten.
  Feed him (+1 Ilyas) or back Hal against the innkeep (+1 Hal).
- **camp2.** See Camps. (Before lan_bell: Hal's prayer falters here.)
- **lan_bell.** The vaults; puzzle `bell3`; `boss_index`, a tower of card drawers. Inside it is the
  founding charter, indented but never inked. Ilyas's rubbing: *"…to be rung shut, never open…"* (+1 Ilyas
  for helping read it; `rung_open_found`). The Clerk rings, `peal_rime`. Afterwards a lamplighter forgets
  whose lamp he keeps, and it goes out. Hal asks, low, if Orrin is afraid (+1 Hal for the truth). `bell3`.

## Chapter 3: The Stair of Saints
- **stair_arrive.** Wind, snow, the Highchoir. Lucan is waiting with orders to "assist". He corrects
  Orrin's grip on the rope (+1 Lucan for taking it), then sings the office at him; admire it or
  needle it (+1 Lucan either way). Split Ilyas/Jas +1: who mocks Lucan better. `{join:'lucan'}`.
- **stair_novice** (npc): Lucan trained twenty years and was passed over. Orrin's reply +1 Lucan.
- **camp3.** See Camps.
- **stair_bell.** `boss_choirkite`; Lucan's bow shines. The Lark rings (`peal_gale`). A monk loses a hymn
  verse and Lucan supplies it. Lucan slips on ice, Orrin catches him, and his posture cracks (+1 Lucan).
  Hal puts himself between Orrin and the drop (+1 Hal). `bell4`.

## Chapter 4: The Hushed Lands (music nearly silent)
- **hush_arrive.** Sound dies a few steps in. They march saying their names aloud. Who walks beside
  Orrin: +1 Jas, Ilyas or Lucan.
- **hush_edric.** A Hollow in rotted Toll vestments sets a table in a ruin, one chair empty. Jas reads
  his page aloud: *Edric Brandt*. Hal: "That's my name." He can't remember a brother; he knows anyway.
  With the rubbing the truth assembles: Tolls aren't killed, they're *forgotten*, and become this. Orrin
  holds Hal (+2 Hal). Lucan confesses his sealed orders: take the rope if Orrin falters, and deliver him
  even if he learns the truth. Forgive (+2 Lucan, `lucan_forgiven`) or rebuke (+1). If `ledger_orrin`,
  Jas: "There's two names on this page." `knows_truth`.
- **camp4 (route lock).** Ilyas's plan: the bells are one instrument, and the Last can be rung open
  only after the six are rung. They go on. A card: *"Tonight decides who Orrin turns to. This cannot be
  changed."* "Speak your heart to Hal/Jas/Ilyas/Lucan" (`if aff ≥ 6`, `route:`) or "Keep your own
  counsel" (`route:'none'`). Then `{route:X}` and if/goto → `{call:'night_X'}`.
- **night_X.** Hal grieves a brother he can't remember; Orrin holds him; a kiss. Jas burns his price list
  ("I'm staying. Don't make it a whole thing"). Ilyas: he has stopped trying to be right about Orrin and
  only wants him. Lucan: "I wanted to be chosen." Orrin: "Then let me." **night_none:** five men sit up
  saying the names of everyone they love, Edric's included, until dawn.
- **hush_bell.** Edric guards the Mourner (`boss_nameless`). He is stilled, not killed: a true tone and
  he sits down. Hal: "I'll come back for you." `peal_true`. After the ringing Hal can't picture his
  father's face, and Orrin gives it back from Hal's own stories. `bell5`, `edric_named`.

## Chapter 5: The Mouth
- **mouth_arrive.** The world's edge, a cliff of grey quiet; Vergers; Ossian waiting. If `lot_spoken`:
  "You noticed the soot. I always liked that." Ends if/goto → `{call:'banter_X'}` (2–3 exchanges).
- **camp5 (the eve).** Short group scene, Jas's last price list, then if/goto → `{call:'eve_X'}`:
  their night, a kiss, fade to black. **eve_none:** each man writes the others' names in the ledger.
- **mouth_gate.** The Threshold. A Verger offers Lucan the rope; he refuses. `bell6`.
- **last_bell.** `{battle:'boss_ossian'}`. Ossian, broken not killed: Precentors keep every Toll's name
  so nobody else must. "I carried all of them so you wouldn't have to." He rings the bell shut, and the
  First Ringer rises wearing his voice. `{battle:'boss_firstringer'}`. The Hush pulls Orrin's name loose,
  and the others forget him mid-sentence. If/goto → `{call:'anchor_X'}`. He rings it open (`bell7`).
  Everything comes home: Hal says "Edric", Wim says "Pell", Ossian weeps the names aloud. If/goto →
  `{call:'epi_X'}`, then `{credits:true}`.
- **anchor_X.** Hal: "I can't lie. Your name is Orrin Vael." Jas reads it off the page, then shuts the
  ledger and says it without looking. Ilyas: "Primary source. I *am* the primary source." Lucan sings it
  into the office, the first Toll's name ever in it. **anchor_none:** all four in turn, then, faint
  across a hundred leagues, Tam at the window chair.
- **epi_X.** Hal: his father's table, Edric home, Orrin in the chair the cloak kept. Jas: a new ledger
  page reading "Orrin Vael. Stayed." Ilyas: a rebuilt Archive; Orrin makes breakfast and Ilyas eats it.
  Lucan: a new office at the Highchoir, and Lucan slouching on purpose. **epi_none:** Tam's foundry, five
  men at a table too small for them; Orrin recasts the Last Bell into little bells for everyone, Edric and
  Tam included. If `promised_tam`: "I said I'd come back."

## Camps (camps.js: camp1–3)
Firelight narration, then "who do you sit with" (+2, `route:` tag), then his scene with one inner
choice (+1). "Turn in early" gives nothing.
- **camp1.** *Hal*: the windward side; the chair and the cloak. *Jas*: the slipping name; Orrin's
  name written under it (`ledger_orrin`).
- **camp2.** *Hal*: the prayer that sounded like someone else's; he warms Orrin's hands (`hal_hands`).
  *Jas*: "extended my contract. Unilaterally." *Ilyas*: bread; the defrocking; "Somebody should." (`fed_ilyas`).
- **camp3.** *Hal*: "I want to see you sitting in that chair." *Jas*: his ledger entries on Orrin; the
  last is a "smudge" that says *stay*. *Ilyas*: "never open" means it *can*; Orrin cleans his
  spectacles. *Lucan*: does he ever slouch? Orrin sings the office terribly; Lucan laughs until his back
  bends (`lucan_taught`).
