// ============================================================================
// The script, for both editions. Every story line the game speaks lives here,
// so the mission strip, the clues, the bosses and the friends tell one story.
//
// The plot, in the order the player meets it:
//   Someone took the last frame of Orange's drawing. Without an ending nothing
//   can end, so deleted things keep getting up. RESTORE.KEY was cut into three
//   pieces: in the Titan's fist (5), under the lake (10), on the king's crown
//   (11). Put together they are not a key but three strokes of a door.
//   The thief signs in as H4C3R and rehearses a new ending on a copy of the
//   desktop (13-17). A corner of the stolen frame hums a tune (19-23), and in
//   the Sift somebody plays it back (27). H4C3R sits in the Box with Orange's
//   golden pencil, the only one that can draw the last line of the door (33).
//   The sketch that waved from the Recycle Bin (6) was H4C3R's first drawing:
//   nobody ever finished it. Orange does (34).
//
// Rules the tests hold the script to:
//   - a line fits the bubble: two lines of 24 characters;
//   - a friend speaks up only from the stage they join, or to say they are on
//     their way at the end of the stage before;
//   - a creature's noise goes between *asterisks* on a line of its own.
// ============================================================================

/** The first stage each friend can be called on. The king is freed on stage 11. */
export const FRIEND_JOINS = Object.freeze({
  red: 2, blue: 4, yellow: 6, green: 8, cursor: 10, chosen: 11, king: 12, purple: 13
});

/** The group of recordings a stage's lines are in (voice_lines.js). */
export const chapterOf = (stage) => `ch${1 + CHAPTER_ACTS.findIndex(([end]) => stage <= end)}`;

const CHAPTER_ACTS = [
  [5, 'CHAPTER 1: THE MISSING FRAME'],
  [10, 'CHAPTER 2: UNDELETE'],
  [14, 'CHAPTER 3: THE COUNTERFEIT KING'],
  [18, 'CHAPTER 4: THE GOLDEN DOOR'],
  [23, 'CHAPTER 5: THE QUIET SIDE'],
  [27, 'CHAPTER 6: ECHOES IN THE SAND'],
  [34, 'CHAPTER 7: THE LAST EDIT']
];

// mission, clear text, clue, boss, [friend, line at the clear], Orange's answer
const BEATS = [
  ['CLEAR THE DESKTOP', 'THE TRAIL STARTS HERE!', 'TRACKS RUN ALONG THE TIMELINE', null,
    ['red', "ORANGE! THEY WON'T STAY DOWN HERE EITHER!"], "HOLD ON, RED. I'M COMING!"],
  ['FOLLOW THE BAD FRAMES', 'FRAMES REPAIRED!', 'THE TRACKS LEAD INTO DOWNLOADS', null,
    ['red', 'THEY RAN INTO DOWNLOADS!'], 'THEN SO DO WE!'],
  ['FIND RESTORE.KEY', "IT'S IN THREE PIECES!", 'FIRST PIECE: BEHIND THE FIREWALL', null,
    ['blue', 'THREE PIECES. ONE IS BEHIND THE FIREWALL.'], 'MEET US THERE, BLUE!'],
  ['CROSS THE FIREWALL', 'FIREWALL OPEN!', 'THE ALARM WOKE A TITAN', null,
    ['blue', 'THE ALARM WOKE SOMETHING BIG.'], 'GOOD. IT HAS OUR KEY.'],
  ['DEFEAT THE TITAN', 'RESTORE KEY 1/3!', 'NEXT PIECE: PAST THE RECYCLE BIN', 'TITAN UNDEAD',
    ['yellow', 'ONE DOWN! THE NEXT ONE PINGS IN THE BIN.'], 'BRING YOUR TOOLS, YELLOW!'],

  ['SEARCH THE RECYCLE BIN', 'SOMEONE WAVED BACK!', 'THE SKETCH POINTS DOWN', null,
    ['yellow', 'THAT SKETCH WAVED AT US.'], 'NOBODY EVER FINISHED IT.'],
  ['FOLLOW THE SECOND CURSOR', 'CURSOR SPOTTED!', 'IT DUCKED INTO THE TERMINAL', null,
    ['blue', "THAT WASN'T OUR CURSOR."], "THEN WHO'S MOVING IT?"],
  ['UNMASK THE OTHER USER', 'H4C3R IS CONNECTED!', "H4C3R'S SPIDERS SHARE ONE NEST", null,
    ['green', 'USER NAME: H4C3R. RUDE.'], "SO THAT'S OUR THIEF."],
  ['SHUT THE VIRABOT NEXUS', 'NEXUS OFFLINE!', 'EVERY SPIDER SHOWS THE SAME LAKE', null,
    ['red', 'EVERY SPIDER HAD A PHOTO OF THE SAME LAKE.'], "THEN THAT'S WHERE WE GO."],
  ['DEFEAT THE DARK LORD AT THE LAKE', 'RESTORE KEY 2/3!', "LAST PIECE: ON A KING'S CROWN", 'THE DARK LORD',
    ['chosen', "OLD FIGHT. I'M COMING."], 'WE COULD USE YOU.'],

  ['FREE KING ORANGE', 'RESTORE KEY 3/3!', 'THE KEY OPENS A THOUSAND TABS', 'KING ORANGE',
    ['king', 'THREE STROKES. YOUR KEY IS A DOOR.'], 'A DOOR WITH ONE LINE MISSING.'],
  ['FIND THE REAL TAB', 'RIGHT TAB FOUND!', 'ITS SHADOW FALLS ON THE CLOUD', null,
    ['cursor', 'ONE TAB HAS A SHADOW.'], 'OPEN THAT ONE!'],
  ['TRACK THE COPIED DESKTOP', 'COPY LOCATED!', 'SOMEONE IS REHEARSING INSIDE', null,
    ['purple', "THIS IS YOUR DESKTOP. BUT IT'S A COPY!"], "SOMEONE'S PRACTICING ON IT."],
  ['INTERRUPT THE REHEARSAL', 'REHEARSAL STOPPED!', "H4C3R'S CAST: A CREEPER AND A CAT", null,
    ['green', "H4C3R'S REHEARSING A NEW ENDING."], 'ONE WITHOUT US IN IT.'],

  ["CUT THE CREEPER'S SCENE", 'SCENE CUT!', 'NEXT ON THE SCRIPT: ONE BIG CAT', 'CREEPER LORD',
    ['yellow', 'THE SCRIPT SAYS: ENTER ONE GIANT CAT.'], 'OF COURSE IT DOES.'],
  ['CALM THE GIANT CAT', 'CAT NAPPING!', 'A GOLDEN BALL FELL OUT OF THE FILM', 'GIANT CAT',
    ['red', 'CAN WE KEEP THE CAT?'], "THE REAL ONE'S ASLEEP AT HOME."],
  ['OUTLUCK THE LUCKY ORB', 'ORB SENT HOME!', 'IT CRACKED A VAULT: THE STRONGHOLD', 'THE LUCKY ORB',
    ['yellow', 'THREE BOUNCES, THEN IT HIT A VAULT.'], "THEN LET'S TRY OUR KEY."],
  ['LIGHT THE STRONGHOLD END PORTAL', 'END PORTAL IGNITED!', 'YOUR KEY OPENS: THE END', null,
    ['blue', "THE KEY FITS. WHAT'S BEHIND IT?"], 'THE END. LITERALLY.'],

  ['SLAY THE ENDER DRAGON', 'SCRAP RECOVERED!', 'THE SCRAP PULLS UP: THE AETHER', 'ENDER DRAGON',
    ['red', 'BIG DRAGON. TINY PAPER.'], "IT'S A CORNER OF OUR LAST FRAME!"],
  ['CROSS THE AETHER SKYLANDS', 'AETHER BRIDGE CLEAR!', 'THE TUNE SINKS TO: ANCIENT CITY', null,
    ['green', 'THE PAPER IS BLANK, BUT IT HUMS!'], "THAT'S OUR TUNE."],
  ['SILENCE THE WARDEN', 'THE CITY SLEEPS AGAIN!', 'THE TUNE DRIFTS TO: PALE GARDEN', 'THE WARDEN',
    ['green', "IT WASN'T ANGRY. JUST TIRED."], 'THEN WE TIPTOE OUT.'],
  ['SHATTER THE CREAKING', 'CREAKING HEART SHATTERED!', 'LAST NOTE FROZEN IN: ICE CAVES', 'THE CREAKING',
    ['purple', "COLD AIR AHEAD. I'LL SCOUT!"], 'FOLLOW THE HUMMING!'],
  ['SURVIVE THE FROZEN ICE CAVES', 'LAST NOTE THAWED!', 'ONE GRAIN OF SAND: DESERT PYRAMID', null,
    ['blue', 'ONE GRAIN OF SAND, FROZEN IN A NOTE.'], 'A DESERT, THEN.'],

  ['RAID THE DESERT PYRAMID INTERIOR', 'PYRAMID VAULT CLEARED!', 'WET INK LEADS UP: THE OVERWORLD', null,
    ['yellow', 'THIS INK IS STILL WET.'], 'H4C3R WAS JUST HERE, DRAWING.'],
  ['DEFEND THE OVERWORLD VILLAGE', 'VILLAGE REDRAWN!', 'THE PENCIL LINE RUNS TO: THE FAR LANDS', null,
    ['red', 'THE VILLAGE DREW ITS OWN ROOFS!'], 'IT WANTS TO BE FINISHED TOO.'],
  ['BANISH THE MUTATED ENDERMAN', 'GLITCH ENTITY BANISHED!', 'SOMETHING PULLS US INTO: THE SIFT', 'MUTATED ENDERMAN',
    ['purple', 'SOMEONE HAS THE OTHER END OF OUR LINE!'], 'THEN PULL BACK!'],
  ['TRAVERSE THE SIFT DIMENSION', 'THE CHIME ANSWERED!', 'OUR LAST FRAME IS LIVE: LONELYVISION', null,
    ['green', 'I PLAYED OUR TUNE. SOMEONE ANSWERED.'], 'SOMEONE WHO KNOWS IT BY HEART.'],

  ['SURVIVE THE VIRAL STREAM', 'STREAM CUT!', 'THE ONLY VIEWER LEFT A TAB OPEN', null,
    ['cursor', 'VIEWERS: ONE. USER: H4C3R.'], 'WATCHING IT ALL ALONE?'],
  ['CLEAR THE BROWSER TABS', 'TABS CLOSED!', 'MUSIC LEAKS FROM: HUMDINGER.EXE', null,
    ['yellow', 'THE OPEN TAB IS PLAYING MUSIC.'], 'FOLLOW THE SOUND.'],
  ['RIDE THE BASS DROP', 'PLAYLIST SKIPPED!', 'THE COUNTDOWN ENDS ON A SLIDE', null,
    ['green', "UNDER THE BASS: IT'S A COUNTDOWN!"], 'TO THE FINAL EDIT.'],
  ['CRASH THE PRESENTATION', 'LAST SLIDE REACHED!', 'IT SHOWS A TOWER: ROCKET CORP', null,
    ['blue', "LAST SLIDE: A TOWER. OUR DRAWING'S ON TOP."], "THEN WE CLIMB."],
  ['BREACH THE ROCKET CORP GATES', 'PERIMETER BREACHED!', 'FOUR GUARDS. ONE LOCKED BOX', null,
    ['chosen', 'THEY KEPT ME HERE. ONCE.'], 'NOT TODAY.'],
  ['DEFEAT THE MERCENARIES', 'THE BOX IS OPEN!', 'INSIDE: H4C3R, STILL DRAWING', 'AGENT · BALLISTA · PRIMAL · HAZARD',
    ['chosen', "BOX OPEN. H4C3R'S INSIDE."], 'WITH MY GOLDEN PENCIL.'],
  ['TAKE BACK THE GOLDEN PENCIL', 'THE PENCIL IS YOURS!', 'EVERYONE WALKS HOME', 'H4C3R',
    ['green', "FIFTH NOTE! THAT'S THE WHOLE TUNE!"], "ONE LAST LINE. IT'S A DOOR."]
];

/** What each stage of the expanded campaign is about, in the shape of the core CAMPAIGN_BEATS. */
export const STORY_BEATS = Object.freeze(Object.fromEntries(BEATS.map(
  ([mission, clearText, clue, bossLabel, [ally, line], reply], i) => [i + 1, Object.freeze({
    act: CHAPTER_ACTS.find(([end]) => i + 1 <= end)[1],
    mission, clearText, clue, bossLabel,
    allyReaction: Object.freeze({ ally, line }),
    reply
  })])));

// ---------------------------------------------------------------------------
// Spoken scenes: [speaker, mood, line]. Where a line is a list, the speaker
// takes the next one each time. Style, name tag, timing and priority come from
// who is speaking and from the kind of scene (see speech3d.js).
// ---------------------------------------------------------------------------
export const SCENES = {
  // --- Friends arrive -------------------------------------------------------
  join_red: [['red', '!', 'FOUND YOU! WHO TOOK OUR ENDING?'], ['orange', '★', "LET'S GO AND ASK. LOUDLY."]],
  join_blue: [['blue', '★', 'I BREWED THIS FOR THE ROAD. DRINK UP!'], ['orange', '?', "IT'S... GLOWING."]],
  join_yellow: [['yellow', '★', 'I PACKED TURRETS. AND ONE BUTTON.'], ['orange', '?', 'WHAT DOES THE BUTTON DO?']],
  join_green: [['green', '🎵', "HEAR THAT? SOMEONE'S HUMMING OUR TUNE."], ['orange', '?', 'KEEP LISTENING, GREEN.']],
  join_cursor: [['cursor', '!', 'SECOND CURSOR: NOT ME. READY TO HELP.'], ['orange', '★', "THEN LET'S POINT IT OUT."]],
  join_chosen: [['chosen', '★', 'BACK.'], ['orange', '!', 'GOOD. THE KING NEEDS US.']],
  join_king: [['king', '★', 'MY STAFF IS YOURS. BY CHOICE, THIS TIME.'], ['orange', '★', 'WALK WITH US, KING.']],
  join_purple: [['purple', '★', "KING! YOU'RE OUT! YOU'RE REALLY OUT!"], ['king', '★', 'AND YOU STILL LAND TOO FAST.']],

  // --- Bosses ---------------------------------------------------------------
  boss_titan_intro: [['titan', '!', 'NO LAST FRAME. NO END. ONLY SMASH.'], ['orange', '!', "THAT'S MY KEY YOU'RE HOLDING!"]],
  boss_titan_phase: [['titan', '⚡', 'FALL DOWN. GET UP. SMASH AGAIN.'], ['red', '⚡', 'MY FISTS HIT HARDER!']],
  boss_titan_last: [['titan', '⚡', 'LAST FRAME. LAST SMASH.']],
  boss_titan_defeat: [['titan', '💀', 'DOWN... AND STAYING DOWN?'], ['orange', '★', 'ONE PIECE. TWO TO GO.']],

  boss_dark_lord_intro: [['dark_lord', '💀', 'I AM ONLY A COPY. THE HATE IS REAL.'], ['orange', '⚡', "THEN YOU'LL DELETE JUST FINE!"]],
  boss_dark_lord_summon: [['dark_lord', '⚡', ['VIRABOTS, FETCH!', 'SWARM. GO.']], ['green', '🎵', "I'LL GIVE THEM A BEAT!"]],
  boss_dark_lord_phase: [['dark_lord', '⚡', 'COPY ME AGAIN. I ONLY GET WORSE.'], ['orange', '★', "THEN I'LL DRAW BIGGER!"]],
  boss_dark_lord_hurt: [['dark_lord', '⚡', ['COPIED. NOT WEAK.', 'THAT FRAME WAS MINE.']]],
  boss_dark_lord_last: [['dark_lord', '⚡', 'EVERYTHING AT ONCE. TRY IT.']],
  boss_dark_lord_defeat: [['dark_lord', '💀', "WITH NO LAST FRAME... I'LL BE BACK."], ['orange', '★', 'NOT ONCE WE FIX THE ENDING.']],

  boss_king_orange_intro: [['king_orange', '!', "THE LOOP WON'T LET ME STOP. PLEASE..."], ['orange', '★', "HOLD ON! WE'LL GET YOU OUT!"]],
  boss_king_orange_command: [['king_orange', '⚡', ['BLOCKS... MOVE!', "IT'S MOVING MY HANDS!"]], ['orange', '!', 'WATCH THE BLOCKS!']],
  boss_king_orange_phase: [['king_orange', '⚡', ["FASTER! IT'S MAKING ME FASTER!", "I CAN'T LET GO OF THE STAFF!"]], ['orange', '⚡', 'LOOK AT ME, KING! KEEP LOOKING!']],
  boss_king_orange_last: [['king_orange', '⚡', "ONE MORE LOOP! DON'T LET GO!"]],
  boss_king_orange_defeat: [['king_orange', '★', "IT'S QUIET. THE LOOP IS QUIET."], ['orange', '★', "IT'S OVER. YOU'RE FREE."]],

  boss_creeper_lord_intro: [['creeper_lord', '!', 'TAKE ONE! THE CROWN WINS!'], ['orange', '?', 'WHO GAVE YOU A SCRIPT?!']],
  boss_creeper_lord_blast: [['creeper_lord', '💀', ['*HISSSS*\nHOLD THAT POSE!', '*HISSSS*\nSPECIAL EFFECTS!']], ['blue', '💧', 'BACK UP! BIG FUSE!']],
  boss_creeper_lord_phase: [['creeper_lord', '⚡', 'TAKE TWO! MORE FUSE!'], ['blue', '!', "IT'S READING H4C3R'S NOTES!"]],
  boss_creeper_lord_last: [['creeper_lord', '⚡', 'FINAL TAKE! NO STUNT DOUBLES!']],
  boss_creeper_lord_defeat: [['creeper_lord', '💀', '*FIZZ...*\nCUT. CUT!'], ['orange', '★', "THAT ENDING'S DELETED."]],

  boss_giant_cat_intro: [['giant_cat', '!', '*MRROOOW!*\nWHO CANCELLED MY NAP?'], ['orange', '!', "H4C3R DID! WE'RE ON YOUR SIDE!"]],
  boss_giant_cat_pounce: [['giant_cat', '⚡', ['*MROW!*\nZOOMIES!', '*MROW!*\nPAWS INCOMING!']], ['red', '★', 'BEST FIGHT EVER!']],
  boss_giant_cat_phase: [['giant_cat', '⚡', '*HISSS!*\nNO NAP. NO MERCY.'], ['red', '★', "I'M PETTING IT. DON'T STOP ME."]],
  boss_giant_cat_last: [['giant_cat', '⚡', 'NOW I AM AWAKE.']],
  boss_giant_cat_defeat: [['giant_cat', '★', '*PURRRR...*\nBACK TO BED.'], ['orange', '★', 'SLEEP WELL, BIG CAT.']],

  boss_lucky_orb_intro: [['lucky_orb', '?', 'HEADS YOU LOSE. TAILS YOU LOSE.'], ['orange', '!', "THEN I'LL DRAW A NEW COIN!"]],
  boss_lucky_orb_roll: [['lucky_orb', '⚡', ['BAD ROLL! BOUNCE THIS!', 'ROLL AGAIN!']], ['yellow', '⚡', 'I COUNTED. THREE BOUNCES!']],
  boss_lucky_orb_drop: [['lucky_orb', '⚡', ['PICK A SAFE SPOT!', 'JACKPOT INCOMING!']]],
  boss_lucky_orb_phase: [['lucky_orb', '⚡', 'REROLL! REROLL! REROLL!'], ['yellow', '!', 'THOSE DICE ARE LOADED!']],
  boss_lucky_orb_last: [['lucky_orb', '⚡', 'DOUBLE OR NOTHING!']],
  boss_lucky_orb_defeat: [['lucky_orb', '💀', 'THE HOUSE... LOSES?'], ['orange', '★', 'KEEP BOUNCING. LEAD THE WAY!']],

  boss_ender_dragon_intro: [['ender_dragon', '💀', 'NOTHING ENDS HERE BUT YOU.'], ['orange', '!', 'GIVE BACK THAT SCRAP!']],
  boss_ender_dragon_phase: [['ender_dragon', '⚡', '*ROOOAAAR!*\nTHE SCRAP IS MINE!'], ['red', '💧', 'DUCK THE PURPLE FIRE!']],
  boss_ender_dragon_last: [['ender_dragon', '⚡', 'THEN BURN WITH THE PAGE.']],
  boss_ender_dragon_defeat: [['ender_dragon', '💀', 'THE END... AT LAST...'], ['orange', '★', "GOT IT! IT'S... BLANK?"]],

  boss_warden_intro: [['warden_boss', '💀', '*SNIFF... SNIFF...*\nWHO BROUGHT MUSIC?'], ['green', '💧', "THAT'D BE ME. SORRY."]],
  boss_warden_phase: [['warden_boss', '⚡', '*ROOOAAAR!*\nTOO! LOUD!'], ['orange', '⚡', 'BIG EARS. BIGGER SWING!']],
  boss_warden_last: [['warden_boss', '⚡', 'I HEAR YOUR HEART. IT IS FAST.']],
  boss_warden_defeat: [['warden_boss', '💀', '*THUMP... THUMP...*\nQUIET... AT LAST.'], ['orange', '★', 'SHHH. LET IT SLEEP.']],

  boss_creaking_intro: [['creaking_boss', '💀', "*CREEEAAAK...*\nDON'T BLINK."], ['orange', '!', 'IT MOVES WHEN THE TUNE STOPS!']],
  boss_creaking_phase: [['creaking_boss', '⚡', '*CRACK!*\nYOU MISSED A NOTE.'], ['green', '🎵', 'I DID NOT! ...OKAY, ONE.']],
  boss_creaking_last: [['creaking_boss', '⚡', 'BOTH EYES CLOSED. GOOD.']],
  boss_creaking_defeat: [['creaking_boss', '💀', '*SNAP...*\nEVEN ROOTS LISTENED...'], ['orange', '★', 'THEN HUM IT TO THE TREES.']],

  boss_mutated_enderman_intro: [['mutated_enderman', '💀', '*KRRZZT...*\nX: 12,550,821'], ['purple', '!', "THE FAR LANDS! DON'T LOOK AWAY!"]],
  boss_mutated_enderman_phase: [['mutated_enderman', '⚡', '*SHRRIIIEEEK!*\nCHUNK OVERFLOW!'], ['king', '⚡', 'THAT THING HAD ME ONCE. NEVER AGAIN.']],
  boss_mutated_enderman_last: [['mutated_enderman', '⚡', 'EVERY CHUNK. AT ONCE.']],
  boss_mutated_enderman_defeat: [['mutated_enderman', '💀', '*V-V-VOID...*\nSIGNAL LOST...'], ['green', '💧', 'NEVER TOUCHING THAT AGAIN!']],

  boss_h4c3r_intro: [['h4c3r', '!', 'YOU GOT AN ENDING. I GOT A RECYCLE BIN.'], ['orange', '?', 'THE SKETCH THAT WAVED... WAS YOU?']],
  boss_h4c3r_select: [['h4c3r', '⚡', ['CLICK. DRAG. DELETE.', 'YOU ARE SELECTED.']]],
  boss_h4c3r_phase: [['h4c3r', '⚡', "IF I CAN'T FINISH, NOBODY FINISHES."], ['orange', '★', 'THEN HAND ME THE PENCIL!']],
  boss_h4c3r_root: [['h4c3r', '💀', 'UNDO. UNDO. UNDO!'], ['yellow', '!', "H4C3R'S RUNNING OUT OF FRAMES!"]],
  boss_h4c3r_defeat: [['h4c3r', '💧', 'NOBODY EVER FINISHED ME.'], ['orange', '★', 'THEN WE WILL.']],
  epilogue: [
    ['h4c3r', '★', "I HAVE A LAST FRAME NOW. YOU'RE ALL IN IT."], ['orange', '★', 'WELCOME HOME.'],
    ['red', '!', 'SAME TIME TOMORROW?']
  ],
  trophy_visit: [['orange', '?', 'ROOM FOR EVERYONE. ONCE WE FINISH.']],

  boss_chef_scorch_intro: [['chef_scorch', '💀', 'ORDER UP! TONIGHT WE SERVE ORANGE, WELL DONE!'], ['orange', '!', "CHEF?! HOLD STILL, YOU'RE ON FIRE!"]],
  boss_chef_scorch_phase: [['chef_scorch', '⚡', 'TOO MANY COOKS! FEEL THE HEAT!'], ['blue', '⚡', 'WATCH THE BOUNCING MEATBALLS!']],
  boss_chef_scorch_last: [['chef_scorch', '⚡', 'LAST ORDERS! ONE BIG STOMP!']],
  boss_chef_scorch_defeat: [['cured_chef', '★', 'The fire is out! Who wants soup?'], ['orange', '★', 'WELCOME BACK, CHEF!']],

  boss_herobrine_intro: [['herobrine', '💀', 'I WAS NEVER IN THE PATCH NOTES.'], ['orange', '!', "THEN YOU WON'T BE MISSED!"]],
  boss_herobrine_phase: [['herobrine', '⚡', 'YOU CANNOT DELETE A LEGEND.'], ['blue', '💧', "IT BLINKS! WATCH YOUR BACK!"]],
  boss_herobrine_last: [['herobrine', '⚡', 'NOW LOG OUT.']],
  boss_herobrine_defeat: [['herobrine', '💀', '*FZZZT...*\nTHE EYES... FADE...'], ['orange', '★', 'NOBODY WILL BELIEVE THIS.']],
  boss_victim_intro: [['victim', '!', 'H4C3R DRAWS. I SIGN EVERY FRAME.'], ['orange', '!', 'NOT THE LAST ONE!']],
  boss_victim_phase: [['victim', '⚡', 'IN THE BOX, I OWN EVERY FRAME.'], ['chosen', '⚡', 'NOT MINE.']],
  boss_victim_last: [['victim', '⚡', 'SIGN HERE. THE END.']],
  boss_victim_defeat: [['victim', '💧', 'MY BOX... IS OPEN...'], ['orange', '★', 'THEN WALK OUT WITH US.']],

  boss_virabot_swarm: [['virabot', '💀', 'INFECT. REPLICATE.'], ['cursor', '⚡', 'SELECT ALL. TRASH.']],

  // --- The four guards of the Box -------------------------------------------
  merc_squad_rollcall: [
    ['agent', '!', 'H4C3R PAYS WELL. NOBODY PASSES.'], ['ballista', '⚡', '8-BIT LOCK. FULL SALVO.'],
    ['primal', '!', '*GRRRAAAH!*\nHUNT!'], ['hazard', '💀', 'CAUTION: WE ARE THE HAZARD.']
  ],
  merc_squad_contract: [
    ['agent', '!', 'THE BOX STAYS SHUT.'], ['ballista', '★', 'BONUS IF IT DOES!'],
    ['primal', '⚡', 'SMASH TO PIXELS!'], ['hazard', '💀', 'KEEP OUT. FINAL NOTICE.']
  ],
  merc_tactic_agent_ballista: [['agent', '!', 'PAUSE. HOLD THE GRID.'], ['ballista', '⚡', 'ROCKET SALVO AWAY!']],
  merc_tactic_hazard_primal: [['hazard', '💀', 'WARNING: GAS.'], ['primal', '!', 'SPEAR THROUGH SMOKE!']],
  merc_tactic_ballista_hazard: [['ballista', '⚡', 'PIXEL BARRAGE!'], ['hazard', '⚡', 'DANGER: HIGH VOLTAGE.']],
  merc_tactic_primal_agent: [['primal', '!', 'HUNT! CORNER!'], ['agent', '!', 'CONTAINMENT ZONE.']],
  merc_vs_chosen: [['agent', '!', 'YOU BROKE OUT ONCE.'], ['chosen', '★', "NOW I'M BREAKING IN."], ['ballista', '?', 'THAT WAS MY TARGET?!']],
  merc_vs_orange: [['agent', '!', 'THE ORANGE ONE DRAWS. STAY SHARP.'], ['orange', '★', "THAT'S THE IDEA!"], ['hazard', '💧', 'CAUTION: FAST.']],
  merc_casualty_agent: [['agent', '💀', 'SIGNAL... LOST.'], ['ballista', '💧', 'AGENT DOWN! RETARGETING!'], ['hazard', '💀', 'SQUAD INTEGRITY: LOW.']],
  merc_casualty_ballista: [['ballista', '💀', 'GAME... OVER?!'], ['primal', '!', '*ROAR!*\nBIG BOOM GONE!']],
  merc_casualty_primal: [['primal', '💀', '*GRRAAH...*\nTIRED...'], ['agent', '!', 'RECALCULATING ODDS.']],
  merc_casualty_hazard: [['hazard', '💀', 'NOTICE: OUT OF ORDER.'], ['agent', '💧', 'HAZARD COMPROMISED.']],
  // Whoever is left standing last tells Orange who is in the Box.
  merc_squad_defeat: [['agent', '💧', "THE BOX... H4C3R'S IN THERE. ALONE."], ['orange', '★', 'NOT FOR LONG.']],
  merc_squad_defeat_ballista: [['ballista', '💧', 'NO CONTINUES... H4C3R IS IN THE BOX. ALONE.'], ['orange', '★', 'NOT FOR LONG.']],
  merc_squad_defeat_primal: [['primal', '💧', '*GRRUH...*\nSMALL ONE IN BOX. ALONE.'], ['orange', '★', 'NOT FOR LONG.']],
  merc_squad_defeat_hazard: [['hazard', '💧', 'NOTICE: H4C3R IS IN THE BOX. ALONE.'], ['orange', '★', 'NOT FOR LONG.']],

  // --- Calling a friend -----------------------------------------------------
  team_orange_red_1: [['red', '!', 'DIBS ON THE HORDE!'], ['orange', '★', 'LEAVE SOME FOR ME!']],
  team_orange_red_2: [['orange', '!', 'I NEED A SLAM HERE!'], ['red', '⚡', 'BONK INCOMING!']],
  team_orange_red_3: [['red', '⚡', 'I BROUGHT FISTS. BOTH.'], ['orange', '★', 'PERFECT AMOUNT!']],
  team_orange_blue_1: [['blue', '!', 'POTION BREWED! DRINK!'], ['orange', '★', 'TASTES LIKE PIXELS!']],
  team_orange_blue_2: [['blue', '★', 'SIDE EFFECT: WINNING.'], ['orange', '⚡', "I'LL TAKE TWO!"]],
  team_orange_blue_clutch: [['orange', '💧', 'BLUE! I NEED A REFILL!'], ['blue', '⚡', 'HEAL SPLASH! CHUG IT!']],
  team_orange_yellow_1: [['yellow', '⚡', 'REDSTONE TURRET SET!'], ['orange', '!', 'LIGHT THEM UP!']],
  team_orange_yellow_2: [['orange', '!', 'HOLD THE FLANK!'], ['yellow', '⚡', 'MATH SAYS WE WIN.']],
  team_orange_yellow_3: [['yellow', '?', 'I MADE A BUTTON.'], ['orange', '!', "DON'T PRESS IT YET!"]],
  team_orange_green_1: [['green', '🎵', 'DROP THE BLOCK BEAT!'], ['orange', '★', "THAT'S OUR SONG!"]],
  team_orange_green_2: [['orange', '!', 'STUN THE HORDE!'], ['green', '🎵', 'BASS, MEET BRAINS!']],
  team_orange_green_3: [['green', '🎵', 'ENCORE? ALWAYS.'], ['orange', '⚡', 'MAKE IT LOUD!']],
  team_orange_cursor_1: [['cursor', '!', 'CLICK. DRAG. YEET.'], ['orange', '★', 'STRAIGHT TO TRASH!']],
  team_orange_cursor_2: [['orange', '!', 'CLEAR THE SKY!'], ['cursor', '⚡', 'RIGHT-CLICK: PURGE.']],
  team_orange_cursor_3: [['cursor', '⚡', 'SELECTION EXPANDED.'], ['orange', '★', 'DELETE. NO UNDO!']],
  team_orange_chosen_1: [['chosen', '★', 'STAND BACK.'], ['orange', '⚡', 'STANDING BACK!']],
  team_orange_chosen_2: [['orange', '!', 'TAKE THE BIG ONE!'], ['chosen', '★', 'ALREADY DONE.']],
  team_orange_chosen_3: [['chosen', '★', 'NO BOX HOLDS US.'], ['orange', '★', 'NOT ANY MORE!']],
  team_orange_king_1: [['king', '★', 'MY TURN TO HELP.'], ['orange', '⚡', 'ROYAL COVER FIRE!']],
  team_orange_king_2: [['orange', '!', 'WE NEED A WALL!'], ['king', '⚡', 'BLOCKS: STAND.']],
  team_orange_king_3: [['king', '★', 'NO LOOP TODAY.'], ['orange', '★', 'WE WRITE THIS ONE!']],
  team_orange_purple_1: [['purple', '⚡', 'ELYTRA INCOMING!'], ['orange', '★', 'SMOOTH LANDING, PURPLE!']],
  team_orange_purple_2: [['purple', '!', 'SKY SUPPORT HERE!'], ['orange', '★', 'RIGHT ON TIME!']],
  team_purple_king_hi: [['purple', '★', 'HI, KING!'], ['king', '★', 'HI, PURPLE!']],
  team_allies_assemble: [
    ['orange', '★', 'STICK SQUAD: ASSEMBLE!'], ['red', '!', 'DIBS ON FRONT LINE!'],
    ['blue', '⚡', 'POTIONS FOR ALL!'], ['green', '🎵', 'DROP THE BLOCK BEAT!']
  ],

  // --- The rule of each stage, said by somebody who has seen it (rule_book.js) --
  rule_1: [['orange', '!', "SOMEONE'S POINTING. HIT THAT ONE!"]],
  rule_2: [['red', '!', 'THAT LINE FREEZES THEM! GO!']],
  rule_3: [['red', '!', 'KEEP THEM OFF OUR FILE!']],
  rule_4: [['blue', '!', 'THE BEAM FOLLOWS YOU. USE IT!']],
  rule_6: [['yellow', '★', 'WALK THE LITTLE ONE OUT! STAY CLOSE!']],
  rule_7: [['blue', '!', 'WHEN THE FLOOR GLOWS, MOVE!']],
  rule_8: [['green', '🎵', 'READ THE PROMPT. PLAY THAT MOVE!']],
  rule_9: [['yellow', '⚡', "THEY'RE ON ONE WIRE. ZAP ONE, ZAP TWO!"]],
  rule_12: [['cursor', '!', 'CLOSE THE TAB. THEN THE ZOMBIES.']],
  rule_13: [['purple', '!', 'LOOK DOWN! ONLY ONE HAS A SHADOW!']],
  rule_14: [['green', '⚡', 'FIGHT ON THE HASH! IT DOUBLES YOU!']],
  rule_18: [['yellow', '!', 'THAT ONE HAS A KEY! AFTER IT!']],
  rule_20: [['purple', '!', 'WAIT FOR THE WIND. THEN HIT!']],
  rule_23: [['blue', '★', 'ICE FLOOR! LET THEM SLIDE!']],
  rule_24: [['yellow', '!', 'WATCH THE SAND. HIT WHAT MOVES!']],
  rule_25: [['red', '!', 'SAVE THE HOUSES!']],
  rule_27: [['green', '🎵', 'IT PLAYS YOUR MOVES BACK!']],
  rule_28: [['cursor', '!', 'STAY ON THE RED DOT.']],
  rule_29: [['cursor', '!', 'TWO TABS. HIT THE SWITCH.']],
  rule_30: [['green', '🎵', 'THEY MOVE ON THE BEAT. SO DO WE!']],
  rule_31: [['blue', '?', 'READ THE SLIDE BEFORE YOU STEP ON IT!']],
  rule_32: [['chosen', '!', "RUN. DON'T LOOK BACK."]],
  foe_smudge: [['purple', '!', 'IT RUBS OUT LINES! GIVE IT ONE!']],
  foe_copycat: [['green', '?', 'IT DOES WHAT YOU DO. DO SOMETHING ELSE!']],

  // --- Zombies, and whoever is near enough to answer --------------------------
  zombie_retort_ending: [['zombie', '💧', 'NOTHING... EVER... ENDS...'], ['orange', '★', "WE'RE WORKING ON IT!"]],
  zombie_retort_sequel: [['zombie', '?', 'AM I... IN THE SEQUEL?'], ['orange', '!', 'NOT IF I DRAW IT.']],
  zombie_retort_brains: [['zombie', '💀', 'BRAINS.PNG...'], ['orange', '★', '404: FILE NOT FOUND!']],
  zombie_retort_update: [['zombie', '💀', 'BAD UPDATE APPLIED...'], ['orange', '⚡', 'ROLLBACK INCOMING!']],
  zombie_retort_corrupt: [['zombie', '💀', 'SECTOR CORRUPTED...'], ['orange', '★', 'CLEAN REFORMAT!']],
  zombie_retort_ram: [['zombie', '💧', 'NEED MORE RAM...'], ['red', '⚡', 'DOWNLOAD A FIST!']],
  zombie_retort_undelete: [['zombie', '?', 'UNDELETE ME PLS...'], ['cursor', '⚡', 'TRASH ALREADY EMPTIED.']],
  zombie_retort_cache: [['zombie', '💧', 'CACHE MISS... BRRR...'], ['yellow', '⚡', 'CACHE PURGED, GHOUL!']],
  zombie_retort_buffer: [['zombie', '💀', 'BUFFER OVERFLOWWWW...'], ['chosen', '★', 'STACK EMPTY.']],
  zombie_retort_lag: [['zombie', '💧', 'FRAME DROP... LAG...'], ['green', '🎵', '60 FPS DROPKICK!']],
  zombie_retort_folder: [['zombie', '?', 'WRONG FOLDER... UH OH...'], ['king', '⚡', 'ROYAL EVICTION!']],
  zombie_retort_heap: [['zombie', '💧', 'OUT OF HEAP MEMORY...'], ['blue', '⚡', 'GARBAGE COLLECTED!']]
};

/** What Orange says in a fight (fight_talk.js), taking the next line of a list each time. */
export const QUIPS = Object.freeze({
  opening: ['WHO TOOK MY LAST FRAME?!'],
  next: ['NEXT PAGE!', "PENCIL'S SHARP. LET'S GO!", 'STAY ON THE TRAIL!'],
  combo10: ['10 HITS! KEEP DRAWING!', '10 HITS! CLEAN LINES!'],
  combo20: ['20 HITS! STICK-TACULAR!', '20 HITS! NO ERASER NEEDED!'],
  combo30: ['30 HITS! UNSTOPPABLE!', '30 HITS! FRAME THIS ONE!'],
  slam: ['SLAM DUNK!', 'SEISMIC SLAM!', 'SPLAT. NEXT PAGE!'],
  lowHealth: ["I'M FADING... NOT DONE YET!", 'CLUTCH TIME!\nNOT GIVING UP!', 'JUST A SMUDGE. KEEP GOING!'],
  lowHealthBlue: ['BLUE! I NEED A REFILL!', 'POTION, BLUE! ANYTIME!'],
  // A boss is dizzy after its big attack, or the arena has just hit it.
  bossOpen: ["IT'S OPEN! HIT IT NOW!", "NOW! WHILE IT'S DIZZY!", 'THERE! GO, GO, GO!'],
  bossLure: ['IT DROPPED THAT ON ITSELF!', 'THANKS FOR THE HELP, BIG GUY!'],
  // Landing back on the ground after a fall.
  fall: ['WHOA! MIND THE GAP!', 'STILL COUNTS AS A LANDING.', 'WHO DREW A HOLE THERE?!']
});
