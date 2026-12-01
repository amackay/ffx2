# Continuity bible (script editor)

**Every person in the game, seen, speaking or mentioned, is a man.** Bells keep "she" by in-world convention; so do the Archive cat and the goats.

Canon as it stands in `js/data/script/*.js`. Check new lines against this; run `node tests/lint-script.mjs`.

## People
- **Orrin Vael**, 26 (said on screen by Ossian at the lot). Journeyman bell-founder, Caldmere; raised by **Old Tam Corrow**. Twelve years reading bronze. Poured the Anvil's clapper at 14 (sick in the sand pit after). Burn-scars on both palms; rubs them when he lies (Tam told Hal at the north gate); they ache in the cold. First casting: a copper handbell a quarter-tone flat (only if `cald_tam` was seen: flag `met_tam`). Old flames: Hal's route, a carter's son who kissed him at 19 behind the slag heap and told half of Caldmere he tasted of flux; Lucan's route, a glassblower from Sallow who came for sand one summer and left in autumn, unasked to stay.
- **Haldane "Hal" Brandt**, 34. Warden 16 years. Father **Maren Brandt** (an old man), Gannet Hill: forty goats named after hedgerow weeds (Bramble, Old Sorrel, Tansy, Tansy's kid "the Problem"), grey plait pinned with a nail, cuts bread toward himself. Hal hung his cloak on his father's empty chair. Once turned down a ferryman at Gannet Crossing (age 20). Turns his hammer-haft "as though rolling dough", the same gesture Edric makes with a spoon.
- **Edric Brandt**, Hal's elder brother, the last Toll (30 years ago). Ossian chose him because he stopped at every saint on the Stair to wish it good morning (ch5; the same detail as Ossian's letter in side.js). Was at least 20 when he left, so past fifty at the end; Hal was 4. Laughed the whole way north (Shem the porter, Verger Leck). Friend of Jas's da, who "laughed at my jokes". Left when Hal was about 4: Hal's only memories are a four-year-old's (carried on his shoulders to see the goats, a hand on the back of his head, laughing). Hollow at the Fifth Bell, then home; once restored he speaks as `npc` name 'Edric', look `edric_whole`.
- **Jasko "Jas" Marrow**, 27. Barge-folk. Da (alive, downstream, a tavern in Sallow Reach) owed everyone nine coin, ran from every landing; his loose ledger page bears one name: Edric Brandt, "went north. laughed at my jokes." Jas wears his da's gold earring (since 15). Ex: **Teo**, a bargeman in Sallow Reach.
- **Ilyas Venn**, 30. Archivist, defrocked after citing the Precentor's sermon of the forty-first year ("a door, not a wall") against the Chapter. First went down to the eighth stair at 19. Teacher: **Brother Aumery**. Father writes monthly about the weather. Friend: Master Holloway (owes him a pie). Brother Pollard sat down at the hearing.
- **Lucan Ashby**, 27 (seven plus twenty years in the choir). First Voice. Taken into the Highchoir at 7 by **Cantor Amyas** (who forgets him at the Fourth Bell). Unpicked his own gold-thread name from the Toll's vestments. Friend **Daved** went home to marry a miller. Plaited Toll rope braids as a novice at 9.
- **Ossian Maudlin**, Precentor, 60s. Calls Orrin "my son" (never "child"). Chose two Tolls: Edric and Orrin. Precentors hold every Toll's name.
- Earlier Tolls named by Ossian: **Aldo Rusk** (the Toll before Edric; sang off-key; Cooper Ness's granda saw him go), Rafe Mace, Tobiah Wren (afraid of horses), Bennet Shaw. Ten Tolls in 300 years. **The chairs:** the first ringing took the dead of **the Grey Summer**, a fever that took every third man in one season (thousands), which is why every house has an empty chair; the Tolls since are the Hush coming back for more (Ossian says this plainly in last_bell).
- Minor: Cooper Ness (Caldmere; husband bakes honey-cake); Pell (Thursdays) and Wim (Fridays; laughs like a goose; keeps the Ember's lamp); Dace the lamplighter, lamp 117, husband Corin of Sallow (night barges, cheats at dice); Bram, innkeep of the Lamp and Ledger; Brother Fenn (novice), Shem (porter), Brother Osk (rope-monk); Saul Bittern (hand-talks, catalogues Hollows' tokens); the tuner (a Hollow with a Caldmere accent); Verger Leck (box of twelve braids, eleven left); the Verger-Captain.

## The bells (Order word / name)
Each word is said on screen at its bell (Hal at cald_bell, Wim at fens_bell, Ilyas, narration, Ilyas at the gate). 1 the Anvil, *Wake* (Caldmere) · 2 the Ember, *Keep* (Marrow Fens; lamp in its mouth 300 years) · 3 the Clerk, *Record* (under the Lanthorn Archive) · 4 the Lark, *Rise* (Highchoir) · 5 the Mourner, *Let go* (Hushed Lands; cracked, iron-stapled) · 6 the Threshold, *Close* (gate of the Mouth; twin-cast) · 7 the Last Bell: Order name *the Mercy*, founding name *the Unsaying*.
Bites: Wim forgets Pell (2); Dace forgets Corin and snuffs the lamp (3); Cantor Amyas forgets a verse and Lucan (4); Hal loses his father's face, Orrin gives it back (5); Lucan loses the office's first line (6).

## Objects
- Charter: indented, never inked; Ilyas's rubbing: "to be rung shut, never open".
- Lucan's orders (Precentor's white seal): opened on the Stair, read aloud and **torn up** at hush_edric; the pieces burned on Lucan's night.
- **Edric's spoon**: Hal pockets it at the ruin; it sits at Edric's place in Hal's epilogue.
- **Hal's cloak**: left on Edric's shoulders at the Fifth Bell. Edric wears it home; on Hal's route it hangs on the chair until Hal moves it to the peg.
- **Jas's guild rate card**: "Toll, north, one way. 25" (if haggled) or 35; burned on Jas's night. He still gives a joking "final prices" at camp5.
- **"Edric" in charcoal on Orrin's hand**: Hal's route only (night_hal).
- Ilyas's card on Orrin (Ilyas route); Ilyas's notes with five names (everyone, ch5).
- Jas's ledger: his da's loose page is planted unconditionally in fens_arrive and named again at hush_edric; Orrin's name under Edric's only if `ledger_orrin` (camp1).
- Hollows: from hush_arrive on, tones and blows *still* them (they sit down, unharmed); at the ringing open they get up and walk home.

## Who knows what, when
- Clean token: Orrin sees it (prologue); said aloud only if `lot_spoken`; Ossian admits fixing the lot at mouth_arrive.
- Blank Toll cards: lan_arrive. "Rung shut, never open": lan_bell (`rung_open_found`).
- The truth (Tolls are forgotten, become Hollows): hush_edric (`knows_truth`). The plan (six bells, then the Last open; the ringer must be known): camp4.
- Hal knows the name "Edric" from hush_edric on, but it keeps slipping until the Last Bell.

## Gating rules
- Camp scenes are optional per man; never call back to a camp choice without its flag (`ledger_orrin`, `hal_hands`, `fed_ilyas`, `lucan_taught`).
- `cald_tam` is optional (`met_tam`, `promised_tam`); the Tam gate scene in cald_bell is not.
- Ungated Lucan beat before the lock: stair_bell rail scene (`lucan_rail`, +2). hush_arrive walk options: Jas, Ilyas, Lucan, Hal (`walked_hal`), or alone.
- Each anchor has its own mechanism: Hal says it and so it is true (oath, not memory); Jas shuts the ledger and says it looking at Orrin; Ilyas cites himself as the primary source (recites evidence); Lucan sings it into the office's silent rubric; companions: all four, then Tam.
- Backdrops: hush_edric `farmhouse`; mouth_gate `threshold`; epilogue interiors `brandt_kitchen`, `barge_deck`, `reading_room`, `choir_office`, `foundry_home` (`epilogue_dawn` only outdoors). Camps keep `{bg:'camp'}` (engine picks the regional variant).
- Once-only images: "stars go on underneath" (eve_ilyas only); "went home to Caldmere first … letting the heat out" (epi_hal only).
- Every route scene ends unfaded except `eve_*`, which end on `{fade:'out'}`; camp5 fades back in.

## Side content (side.js)
- Heart scenes `heart_<man>_1/2` (flags of the same name). `_2` scenes branch on `G.route === <man>` (lover: kiss, `love` cue); anything else, including a null route, takes the friend branch. Hal can't swim and wants to learn (heart_hal_2); Lucan's practice rope in a Highchoir cell, knotted yearly by Cantor Amyas (heart_lucan_1); Ilyas loses the word *weather* (heart_ilyas_2); Jas teaches the Sallow hitch (heart_jas_2). Lucan's lover scene only *notices* the silent rubric; the name goes into it at the anchor.
- Lost names (`name_1`…`name_9`, `names_all`), read back in `names_roll` (last_bell, after Ossian's "Yes, he is"): 1 Jory Fallow (bargeman, Grey Summer; the barge chair) · 2 Ansel Coyle (Toll; causeway stone) · 3 Mattias Greave (Grey Summer; pigeon-book borrower's card) · 4 Piers Lantry, 19 (Grey Summer; lamp eighty-nine) · 5 Gethin Lowe (Toll, Highchoir brother; blank prayer-flag) · 6 Ned Harrow (Grey Summer; doorframe notches) · 7 Collis Meade (died of wounds at home; nameless grave) · 8 Wat Ellery (Toll; "back by harvest" slate) · 9 Simon Askew (Toll; initials on a sentry-post, the Verger's "R" recut for forty years). Vignettes before `knows_truth` show no understanding. With four Tolls here plus Ossian's five, nine of the ten Tolls are named.
- Wayside NPCs: Kit and Ambrose (married anglers, bait rota; `met_anglers`), Ruddock the goatherd (goats Saint Brannoc, Coll, Wennock, Idle; husband and goat both Merrick; `met_goatherd`), Purdy the cook at the Mouth ("North: free", `met_purdy`).
- Music: camp two-handers, heart scenes and the openings of night/eve scenes play `theme_<man>`, then switch to `love` at the turn; route epilogues open on `theme_<man>` and move to `ending`.

## Third heart scenes and mornings (round 6)
- `heart_hal_3` (Stair, after camp3; flag `heart_hal_3`): **Brother Ivo** (look `monk2`, Chapter seal) asks Hal to report on the Toll's doubts; Hal says "I won't answer that" and lets Ivo report his refusal: the first time in sixteen years he has refused the Chapter. He did not lie.
- `heart_ilyas_3` (Lanthorn road, right after lan_arrive; `heart_ilyas_3`): Ilyas's old window, third floor, fourth from the left (desk now **Brother Tolly**'s); the nameless Archive cat; key taken at the hearing after eleven years; card moved to Persons of Concern; two days on the bollard, nobody said good morning. Orrin: "Good morning, Ilyas." Assumes nothing past lan_arrive.
- `heart_jas_3` (Hushed road, before hush_edric; `heart_jas_3`): Jas writes in the ledger because nobody can hear him; **Teo** of Sallow Reach, six years ago, asked him to stay and Jas poled off (consistent with night_none). Jas hasn't been paid since the fens.
- `heart_lucan_3` (Hushed road, before hush_edric; `heart_lucan_3`): Lucan's hand keeps going to the pocket with the orders; he won't tell Orrin "into wool", only to his face with the others there (pays off at hush_edric).
- `morning_<route>` (called at the end of each night_X): Hal still has his cloak (he gives it to Edric later that day at hush_bell); "Edric" in charcoal on Orrin's hand is written unconditionally in night_hal; Jas kept the watch on Hal's night. Jas's ledger: "Day twenty-three" is the morning after camp4 (day nineteen was camp3 on the Stair; camp5 is "near a month"). Ilyas's new card: "VAEL, Orrin. Insufficient data. Ongoing." / "Further research required." Lucan skips the morning office for the first time. Companions: the burned porridge; Hal keeps "Edric".
- Cloak-on-a-chair images are kept to: camp1/camp3 (Hal), night_hal ("like a cloak over a chair"), hush_bell ("So it isn't empty"), epi_hal.

- Family lines (all men): Pell's grandda lost a word with every bell; Wim's granda swore by bell-salt; Shem's brother cried over *thimble*; Jas's grandda "will outlive the river"; Ned Harrow's father cut the notch. Ossian: "Fathers forgot to eat."

- Ages on screen: Orrin 26 (Ossian, prologue), Hal 34 ("for thirty-four years", prologue), Jas 27 (fens_arrive), Ilyas 30 (lan_arrive), Lucan 27 (stair_arrive: twenty years in the choir since seven). Nobody in the cast is called boy, lad or child; Lucan's age at seven appears only in training contexts, never near intimacy.
