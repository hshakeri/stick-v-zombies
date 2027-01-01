// ============================================================================
// One row per boss, shared by both editions (2D and 3D).
//
// Everything about a boss that other files need to agree on lives here: its
// name and labels, campaign stage, speech badge and aliases, voice, turn rate,
// weapon drops, trophy pedestal, secret-boss intro and death lines. The Boss
// Rush roster, trophy monuments, turn-rate table, speech badges and spawn
// aliases are all derived from these rows.
//
// Adding a boss: its own module (AI + art), one row below, and a creative
// spawn <option> in each edition (tests/boss-registry.test.mjs checks those).
// HP stays in each boss class, next to the attacks it balances.
//
// Row fields:
//   type          canonical enemy type (waves.spawnZombie key)
//   name          uppercase display name (Boss Rush, banners)
//   title         title-case name (trophy monuments)
//   stage         campaign stage where the boss is fought (secret bosses: where they are launched)
//   secret        true for secret bosses (launched from the pills, rush rounds at the end)
//   finale        the secret finale (rush label says so)
//   group         member of a squad row (no own rush round, pedestal or pill)
//   badge         speech badge
//   speakers      other speaker ids that use this badge and priority
//   cast          extra speakers that belong to this boss's story, with their own badges
//   aliases       other names a spawn request may use for this boss
//   speechPriority  bubble priority for this boss's lines
//   voice         bubble style ('shout' | 'cyber' | 'pixel'); omitted = picked from the line
//   turnRate      3D yaw easing (per second); omitted = BOSS_WEIGHT_TURN_RATES.default
//   weapons       weapons unlocked by defeating it
//   trophy        Trophy Room pedestal { label, icon, color }; the colour also marks the boss's speech
//   color         speech colour for a boss without a pedestal
//   intro         secret-boss arrival { banner, line }
//   death         game-over line, with deathBy [[/action pattern/, line], ...] checked first
// ============================================================================

const BOSS_ROWS = [
  {
    type: 'titan_boss', name: 'TITAN UNDEAD', title: 'Titan Undead', stage: 5,
    badge: '🗿 TITAN', speakers: ['titan'], speechPriority: 5, voice: 'shout', turnRate: 8,
    trophy: { label: 'TITAN', icon: 'T', color: '#8cff66' },
    death: 'The Second Coming was smashed by Titan Undead'
  },
  {
    type: 'dark_lord', name: 'THE DARK LORD', title: 'The Dark Lord', stage: 10,
    badge: '⚔️ DARK LORD', speakers: ['darkLord'], speechPriority: 4, voice: 'shout', turnRate: 15,
    weapons: ['vira_blades'],
    trophy: { label: 'DARK LORD', icon: 'DL', color: '#ff3344' },
    death: 'The Second Coming was struck down by The Dark Lord'
  },
  {
    type: 'king_orange', name: 'KING ORANGE', title: 'King Orange', stage: 11,
    badge: '👑 KING ORANGE', speakers: ['kingOrange'], speechPriority: 4, turnRate: 11,
    weapons: ['staff'],
    trophy: { label: 'KING FREED', icon: 'KO', color: '#ff8a22' },
    death: "The Second Coming was blasted by King Orange's Command Staff"
  },
  {
    type: 'director_kaboom', name: 'DIRECTOR KABOOM', title: 'Director Kaboom', stage: 15,
    badge: '🧨 DIRECTOR KABOOM', speakers: ['directorKaboom'], speechPriority: 4, voice: 'shout', turnRate: 9.5,
    trophy: { label: 'DIRECTOR KABOOM', icon: 'DK', color: '#ff7a5c' },
    death: 'The Second Coming was blown up by Director Kaboom'
  },
  {
    type: 'giant_cat', name: 'GIANT CAT', title: 'Giant Cat', stage: 16,
    badge: '🐾 GIANT CAT', speakers: ['giantCat'], speechPriority: 4, voice: 'shout', turnRate: 14,
    trophy: { label: 'GIANT CAT', icon: 'CAT', color: '#ffb15f' },
    death: 'The Second Coming was swiped off the desktop by Giant Cat'
  },
  {
    type: 'lucky_orb', name: 'THE LUCKY ORB', title: 'The Lucky Orb', stage: 17,
    badge: '🔮 LUCKY ORB', speakers: ['luckyOrb'], speechPriority: 4, voice: 'shout',
    weapons: ['eraser'],
    trophy: { label: 'LUCKY ORB', icon: '●', color: '#ffe06b' },
    death: 'The Second Coming was crushed by The Lucky Orb'
  },
  {
    type: 'foldwing', name: 'FOLDWING', title: 'Foldwing', stage: 19,
    badge: '🐉 FOLDWING', speakers: ['foldwing'], speechPriority: 5, voice: 'shout', turnRate: 8.5,
    trophy: { label: 'FOLDWING', icon: 'FW', color: '#c9b2ff' },
    death: 'The Second Coming was launched by Foldwing',
    deathBy: [[/breath/, "The Second Coming was drowned in Foldwing's Ink"]]
  },
  {
    type: 'light_sleeper', name: 'THE LIGHT SLEEPER', title: 'The Light Sleeper', stage: 21,
    badge: '😴 THE LIGHT SLEEPER', speakers: ['THE LIGHT SLEEPER'], speechPriority: 5, voice: 'shout', turnRate: 7.5,
    trophy: { label: 'LIGHT SLEEPER', icon: 'LS', color: '#22d3ee' },
    death: 'The Second Coming was crushed by The Light Sleeper',
    deathBy: [
      [/sonic/, "The Second Coming was obliterated by The Light Sleeper's Sonic Boom"],
      [/slam/, "The Second Coming was flattened by The Light Sleeper's Pillow"]
    ]
  },
  {
    type: 'old_tock', name: 'OLD TOCK', title: 'Old Tock', stage: 22,
    badge: '🕰️ OLD TOCK', speakers: ['OLD TOCK'],
    speechPriority: 5, voice: 'shout', turnRate: 11,
    trophy: { label: 'OLD TOCK', icon: 'OT', color: '#f97316' },
    death: 'The Second Coming blinked and was ambushed by Old Tock',
    deathBy: [
      [/root/, "The Second Coming was snared by Old Tock's roots"],
      [/surge/, "The Second Coming was overwhelmed by Old Tock's Heart Surge"]
    ]
  },
  {
    type: 'long_error', name: 'THE LONG ERROR', title: 'The Long Error', stage: 26,
    badge: '⚠️ THE LONG ERROR', speakers: ['THE LONG ERROR'],
    aliases: ['long_error_boss'], speechPriority: 5, voice: 'shout', turnRate: 12,
    trophy: { label: 'LONG ERROR', icon: 'LE', color: '#e879f9' },
    death: "The Second Coming was ambushed by The Long Error's Void Blink",
    deathBy: [
      [/chunk/, "The Second Coming was crushed by The Long Error's Chunk of Screen"],
      [/scream|rift/, "The Second Coming was consumed by The Long Error's Rift Scream"]
    ]
  },
  {
    type: 'mercenary_squad', name: 'ROCKET CORP MERCENARIES', title: 'Rocket Corp Mercenaries', stage: 33,
    trophy: { label: 'MERCENARIES', icon: 'RC', color: '#ff6b00' }
  },
  {
    type: 'mercenary_agent', name: 'AGENT', title: 'Agent', stage: 33, group: 'mercenary_squad',
    badge: '🕶️ AGENT', color: '#7f8ea3', speakers: ['agent'], speechPriority: 2, voice: 'pixel', turnRate: 14,
    weapons: ['toolbar_staff'],
    death: 'The Second Coming was paused & erased by Agent'
  },
  {
    type: 'mercenary_ballista', name: 'BALLISTA', title: 'Ballista', stage: 33, group: 'mercenary_squad',
    badge: '🚀 BALLISTA', color: '#3f8cff', speakers: ['ballista'], speechPriority: 2, voice: 'pixel', turnRate: 9,
    weapons: ['pixel_bazooka'],
    death: "The Second Coming was blown up by Ballista's 8-Bit Bazooka"
  },
  {
    type: 'mercenary_primal', name: 'PRIMAL', title: 'Primal', stage: 33, group: 'mercenary_squad',
    badge: '🪓 PRIMAL', color: '#c2703a', speakers: ['primal'], speechPriority: 2, voice: 'pixel', turnRate: 16,
    weapons: ['stone_spear'],
    death: 'The Second Coming was speared by Primal'
  },
  {
    type: 'mercenary_hazard', name: 'HAZARD', title: 'Hazard', stage: 33, group: 'mercenary_squad',
    badge: '☣️ HAZARD', color: '#d4c20a', speakers: ['hazard'], speechPriority: 2, voice: 'pixel', turnRate: 11,
    weapons: ['hazard_sign'],
    death: 'The Second Coming was electrocuted by Hazard'
  },
  {
    type: 'h4c3r', name: 'H4C3R', title: 'H4C3R', stage: 34,
    badge: '👾 H4C3R', speechPriority: 5, voice: 'cyber', turnRate: 15,
    trophy: { label: 'H4C3R', icon: 'H4', color: '#67e8f9' },
    death: 'The Second Coming was deleted from the system by H4C3R'
  },
  {
    type: 'chef_scorch', name: 'CHEF SCORCH', title: 'Chef Scorch', stage: 18, secret: true,
    badge: '🍳🔥 CHEF SCORCH', color: '#ff7a3c', speakers: ['CHEF SCORCH'],
    cast: { cured_chef: '🥣 CHEF', chef: '🥣 CHEF', CHEF: '🥣 CHEF' },
    aliases: ['chef_boss'], speechPriority: 5, voice: 'shout', turnRate: 10.5,
    weapons: ['staff', 'stone_spear'], pillClass: 'chef-boss-pill',
    intro: { banner: '🍳🔥 SECRET BOSS: CHEF SCORCH! 🔥🍳' },
    death: 'The Second Coming was flattened by Chef Scorch',
    deathBy: [
      [/cleaver/, "The Second Coming was chopped by Chef Scorch's Spinning Cleaver"],
      [/fire/, "The Second Coming was fried by Chef Scorch's Bouncing Meatball"]
    ]
  },
  {
    type: 'nobody_boss', name: 'NOBODY', title: 'Nobody', stage: 25, secret: true,
    badge: '🎩 NOBODY', color: '#8fb4ff', speakers: ['nobody'], speechPriority: 5, voice: 'shout', turnRate: 16,
    weapons: ['vira_blades', 'staff'],
    intro: { banner: '🎩 SECRET BOSS: NOBODY! 🎩' },
    death: 'The Second Coming was beaten by Nobody',
    deathBy: [[/pillar/, 'The Second Coming was struck by lightning. Nobody saw it coming']]
  },
  {
    type: 'victim_boss', name: 'VICTIM', title: 'Victim', stage: 33, secret: true, finale: true,
    badge: '🕵️ VICTIM', color: '#c0394b', speakers: ['victim'], speechPriority: 5, voice: 'pixel', turnRate: 13,
    weapons: ['toolbar_staff', 'pixel_bazooka', 'stone_spear', 'hazard_sign'],
    intro: { banner: '🕵️ SECRET BOSS: VICTIM! 🕵️' }
  }
];

const freezeRow = (row) => {
  for (const key of ['speakers', 'aliases', 'weapons', 'deathBy']) if (row[key]) Object.freeze(row[key]);
  for (const key of ['cast', 'trophy', 'intro']) if (row[key]) Object.freeze(row[key]);
  return Object.freeze(row);
};

export const BOSS_REGISTRY = Object.freeze(BOSS_ROWS.map(freezeRow));

const BY_TYPE = new Map(BOSS_REGISTRY.map((row) => [row.type, row]));

/** The registry row for a boss type, or null. */
export function getBossRow(type) {
  return BY_TYPE.get(type) || null;
}

// ---------------------------------------------------------------------------
// Spawn requests
// ---------------------------------------------------------------------------
const ALIAS_TO_TYPE = new Map();
for (const row of BOSS_REGISTRY) for (const alias of row.aliases || []) ALIAS_TO_TYPE.set(alias, row.type);

/** Canonical boss type for a spawn request ('chef_boss' -> 'chef_scorch'); other requests pass through. */
export function resolveBossType(requested) {
  return ALIAS_TO_TYPE.get(requested) || requested;
}

/** Secret bosses, in campaign order (quick-jump pills and the end of Boss Rush). */
export const SECRET_BOSSES = Object.freeze(BOSS_REGISTRY.filter((row) => row.secret));

/** Stage a secret boss is launched on (unknown types go to the Rocket Corp finale stage). */
export function secretBossStage(type) {
  return getBossRow(type)?.stage ?? 33;
}

/** Quick-jump pill text for a secret boss, e.g. '👁️ SECRET: Nobody'. */
export function secretBossPillLabel(row) {
  return `${row.badge.split(' ')[0]} SECRET: ${row.title}`;
}

// ---------------------------------------------------------------------------
// Derived tables (shapes kept from the hand-written versions they replace)
// ---------------------------------------------------------------------------
const rushLabel = (row) => (row.secret ? (row.finale ? 'SECRET FINALE: ' : 'SECRET: ') + row.name : row.name);
const RUSH_ROWS = [...BOSS_REGISTRY.filter((row) => !row.group && !row.secret), ...SECRET_BOSSES];

export const BOSS_RUSH_ROWS = Object.freeze(RUSH_ROWS.map((row, i) => Object.freeze({
  round: i + 1, stage: row.stage, bossType: row.type, label: rushLabel(row)
})));

/**
 * The hall at the end: ten of them on the floor, in the order they were met, five on the
 * gallery. The secret ones stand there too, under a sheet until somebody finds them.
 */
const TROPHY_ROWS = [...BOSS_REGISTRY.filter((row) => row.trophy && !row.secret && !row.group), ...SECRET_BOSSES];
export const GALLERY_Y = -205;
const TROPHY_SPOTS = [...[-830, -705, -580, -455, -330, 330, 455, 580, 705, 830].map((x) => [x, 0]), ...[-690, -490, 470, 610, 750].map((x) => [x, GALLERY_Y])];

export const TROPHY_MONUMENT_ROWS = Object.freeze(TROPHY_ROWS.map((row, i) => Object.freeze({
  x: TROPHY_SPOTS[i][0], y: TROPHY_SPOTS[i][1], stage: row.stage, bossType: row.type, label: row.title, secret: row.secret === true
})));

export const BOSS_TURN_RATES = Object.freeze(Object.fromEntries(
  BOSS_REGISTRY.filter((row) => row.turnRate).map((row) => [row.type, row.turnRate])
));

export const BOSS_WEAPON_DROPS = Object.freeze(Object.fromEntries(
  BOSS_REGISTRY.filter((row) => row.weapons).map((row) => [row.type, row.weapons])
));

// ---------------------------------------------------------------------------
// Speech
// ---------------------------------------------------------------------------
const speakerKeys = (row) => [row.type, ...(row.speakers || [])];

/** Speaker id -> badge for every boss, its aliases and its cast. */
export const BOSS_SPEAKER_BADGES = Object.freeze(Object.fromEntries(BOSS_REGISTRY.flatMap((row) => [
  ...(row.badge ? speakerKeys(row).map((key) => [key, row.badge]) : []),
  ...Object.entries(row.cast || {})
])));

const COLOR_BY_SPEAKER = new Map();
const PRIORITY_BY_SPEAKER = new Map();
const VOICE_BY_SPEAKER = new Map();
const normalizeSpeaker = (id) => String(id || '').toLowerCase().replace(/[-\s]+/g, '_');
for (const row of BOSS_REGISTRY) {
  for (const key of [...speakerKeys(row), ...Object.keys(row.cast || {})]) {
    if (row.speechPriority) PRIORITY_BY_SPEAKER.set(key, row.speechPriority);
  }
  const color = row.color || row.trophy?.color;
  if (color) for (const key of [...speakerKeys(row), row.name]) COLOR_BY_SPEAKER.set(normalizeSpeaker(key), color);
  // The boss's own voice only: its cast speaks in whatever style their lines ask for.
  for (const key of speakerKeys(row)) if (row.voice) VOICE_BY_SPEAKER.set(normalizeSpeaker(key), row.voice);
}

/** Bubble priority for a boss speaker id (exact id), or 0 when it is not a boss. */
export function bossSpeechPriority(speakerId) {
  return PRIORITY_BY_SPEAKER.get(speakerId) || 0;
}

/** Bubble colour for a boss speaker id (any case, '-'/' ' or '_'), or null. */
export function bossSpeakerColor(speakerId) {
  return COLOR_BY_SPEAKER.get(normalizeSpeaker(speakerId)) || null;
}

/** Bubble style for a boss speaker id (any case, '-'/' ' or '_'), or null. */
export function bossVoice(speakerId) {
  return VOICE_BY_SPEAKER.get(normalizeSpeaker(speakerId)) || null;
}

/** Every id a spawn or speech payload may use to name a boss. */
export const BOSS_ENTITY_IDS = Object.freeze(new Set(BOSS_REGISTRY.flatMap((row) => [
  ...speakerKeys(row), ...(row.aliases || [])
]).map((id) => id.toLowerCase())));

// ---------------------------------------------------------------------------
// Game over
// ---------------------------------------------------------------------------
/** Death line for a boss attacker type and its current action, or null for non-bosses. */
export function bossDeathMessage(type, action = '') {
  const row = getBossRow(type);
  if (!row?.death) return null;
  for (const [pattern, line] of row.deathBy || []) if (pattern.test(action)) return line;
  return row.death;
}
