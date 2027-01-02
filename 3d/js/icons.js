// ============================================================================
// Our own little pictures, in place of emoji: the files on the walls, the perks, the
// upgrades, the weapons and what falls to the floor. Drawn once as shapes in a box of
// 100 x 100, in the ink of the rooms, for the canvas (drawIcon), the page (iconSVG) and,
// through the canvas, for 3D. They look the same on every device.
// ============================================================================
const INK = '#1a1c2e';
const PAPER = '#fff6dc';
const GOLD = '#ffc83d';
const RED = '#ff5d5d';
const PINK = '#ff8fb0';
const ROSE = '#ff5d78';
const ORANGE = '#ff9d3c';
const GREEN = '#59c98a';
const BLUE = '#58b8ff';
const SKY = '#8ed8ff';
const VIOLET = '#9b7bff';
const STEEL = '#c9d3e6';
const GREY = '#8792b5';
const NIGHT = '#39406b';
const WOOD = '#c98a4b';
const BARK = '#8c5a3a';
const WHITE = '#ffffff';

// --- Outlines ----------------------------------------------------------------------
const n = (v) => Math.round(v * 10) / 10;
const C = (x, y, r, ry = r) => `M${n(x - r)} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z`;
const R = (x, y, w, h, r = 0) => (r ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`);
const P = (...xy) => { let d = ''; for (let i = 0; i < xy.length; i += 2) d += `${i ? 'L' : 'M'}${xy[i]} ${xy[i + 1]}`; return `${d}Z`; };
const starOf = (x, y, r, points = 5, inner = 0.45, turn = -90) => P(...Array.from({ length: points * 2 }, (_, i) => {
  const a = ((turn + (i * 180) / points) * Math.PI) / 180;
  const q = i % 2 ? r * inner : r;
  return [n(x + Math.cos(a) * q), n(y + Math.sin(a) * q)];
}).flat());

// --- Shapes: { d, fill, line, w, dash } ---------------------------------------------
/** Filled, with the ink line. */
const s = (d, fill, w = 5) => ({ d, fill, line: INK, w });
/** Filled only. */
const f = (d, fill) => ({ d, fill });
/** A line only. */
const l = (d, line = INK, w = 5, dash) => ({ d, line, w, dash });
/** A coloured line with ink around it. */
const wire = (d, line, w = 7) => [l(d, INK, w + 7), l(d, line, w)];

// --- Parts that come more than once ---------------------------------------------------
const pencil = [s('M78 10L92 24L44 72L24 78L30 58Z', ORANGE), f('M30 58L44 72L24 78Z', '#ffe2b5'), f('M24 78L27 69L33 75Z', INK), s('M70 18L78 10Q84 6 90 12Q96 18 92 24L84 32Z', PINK, 4), l('M36 54L74 16', '#ffc98a', 3)];
const padlock = [...wire('M32 46V33a18 18 0 0 1 36 0V46', STEEL, 7), s(R(22, 43, 56, 46, 9), RED), f(C(50, 61, 6), INK), f(P(46, 61, 54, 61, 57, 77, 43, 77), INK), f(R(29, 50, 16, 5, 2.5), '#ffffff88')];
const warning = [s('M50 10Q54 10 57 15L92 78Q95 86 86 87H14Q5 86 8 78L43 15Q46 10 50 10Z', GOLD)];
const heart = (fill) => [s('M50 88C14 62 7 46 10 31C15 11 40 11 50 30C60 11 85 11 90 31C93 46 86 62 50 88Z', fill), l('M22 34Q24 24 34 24', '#ffffffaa', 5)];
const key = (x = 0, y = 0) => [l(C(30 + x, 32 + y, 14), INK, 17), ...wire(`M${41 + x} ${43 + y}L${80 + x} ${82 + y}M${62 + x} ${64 + y}L${73 + x} ${53 + y}M${75 + x} ${77 + y}L${86 + x} ${66 + y}`, GOLD, 8), l(C(30 + x, 32 + y, 14), GOLD, 9)];
const person = (x, y, color, k = 1) => [s(`M${x - 17 * k} ${y + 50 * k}Q${x - 17 * k} ${y + 20 * k} ${x} ${y + 20 * k}Q${x + 17 * k} ${y + 20 * k} ${x + 17 * k} ${y + 50 * k}Z`, color, 4.5), s(C(x, y, 15 * k), color, 4.5)];
const openDoor = [s(R(18, 8, 58, 84, 4), NIGHT), f(R(25, 15, 44, 77), '#ffe089'), f(P(25, 92, 69, 92, 58, 78, 34, 78), '#fff3c4'), s(P(74, 13, 46, 22, 46, 97, 74, 90), '#b5713f'), s(C(52, 60, 3.6), GOLD, 2.6)];
const door = [s(R(22, 8, 56, 84, 5), '#b5713f'), s(R(32, 18, 36, 27, 3), '#d08c55', 3.6), s(R(32, 55, 36, 27, 3), '#d08c55', 3.6), s(C(69, 50, 4), GOLD, 3)];
const note = [s('M38 76V20L86 9V66H78V28L46 35V76Z', VIOLET, 4), s(C(33, 77, 13, 10), VIOLET, 4), s(C(73, 67, 13, 10), VIOLET, 4)];
const cracker = [l('M70 31Q86 26 82 12', INK, 5), s(P(18, 62, 62, 18, 82, 38, 38, 82), RED), f(P(27, 53, 34, 46, 54, 66, 47, 73), GOLD), f(P(46, 34, 53, 27, 73, 47, 66, 54), GOLD), s(P(18, 62, 62, 18, 82, 38, 38, 82), null), s(starOf(83, 12, 11), '#ffe14d', 3)];
const bolt = (fill) => [s(P(58, 6, 20, 54, 46, 54, 34, 94, 82, 40, 55, 40, 70, 6), fill)];
const cloud = (fill) => s('M26 66A18 18 0 0 1 25 31A23 23 0 0 1 67 24A21 21 0 0 1 76 66Z', fill);
const sheetOfPaper = [s('M20 8H80V74L64 92H20Z', PAPER), s('M80 74H64V92Z', '#d8cfae', 4)];

export const ICONS = Object.freeze({
  // --- The files on the walls -----------------------------------------------------------
  bin: [l('M39 19V10H61V19', INK, 5), s('M24 30H76L71 90H29Z', STEEL), l('M39 42L41 78M61 42L59 78M50 42V78', GREY, 5), s(R(16, 18, 68, 13, 4), GREY)],
  computer: [s('M40 66H60L64 84H36Z', GREY), s(R(10, 12, 80, 56, 7), '#d9dded'), f(R(18, 20, 64, 40, 3), '#2b7de9'), f(P(18, 20, 46, 20, 18, 50), '#ffffff40'), s(R(26, 81, 48, 9, 4), '#d9dded')],
  ajar: openDoor,
  door,
  folder: [s('M8 28Q8 20 16 20H38L47 30H84Q92 30 92 38V78Q92 86 84 86H16Q8 86 8 78Z', '#dd9c26'), s('M8 46Q8 40 14 40H86Q92 40 92 46V78Q92 86 84 86H16Q8 86 8 78Z', GOLD)],
  secret: [s('M8 28Q8 20 16 20H38L47 30H84Q92 30 92 38V78Q92 86 84 86H16Q8 86 8 78Z', '#5b3f9c'), s('M8 46Q8 40 14 40H86Q92 40 92 46V78Q92 86 84 86H16Q8 86 8 78Z', VIOLET), l('M41 56Q41 48 50 48Q59 48 59 56Q59 62 50 65V69', PAPER, 6), f(C(50, 78, 3.6), PAPER)],
  blocks: [s(R(8, 51, 40, 38, 5), ROSE), s(R(52, 51, 40, 38, 5), BLUE), s(R(30, 11, 40, 38, 5), GOLD), l('M38 20H52M16 60H28M60 60H72', '#ffffff99', 5)],
  runner: [s(R(10, 10, 80, 80, 7), PAPER), l('M55 41L47 60L60 70L53 86M47 60L30 74M53 47L70 54M53 47L36 42', '#ff7a1a', 7), l(C(58, 30, 8.5), '#ff7a1a', 6), l('M18 34H30M16 46H26M18 58H28', '#c9bfdc', 4)],
  film: [s(R(6, 20, 88, 60, 5), '#2b2f4d'), l('M12 28H90M12 72H90', PAPER, 5, '0.1 11'), f(R(14, 36, 21, 28, 2), PAPER), f(R(40, 36, 21, 28, 2), GOLD), f(R(66, 36, 21, 28, 2), PAPER)],
  export: [s(R(6, 24, 56, 52, 6), NIGHT), f(P(24, 36, 46, 50, 24, 64), PAPER), s(P(54, 42, 70, 42, 70, 27, 95, 50, 70, 73, 70, 58, 54, 58), GREEN)],
  camera: [s(C(26, 24, 12), STEEL), s(C(51, 22, 13), STEEL), s(P(62, 50, 92, 34, 92, 80, 62, 66), BLUE), s(R(8, 36, 56, 44, 8), NIGHT), f(C(22, 50, 5.5), RED), l('M34 50H52M22 66H52', GREY, 5)],
  horse: [l('M44 24L36 46', BARK, 9), s('M18 50Q18 42 28 42L42 40L54 16L66 10L66 20L78 30L74 38L62 36L60 56L64 76H52L49 62H34L31 76H19Z', WOOD), l('M50 22L42 42', BARK, 6), f(C(64, 25, 3), INK), s(R(10, 74, 62, 8, 3), BARK, 4), s(C(22, 86, 8), GOLD, 4), s(C(60, 86, 8), GOLD, 4)],
  shield: [s('M50 8L86 20V46Q86 78 50 94Q14 78 14 46V20Z', BLUE), f('M50 15V86Q79 73 79 46V25Z', '#8fd2ff'), ...wire('M33 50L46 63L68 37', WHITE, 7)],
  lock: padlock,
  gold: [s(P(34, 20, 66, 20, 76, 48, 24, 48), GOLD), s(P(13, 54, 41, 54, 50, 84, 4, 84), ORANGE), s(P(59, 54, 87, 54, 96, 84, 50, 84), ORANGE), l('M38 28H60M17 62H34M63 62H80', '#fff1bd', 5)],
  button: [s(R(10, 46, 80, 42, 6), GREY), s('M28 30A22 18 0 0 1 72 30V44A22 11 0 0 1 28 44Z', '#d93a4a'), s(C(50, 30, 22, 12), RED, 4), l('M20 68H80', '#6a7599', 6), f(C(42, 27, 6, 3), '#ffffff99')],
  zip: [s('M20 8H62L80 26V92H20Z', PAPER), s('M62 8V26H80Z', '#d8cfae', 4), l('M40 10V60', INK, 12), l('M40 12V58', GOLD, 6, '5 4'), s(R(32, 56, 16, 22, 4), STEEL, 4)],
  unsynced: [cloud('#dfe8ff'), s(P(56, 44, 34, 74, 48, 74, 40, 97, 68, 64, 54, 64, 64, 44), GOLD, 4)],
  script: [s(R(16, 24, 70, 68, 5), PAPER), l('M28 52H74M28 66H74M28 80H56', '#b7aecb', 5), s(P(12, 22, 84, 8, 88, 22, 16, 36), NIGHT, 4.5), f(P(26, 20.5, 36, 18.5, 42, 27.5, 32, 29.5), WHITE), f(P(50, 16, 60, 14, 66, 23, 56, 25), WHITE), s(R(16, 30, 70, 13, 3), NIGHT, 4.5), f(P(28, 32.5, 38, 32.5, 33, 40.5, 23, 40.5), WHITE), f(P(52, 32.5, 62, 32.5, 57, 40.5, 47, 40.5), WHITE), f(P(74, 32.5, 83.5, 32.5, 80, 40.5, 70, 40.5), WHITE)],
  catnap: [s('M8 66Q8 42 34 40Q62 36 78 48Q94 58 92 74Q90 90 72 90H26Q8 88 8 66Z', ORANGE), s('M20 46L18 24L34 36Q42 33 50 36L64 24L64 48Q66 68 42 70Q18 68 20 46Z', '#ffb35c'), l('M28 52Q32 56 36 52M46 52Q50 56 54 52', INK, 4), f(P(38, 57, 45, 57, 41.5, 61), ROSE), l('M70 52L74 60M80 56L83 63', '#c2602a', 5), l('M72 8H86L74 20H88M90 24H98L91 31H99', '#8fa4d8', 4.5)],
  replay: [...wire('M76 30A34 34 0 1 0 84 54', ORANGE, 9), s(P(60, 32, 88, 40, 86, 12), ORANGE, 4), s(P(41, 34, 68, 50, 41, 66), PAPER, 4)],
  die: [s(R(12, 12, 76, 76, 16), WHITE), ...[[32, 32], [68, 68], [68, 32], [32, 68], [50, 50]].map(([x, y]) => f(C(x, y, 7.5), '#e53950'))],
  orb: [s(C(50, 52, 39), '#ef8f1c'), s('M11 52a39 39 0 0 1 78 0Z', GOLD), ...wire('M12 52H88', '#fff1bd', 6), f(C(50, 72, 8), PAPER), l('M26 36Q31 24 42 21', '#ffffffbb', 5)],
  chip: [l('M34 24V10M50 24V10M66 24V10M34 90V76M50 90V76M66 90V76M24 34H10M24 50H10M24 66H10M90 34H76M90 50H76M90 66H76', INK, 6), s(R(20, 20, 60, 60, 6), '#2f6b62'), s(R(35, 35, 30, 30, 4), GREEN, 4), f(C(28, 28, 3), GOLD)],
  key: key(),
  doodle: [s(R(14, 10, 72, 80, 6), PAPER), l('M26 66Q36 28 46 56T64 40T76 62', VIOLET, 6), l('M26 26H46', '#c9bfdc', 5), l('M28 78H60', '#c9bfdc', 5)],
  cage: [s(R(20, 42, 60, 34, 8), PINK), f(R(22.5, 44.5, 17, 29), BLUE), l('M24 20V86M42 20V86M59 20V86M76 20V86', INK, 7), l('M24 20V86M42 20V86M59 20V86M76 20V86', STEEL, 2.5), s(R(10, 10, 80, 13, 5), GREY), s(R(10, 82, 80, 11, 4), GREY)],
  vault: [s(C(50, 50, 42), GREY), s(C(50, 50, 31), '#aab4d2', 4), ...wire('M50 26V74M29 38L71 62M29 62L71 38', GOLD, 5), s(C(50, 50, 10), GOLD, 4)],
  spool: [l('M66 66Q92 68 88 92', INK, 7), l('M66 66Q92 68 88 92', '#e5542f', 3), s(R(28, 22, 44, 56), '#e5542f'), l('M30 36L70 31M30 48L70 43M30 60L70 55M30 71L70 66', '#ffb08a', 3.5), s(R(18, 10, 64, 15, 5), WOOD), s(R(18, 75, 64, 15, 5), WOOD)],
  bookmark: [s(R(14, 8, 72, 84, 7), BARK), f(R(22, 14, 58, 70, 2), PAPER), l('M30 64H56M30 74H50', '#d8cfae', 4), s(P(54, 8, 74, 8, 74, 58, 64, 47, 54, 58), RED, 4)],
  card: [s(R(6, 20, 88, 60, 7), PAPER), f(R(8.5, 29, 83, 10), BLUE), s(R(16, 47, 20, 22, 3), GOLD, 4), l('M46 52H82M46 64H72', '#a9a3c4', 5)],
  page: [...sheetOfPaper, l('M32 26H68M32 40H68M32 54H56', '#b7aecb', 5)],
  sun: [s(starOf(50, 50, 46, 10, 0.68), ORANGE), s(C(50, 50, 24), GOLD, 4), l('M40 44V48M60 44V48M41 57Q50 65 59 57', INK, 4)],
  pinwheel: [...wire('M50 46V96', BARK, 5), s('M50 42V6Q80 10 74 38Z', ROSE, 4), s('M50 42H88Q84 72 54 66Z', GOLD, 4), s('M50 42V80Q20 76 26 48Z', BLUE, 4), s('M50 42H12Q16 12 46 18Z', GREEN, 4), s(C(50, 42, 5.5), WHITE, 4)],
  plane: [s(P(6, 46, 95, 10, 62, 90, 45, 62), WHITE), s(P(95, 10, 45, 62, 43, 88, 57, 70), STEEL, 4), l('M12 78Q22 74 28 80M10 90Q20 86 26 92', SKY, 4)],
  windsock: [l('M16 8V94', INK, 8), s(P(19, 12, 46, 18, 46, 54, 19, 60), RED), s(P(46, 18, 69, 23, 69, 49, 46, 54), WHITE), s(P(69, 23, 93, 29, 93, 44, 69, 49), RED)],
  alarm: [l('M28 82L20 94M72 82L80 94M50 18V10', INK, 7), s(C(24, 24, 12), RED), s(C(76, 24, 12), RED), s(C(50, 55, 35), RED), s(C(50, 55, 25), WHITE, 4), l('M50 55V38M50 55L63 61', INK, 5)],
  note,
  headphones: [...wire('M18 62V50a32 32 0 0 1 64 0V62', NIGHT, 8), s(R(8, 52, 24, 36, 9), BLUE), s(R(68, 52, 24, 36, 9), BLUE), l('M15 62V74M85 62V74', '#c8e8ff', 4)],
  bulb: [s('M50 6a30 30 0 0 1 18 54Q65 63 65 69H35Q35 63 32 60A30 30 0 0 1 50 6Z', '#ffe14d'), l('M41 69V48L50 54L59 48V69', ORANGE, 4), s(R(35, 69, 30, 10, 3), STEEL, 4), s(R(40, 79, 20, 11, 4), STEEL, 4), l('M30 34Q31 22 42 17', '#ffffffcc', 5)],
  clockheart: [...heart(ORANGE), l('M50 38V56L62 64', PAPER, 7)],
  dandelion: [...wire('M50 48Q45 72 54 96', '#5c9a4f', 5), l('M50 40L50 8M50 40L73 17M50 40L82 40M50 40L73 63M50 40L27 63M50 40L18 40M50 40L27 17', INK, 4), ...[[50, 8], [73, 17], [82, 40], [73, 63], [27, 63], [18, 40], [27, 17]].map(([x, y]) => s(C(x, y, 7), WHITE, 3.5)), s(C(50, 40, 10), GOLD, 4)],
  watch: [l('M50 14Q70 4 84 14Q92 22 88 34', INK, 8), l('M50 14Q70 4 84 14Q92 22 88 34', GOLD, 3, '4 3'), s(R(43, 11, 14, 14, 4), GOLD, 4), s(C(50, 58, 34), GOLD), s(C(50, 58, 25), WHITE, 4), l('M50 58V42M50 58H62', INK, 5)],
  herb: [...wire('M28 94Q44 56 76 8', '#4a8a4a', 5), s('M42 66Q18 64 14 44Q36 42 42 66Z', GREEN, 4), s('M50 52Q78 56 88 38Q66 28 50 52Z', GREEN, 4), s('M58 36Q38 32 36 12Q56 14 58 36Z', GREEN, 4), s('M35 80Q60 88 72 74Q52 60 35 80Z', GREEN, 4)],
  ice: [s(P(50, 7, 88, 27, 88, 72, 50, 93, 12, 72, 12, 27), SKY), f(P(50, 11, 84, 28, 50, 46, 16, 28), '#dcf6ff'), f(P(50, 47, 85, 30, 85, 70, 50, 89), '#62bdf0'), l('M14 28L50 47L86 28M50 47V91', INK, 4), l('M24 44L24 58', WHITE, 5)],
  snow: [l('M50 8V92M14 29L86 71M14 71L86 29', INK, 15), l('M38 16L50 27L62 16M38 84L50 73L62 84M14 44L29 40L26 25M86 56L71 60L74 75M14 56L29 60L26 75M86 44L71 40L74 25', INK, 11), l('M50 8V92M14 29L86 71M14 71L86 29', SKY, 7), l('M38 16L50 27L62 16M38 84L50 73L62 84M14 44L29 40L26 25M86 56L71 60L74 75M14 56L29 60L26 75M86 44L71 40L74 25', SKY, 4)],
  lantern: [l('M38 14Q50 0 62 14', INK, 5), s(P(20, 28, 50, 10, 80, 28), NIGHT), s(R(26, 28, 48, 48, 5), SKY), s('M50 36Q66 54 50 70Q34 54 50 36Z', GOLD, 3.5), l('M34 36V58', WHITE, 5), s(R(20, 76, 60, 14, 4), NIGHT)],
  icicle: [s('M8 12H92V32L84 32L76 66L66 32L54 92L42 32L32 60L22 32H8Z', '#bfeaff'), f(R(10.5, 14.5, 79, 9), WHITE), l('M54 40V66M76 38V50', WHITE, 4)],
  seal: [s(C(50, 50, 42), '#e0b873'), l(C(50, 50, 33), '#b98d52', 3), s('M18 48Q50 20 82 48Q50 68 18 48Z', PAPER, 4.5), f(C(50, 46, 10), '#3f9a92'), f(C(50, 46, 4.5), INK), l('M50 60V78M38 58L28 74Q24 80 34 78', INK, 5)],
  tile: [s(P(50, 6, 94, 50, 50, 94, 6, 50), '#3f7fe0'), s(P(50, 25, 75, 50, 50, 75, 25, 50), SKY, 4), f(P(50, 40, 60, 50, 50, 60, 40, 50), '#3f7fe0')],
  cracker,
  chest: [s('M8 46Q8 18 32 18H68Q92 18 92 46Z', '#b5713f'), s(R(8, 46, 84, 42, 5), WOOD), ...wire('M26 21V86M74 21V86', GOLD, 5), s(R(40, 38, 20, 23, 4), GOLD, 4), f(C(50, 48, 3.6), INK)],
  bucket: [l('M18 34Q50 -10 82 34', INK, 6), s('M16 34H84L76 92H24Z', STEEL), s(C(50, 34, 34, 11), ROSE, 4), s('M26 38Q28 66 35 44Q40 78 48 46Q52 58 58 44Z', ROSE, 3.5), f('M28 36Q34 50 38 42Q44 58 50 42Z', ROSE)],
  desk: [l('M30 72L18 96M78 62L88 94M26 82H84', INK, 8), s(P(8, 42, 72, 18, 94, 56, 30, 78), PAPER), l('M26 50L56 39M32 62L48 56', '#c9bfdc', 4), ...wire('M50 58L76 46', '#ff7a1a', 5)],
  fireworks: [s(P(18, 52, 18, 28, 27, 12, 36, 28, 36, 52), RED, 4), s(P(41, 52, 41, 20, 50, 4, 59, 20, 59, 52), GOLD, 4), s(P(64, 52, 64, 28, 73, 12, 82, 28, 82, 52), GREEN, 4), s(R(10, 48, 80, 44, 5), NIGHT), l('M24 70H76', GOLD, 8, '0.1 13')],
  crayon: [s(P(10, 70, 56, 24, 76, 44, 30, 90), GREEN), s(P(56, 24, 70, 14, 86, 30, 76, 44), '#2f9a63', 4), s('M70 14L88 6Q96 4 94 12L86 30Z', GREEN, 4), l('M22 58L42 78M48 32L68 52', INK, 4)],
  digits: [s(R(6, 18, 88, 64, 7), '#2a1746'), ...[0, 1, 2].flatMap((i) => [l(C(23 + i * 27, 42, 7.5), ['#22e3f0', '#ff3bbd', '#ffe14d'][i], 5), l(`M${30.5 + i * 27} 42V54Q${30.5 + i * 27} 64 ${20 + i * 27} 64`, ['#22e3f0', '#ff3bbd', '#ffe14d'][i], 5)])],
  warning: [...warning, f(R(45, 34, 10, 27, 5), INK), f(C(50, 73, 5.6), INK)],
  cursor: [s(P(22, 6, 22, 80, 41, 63, 54, 95, 70, 88, 57, 57, 82, 57), WHITE, 6)],
  edge: [s(R(6, 16, 62, 58, 6), '#d9dded'), f(R(13, 23, 48, 44, 2), '#2b7de9'), s(R(73, 26, 12, 12), '#2b7de9', 3.5), s(R(78, 46, 14, 14), VIOLET, 3.5), s(R(70, 68, 11, 11), ROSE, 3.5), s(R(86, 74, 9, 9), GOLD, 3)],
  swirl: [s(C(50, 50, 42), '#5b36b8'), l('M50 52Q56 42 63 51Q64 69 46 69Q26 64 28 43Q36 20 60 24Q82 32 80 58', '#d2b6ff', 7)],
  gem: [s(P(28, 14, 72, 14, 94, 42, 50, 92, 6, 42), '#4fd0c2'), f(P(30, 17, 70, 17, 63, 41, 37, 41), '#b9f6ee'), f(P(65, 43, 88, 43, 53, 83), '#2fa99d'), l('M8 42H92M29 16L36 42L50 90L64 42L71 16', INK, 3.6)],
  wave: [s('M6 66Q4 22 46 16Q82 14 86 44Q68 30 58 42Q50 58 68 64H94V90H6Z', '#8f63ff'), l('M18 60Q20 34 46 28', '#d2b6ff', 5), l('M18 78Q28 70 38 78T58 78T78 78', '#d2b6ff', 5)],
  bubbles: [s(C(37, 59, 30), '#a8e8f5'), s(C(73, 28, 19), '#c9f2fa', 4.5), s(C(78, 76, 13), '#c9f2fa', 4.5), l('M19 54Q22 40 34 37', WHITE, 6), l('M62 26Q64 19 71 18', WHITE, 4)],
  seat: [l('M26 78V92M74 78V92', INK, 8), s(R(24, 8, 52, 52, 12), ROSE), l('M38 20V46M50 20V46M62 20V46', '#d93a5a', 4), s(R(16, 54, 68, 24, 8), '#d93a5a'), s(R(6, 42, 17, 38, 7), '#8a2b45'), s(R(77, 42, 17, 38, 7), '#8a2b45')],
  eye: [s('M4 50Q50 2 96 50Q50 98 4 50Z', WHITE), s(C(50, 50, 21), '#ff3b5c', 4), f(C(50, 50, 10), INK), f(C(57, 42, 4.6), WHITE)],
  chat: [s('M16 14H84Q93 14 93 23V59Q93 68 84 68H50L28 90V68H16Q7 68 7 59V23Q7 14 16 14Z', WHITE), ...[30, 50, 70].map((x) => f(C(x, 41, 6), GREY))],
  skip: [s(P(8, 20, 46, 50, 8, 80), ORANGE), s(P(42, 20, 78, 50, 42, 80), ORANGE), s(R(78, 18, 14, 64, 4), ORANGE)],
  hourglass: [s('M26 18H74Q74 42 55 50Q74 58 74 82H26Q26 58 45 50Q26 42 26 18Z', '#dff3ff'), f('M35 33H65Q60 43 50 48Q40 43 35 33Z', GOLD), f('M32 80Q36 65 50 62Q64 65 68 80Z', GOLD), l('M50 50V62', GOLD, 3), s(R(17, 6, 66, 14, 5), WOOD), s(R(17, 80, 66, 14, 5), WOOD)],
  star: [s(starOf(50, 53, 47, 5, 0.48), GOLD), l('M34 42L45 40L50 29', '#fff1bd', 5)],
  keys: [l('M26 28A22 22 0 0 1 60 14', INK, 6), ...key(6, 4), l(C(64, 24, 9), INK, 14), ...wire('M60 32L48 74M53 55L64 59M50 66L60 70', STEEL, 6), l(C(64, 24, 9), STEEL, 7)],
  tab: [s('M6 34L16 14H50L60 34H94V86H6Z', BLUE), f(R(13, 42, 74, 37, 3), WHITE), ...wire('M50 48V74M37 61H63', GREEN, 6)],
  shuffle: [...wire('M8 70H26L62 30H76', BLUE, 8), ...wire('M8 30H26L62 70H76', ORANGE, 8), s(P(74, 15, 96, 30, 74, 45), BLUE, 4), s(P(74, 55, 96, 70, 74, 85), ORANGE, 4)],
  radio: [l('M30 36L74 8', INK, 6), s(R(6, 34, 88, 54, 9), '#e657b8'), s(C(33, 61, 18), NIGHT, 4), s(C(33, 61, 7), STEEL, 3), s(R(60, 44, 26, 13, 3), '#ffe089', 3.6), s(C(65, 73, 5), PAPER, 3), s(C(80, 73, 5), PAPER, 3)],
  bars: [s(R(8, 56, 17, 34, 3), GREEN), s(R(30, 30, 17, 60, 3), BLUE), s(R(52, 12, 17, 78, 3), GOLD), s(R(74, 42, 17, 48, 3), ROSE)],
  loop: [...wire('M18 58V46Q18 28 36 28H64', GREEN, 9), ...wire('M82 42V54Q82 72 64 72H36', GREEN, 9), s(P(60, 12, 84, 28, 60, 44), GREEN, 4), s(P(40, 56, 16, 72, 40, 88), GREEN, 4)],
  ruler: [s(P(8, 70, 70, 8, 92, 30, 30, 92), GOLD), l('M22 56L31 65M33 45L46 58M44 34L53 43M55 23L68 36', INK, 4)],
  marker: [s(P(20, 62, 54, 28, 74, 48, 40, 82), ROSE), s(P(54, 28, 70, 12, 90, 32, 74, 48), NIGHT), s(P(20, 62, 12, 84, 18, 90, 40, 82), PAPER, 4), f(P(14, 80, 9, 94, 21, 88), ROSE), l('M32 60L54 38', '#ffb3c4', 4)],
  shapes: [s(R(48, 44, 44, 44, 4), BLUE), s(C(32, 32, 24), RED), s(P(28, 52, 54, 94, 4, 94), GOLD)],
  pointer: [...wire('M14 90L68 36', WOOD, 7), s(starOf(74, 28, 22), RED, 4)],
  barrier: [l('M22 50V92M78 50V92M12 92H32M68 92H88', INK, 8), s(C(22, 22, 9), ORANGE, 4), s(C(78, 22, 9), ORANGE, 4), s(R(5, 32, 90, 24, 4), WHITE), f(P(14, 34.5, 28, 34.5, 18, 53.5, 7.5, 53.5), RED), f(P(42, 34.5, 56, 34.5, 46, 53.5, 32, 53.5), RED), f(P(70, 34.5, 84, 34.5, 74, 53.5, 60, 53.5), RED)],
  tower: [l('M50 14V3', INK, 5), s(R(24, 12, 52, 80, 4), GREY), ...[22, 38, 54].flatMap((y) => [32, 46, 60].map((x) => f(R(x, y, 8, 9), (x + y) % 3 ? '#ffe089' : '#5c678c'))), s(R(42, 72, 16, 20, 2), NIGHT, 4)],
  searchlight: [f(P(46, 34, 98, 8, 98, 92, 46, 66), '#ffe08999'), l('M26 70L16 94M34 70L44 94', INK, 7), s(R(8, 38, 24, 24, 6), GREY), s('M26 30H46Q56 50 46 70H26Z', NIGHT), s(C(48, 50, 7, 20), '#fff3c4', 4)],
  van: [s('M6 26H60V74H6Z', NIGHT), s('M60 40H78L94 58V74H60Z', BLUE), f(P(65, 45, 76, 45, 86, 57, 65, 57), '#e2f4ff'), l('M16 40H46', '#ff5d78', 6), s(C(26, 76, 12), STEEL), s(C(76, 76, 12), STEEL), f(C(26, 76, 4), INK), f(C(76, 76, 4), INK)],
  glasses: [l('M44 40Q50 34 56 40M8 38L2 30M92 38L98 30', INK, 7), s('M6 36H46V50Q44 70 27 70Q8 70 6 50Z', '#2b3350'), s('M54 36H94V50Q92 70 73 70Q56 70 54 50Z', '#2b3350'), l('M14 46L24 42M62 46L72 42', '#8fa4d8', 5)],
  gamepad: [s('M28 26H72Q92 26 95 60Q96 84 82 82Q72 80 65 66H35Q28 80 18 82Q4 84 5 60Q8 26 28 26Z', BLUE), l('M30 38V58M20 48H40', INK, 7), s(C(66, 42, 5.6), RED, 3), s(C(79, 53, 5.6), GOLD, 3)],
  spear: [...wire('M10 92L60 42', WOOD, 8), s('M52 34Q66 10 94 6Q90 34 66 48Z', STEEL), l('M62 38L84 16', WHITE, 4), l('M50 40L62 52', INK, 10), l('M50 40L62 52', ORANGE, 4)],
  voltage: [...warning, f(P(55, 28, 36, 56, 48, 56, 42, 80, 65, 48, 53, 48, 61, 28), INK)],

  // --- Weapons, and what falls to the floor ------------------------------------------------
  pencil,
  blades: [...wire('M18 88L34 72M82 88L66 72', NIGHT, 7), s(P(88, 8, 92, 22, 38, 78, 28, 68), '#ff3b5c'), s(P(12, 8, 8, 22, 62, 78, 72, 68), '#ff3b5c'), l('M84 18L40 64M16 18L60 64', '#ffb0bd', 3.5), l('M24 62L44 82M76 62L56 82', INK, 8)],
  staff: [...wire('M14 86L86 14', '#d9382e', 11), ...wire('M12 88L22 78M78 22L88 12', GOLD, 13), ...wire('M47 53L53 47', GOLD, 13)],
  eraser: [s('M8 62L52 18Q58 12 64 18L88 42Q94 48 88 54L52 90H32L8 68Z', PINK), s(P(40, 30, 76, 66, 88, 54, 52, 18), BLUE, 4), l('M8 92H60', INK, 5)],
  toolbar: [s(R(4, 32, 92, 36, 7), '#d9dded'), s(R(12, 41, 16, 18, 3), BLUE, 3.5), s(R(33, 41, 16, 18, 3), GREEN, 3.5), s(R(54, 41, 16, 18, 3), GOLD, 3.5), s(P(76, 42, 90, 50, 76, 58), RED, 3.5)],
  bazooka: [l('M44 58L38 86M62 58L66 78', INK, 11), s(R(8, 30, 74, 28, 5), RED), s(R(74, 24, 18, 40, 5), NIGHT), f(R(18, 38, 8, 12), '#ffb0a0'), f(R(32, 38, 8, 12), '#ffb0a0'), s(R(36, 16, 20, 14, 3), GREY, 4)],
  pear: [l('M51 24Q50 14 58 6', INK, 8), l('M51 24Q50 14 58 6', BARK, 3), s('M51 22Q67 24 67 44Q86 56 80 76Q72 94 50 94Q28 94 20 76Q14 56 34 44Q35 24 51 22Z', GOLD), s('M56 15Q70 2 86 12Q74 26 56 15Z', GREEN, 4), l('M30 72Q30 60 38 54', '#fff1bd', 6)],
  rocket: [l('M50 66V96', INK, 9), l('M50 66V96', WOOD, 4), s(P(32, 48, 14, 76, 32, 70), GOLD), s(P(68, 48, 86, 76, 68, 70), GOLD), s('M50 4Q70 20 70 46V72H30V46Q30 20 50 4Z', ROSE), f(R(32.5, 44, 35, 9), WHITE), s(starOf(50, 30, 9), '#ffe14d', 3)],
  ink: [s('M50 6Q84 48 84 64a34 30 0 0 1-68 0Q16 48 50 6Z', NIGHT), l('M30 64Q32 78 46 82', '#8f9bd9', 6)],

  // --- Perks and upgrades -------------------------------------------------------------------
  boom: [s(starOf(50, 50, 47, 9, 0.62, -70), ORANGE), s(starOf(50, 51, 28, 8, 0.6), '#ffe14d', 3.5)],
  bolt: bolt('#ffe14d'),
  team: [...person(32, 32, RED), ...person(68, 32, BLUE)],
  blood: [s('M50 6Q84 48 84 64a34 30 0 0 1-68 0Q16 48 50 6Z', '#ff3b5c'), l('M30 64Q32 78 46 82', '#ffb3c4', 6)],
  nova: [s(starOf(50, 50, 48, 8, 0.52), '#ffe14d'), s(C(50, 50, 15), WHITE, 4)],
  boots: [s('M26 8H58V46L86 58Q94 66 90 78H24Q18 44 26 8Z', GREEN), f(R(28.5, 10.5, 27, 9), '#a5f2cd'), s('M16 76H94V84Q92 92 84 88Q78 84 74 92Q66 98 60 90Q54 86 48 92Q40 98 34 90Q26 86 22 90Q14 90 16 76Z', '#7fe3a8', 4)],
  magnet: [s('M12 10H38V48a12 12 0 0 0 24 0V10H88V50a38 38 0 0 1-76 0Z', RED), s(R(12, 10, 26, 18), STEEL), s(R(62, 10, 26, 18), STEEL)],
  wetink: [...wire('M8 70Q28 28 48 58T92 32', '#ff7a1a', 10), s('M70 62Q82 78 82 84a12 11 0 0 1-24 0Q58 78 70 62Z', '#ff7a1a', 4)],
  box: [s(P(50, 8, 92, 28, 92, 74, 50, 94, 8, 74, 8, 28), WOOD), f(P(50, 12, 87, 29, 50, 46, 13, 29), '#e6b57a'), l('M10 29L50 48L90 29M50 48V92', INK, 4), l('M30 19L70 39V54', GOLD, 7)],
  megaphone: [s(R(20, 56, 16, 32, 5), NIGHT), s(P(8, 34, 34, 34, 34, 64, 8, 64), ORANGE), s(P(34, 34, 78, 10, 78, 88, 34, 64), GOLD), s(C(78, 49, 8, 39), ORANGE, 4), l('M90 36L97 32M92 50H99M90 64L97 68', INK, 5)],
  purse: [s('M34 26L26 10H74L66 26Q92 46 90 70Q88 92 50 92Q12 92 10 70Q8 46 34 26Z', NIGHT), ...wire('M32 27H68', GOLD, 5), s('M50 42Q66 60 66 68a16 14 0 0 1-32 0Q34 60 50 42Z', SKY, 4)],
  target: [s(C(50, 50, 43), RED), f(C(50, 50, 31), WHITE), f(C(50, 50, 20), RED), f(C(50, 50, 8), WHITE), ...wire('M50 50L84 16', GOLD, 4), s(P(80, 8, 82, 18, 92, 20, 97, 12, 88, 12, 88, 3), GOLD, 3)],
  tick: [s(R(8, 8, 84, 84, 18), GREEN), ...wire('M28 52L44 68L74 34', WHITE, 9)],
  heart: heart('#ff3b5c'),
  swords: [s(P(90, 6, 92, 20, 40, 72, 28, 60), STEEL), s(P(10, 6, 8, 20, 60, 72, 72, 60), STEEL), l('M20 56L44 80M80 56L56 80', INK, 10), l('M20 56L44 80M80 56L56 80', GOLD, 4), ...wire('M26 74L14 88M74 74L86 88', BARK, 6)],
  shoe: [s('M8 34Q20 42 30 30L54 52Q62 60 80 62Q94 66 92 78H10Q4 54 8 34Z', BLUE), s(R(8, 74, 86, 13, 5), WHITE), l('M38 44L48 36M47 52L57 44', WHITE, 5), l('M2 18H22M-2 6H14', SKY, 5)],
  anvil: [s('M8 26H92V40Q72 42 66 54V66H80V82H20V66H34V54Q12 50 8 26Z', GREY), f('M12 30H88V35H13Z', STEEL), s(R(14, 80, 72, 12, 3), '#5c678c')],
  hand: [s('M30 92Q14 74 12 54Q12 46 20 48L30 58V22Q30 14 37 14Q44 14 44 22V18Q44 8 51 8Q58 8 58 18V22Q58 14 65 14Q72 14 72 24V32Q73 26 79 26Q86 26 86 34V60Q86 80 72 92Z', '#ffe2b5'), l('M44 22V46M58 22V46M72 32V48', INK, 4)],
  battery: [s(R(38, 4, 24, 12, 3), STEEL), s(R(22, 14, 56, 80, 8), NIGHT), f(R(29, 54, 42, 33, 3), GREEN), ...bolt('#ffe14d').map((x) => ({ ...x, d: P(56, 22, 34, 54, 48, 54, 42, 80, 68, 46, 54, 46, 64, 22), w: 3.6 }))],
  disk: [s('M10 16Q10 8 18 8H76L92 24V84Q92 92 84 92H18Q10 92 10 84Z', BLUE), s(R(28, 8, 40, 28), STEEL, 4), f(R(52, 13, 9, 18), NIGHT), s(R(24, 50, 54, 42), PAPER, 4), l('M34 64H68M34 77H58', '#a9a3c4', 5)],

  // --- Moves, as the copycat shows them -------------------------------------------------------
  fist: [s('M14 44Q14 34 24 34H74Q88 34 88 48V66Q88 88 66 88H40Q14 88 14 64Z', '#ffe2b5'), s(R(16, 20, 17, 34, 8), '#ffe2b5', 4.5), s(R(33, 15, 17, 36, 8), '#ffe2b5', 4.5), s(R(50, 15, 17, 36, 8), '#ffe2b5', 4.5), s(R(67, 20, 17, 32, 8), '#ffe2b5', 4.5), s('M14 58Q14 48 24 48H50Q60 48 60 56Q60 66 50 66H34', '#ffe2b5', 4.5)],
  up: [s(P(50, 6, 88, 46, 66, 46, 66, 92, 34, 92, 34, 46, 12, 46), ORANGE)],
  down: [s(P(50, 94, 12, 54, 34, 54, 34, 8, 66, 8, 66, 54, 88, 54), ORANGE)],

  // --- Modes, rules and the page --------------------------------------------------------------
  zombie: [s(C(50, 50, 41), '#5f9e45'), s(C(64, 42, 10), '#ff2a2a', 3.5), f(C(64, 42, 3.6), WHITE), l('M28 42L40 46', INK, 5), l('M32 70Q50 60 70 70M42 66V74M56 64V72', INK, 5)],
  moon: [s('M62 8A42 42 0 1 0 92 66A36 36 0 0 1 62 8Z', '#ffe9a8'), f(C(36, 54, 6), '#e9c877'), f(C(52, 74, 4.5), '#e9c877'), s(starOf(80, 24, 9), WHITE, 3)],
  fire: [s('M50 4C56 26 86 38 82 66C80 84 66 94 50 94C32 94 18 84 18 64C18 48 30 42 32 26C41 32 44 38 45 44C52 32 54 18 50 4Z', '#ff7a1a'), f('M50 46C55 58 66 62 64 74C62 84 56 87 50 87C42 87 36 82 36 73C36 64 48 60 50 46Z', '#ffe14d')],
  endless: wire('M50 50C38 30 12 30 12 50S38 70 50 50S88 30 88 50S62 70 50 50Z', VIOLET, 10),
  crown: [s(P(14, 82, 8, 28, 30, 50, 50, 14, 70, 50, 92, 28, 86, 82), GOLD), f(C(50, 64, 7), '#e53950'), f(C(28, 67, 4.6), BLUE), f(C(72, 67, 4.6), BLUE)],
  trophy: [l('M26 22H10Q10 48 32 50M74 22H90Q90 48 68 50', INK, 12), l('M26 22H10Q10 48 32 50M74 22H90Q90 48 68 50', GOLD, 5), s('M24 10H76V34Q76 62 50 64Q24 62 24 34Z', GOLD), s(R(44, 62, 12, 16), GOLD, 4), s(R(28, 77, 44, 14, 4), WOOD), l('M34 20V36', '#fff1bd', 6)],
  speaker: [s(P(8, 36, 28, 36, 52, 14, 52, 86, 28, 64, 8, 64), STEEL), l('M64 36Q72 50 64 64M76 24Q92 50 76 76', INK, 8)],
  muted: [s(P(8, 36, 28, 36, 52, 14, 52, 86, 28, 64, 8, 64), GREY), ...wire('M66 38L90 62M90 38L66 62', RED, 7)],
  cart: [l('M4 16H18L30 62H78', INK, 7), s('M21 28H92L82 58H29Z', GOLD), l('M44 30L47 56M66 30L64 56', INK, 4), s(C(38, 79, 9), STEEL, 4.5), s(C(72, 79, 9), STEEL, 4.5)],
  paused: [s(R(18, 12, 24, 76, 6), PAPER), s(R(58, 12, 24, 76, 6), PAPER)],
  tools: [...wire('M24 84L62 46', WOOD, 9), s('M50 30L66 14L92 38L76 54Z', GREY), ...wire('M22 22L76 78', STEEL, 7), s('M10 24Q6 10 22 10L20 22L30 24L34 14Q42 30 28 36Q14 38 10 24Z', STEEL, 4)],
});

/** Which picture a file on the wall carries. */
export const FILE_ICONS = Object.freeze({
  'Recycle Bin': 'bin', 'My Computer': 'computer', 'Ajar.exe': 'ajar', 'Blocks.exe': 'blocks', 'Stickman_v2.fla': 'runner', 'Exit_Portal.exe': 'door', Secret_Folder: 'secret',
  'Keyframes.fla': 'film', 'Export_Movie.exe': 'export', 'V-Cam Tool': 'camera', 'Trojan.bat': 'horse', 'Antivirus.exe': 'shield', Quarantine: 'lock', 'gold_bars.dat': 'gold',
  'button_box.exe': 'button', 'backup_old.zip': 'zip', 'sync_failed.log': 'unsynced', 'script.final': 'script', 'catnap.save': 'catnap', 'replay.lock': 'replay', 'roll_again.dat': 'die', 'orb.portal': 'orb', 'memory.scan': 'chip', 'root.key': 'key',
  Twelve_Locks: 'lock', Lost_Doodles: 'doodle', Caged_Eraser: 'cage', Round_Door: 'vault', Thread_Spool: 'spool', Bookmark: 'bookmark', Library_Card: 'card', Last_Page: 'page',
  Paper_Sun: 'sun', Pinwheel: 'pinwheel', Paper_Plane: 'plane', Windsock: 'windsock', Alarm_Clock: 'alarm', Lullaby: 'note', Earmuffs: 'headphones', Night_Light: 'bulb',
  Clock_Heart: 'clockheart', Dandelion_Clock: 'dandelion', Pocket_Watch: 'watch', Wild_Thyme: 'herb', Blue_Ice_Core: 'ice', Frost_Crystal: 'snow', Frozen_Lantern: 'lantern', Icicle_Vault: 'icicle',
  Hieroglyph_Seal: 'seal', Blue_Tile: 'tile', Firework_Trap: 'cracker', Pharaoh_Chest: 'chest', Fresh_Paint: 'bucket', Drawing_Desk: 'desk', Firework_Box: 'fireworks', Crayon: 'crayon',
  X_9999999: 'digits', One_Too_Many: 'warning', Lost_Cursor: 'cursor', Edge_of_Screen: 'edge', Sonorous_Portal: 'swirl', Siftite_Ore: 'gem', Ichor_Tide: 'wave', Blub_Grove: 'bubbles',
  Empty_Seat: 'seat', Viewer_No_1: 'eye', Quiet_Chat: 'chat', Skip_In_5s: 'skip', Still_Waiting: 'hourglass', Bookmarks: 'star', Spare_Keys: 'keys', One_More_Tab: 'tab',
  Shuffle_Mode: 'shuffle', Stick_Beats_FM: 'radio', Audio_Spectrum: 'bars', Loop_Track: 'loop', Short_Leg: 'ruler', Marker_Pen: 'marker', Shape_Insert: 'shapes', Pointer_Stick: 'pointer',
  Checkpoint_01: 'barrier', Rocket_Tower: 'tower', Searchlight: 'searchlight', Mercenary_Van: 'van', 'AGENT // UI': 'glasses', 'BALLISTA // 8BIT': 'gamepad', 'PRIMAL // SPEAR': 'spear', 'HAZARD // SIGN': 'voltage'
});

const has = (name) => Object.hasOwn(ICONS, name);
const attrs = ({ d, fill, line, w, dash }) => `<path d="${d}" fill="${fill || 'none'}"${line ? ` stroke="${line}" stroke-width="${w}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
/** The picture for the page. It is decoration: the words beside it name the thing. */
export function iconSVG(name, className = 'ink-icon-art') {
  if (!has(name)) return '';
  return `<svg class="${className}" viewBox="-4 -4 108 108" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">${ICONS[name].map(attrs).join('')}</svg>`;
}

const paths = new Map();
/** The picture on a canvas, `size` wide, centred on x, y. False where there is none, or no Path2D. */
export function drawIcon(ctx, name, x, y, size) {
  if (!has(name) || !globalThis.Path2D) return false;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const { d, fill, line, w, dash } of ICONS[name]) {
    let path = paths.get(d);
    if (!path) paths.set(d, path = new globalThis.Path2D(d));
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (!line) continue;
    ctx.strokeStyle = line;
    ctx.lineWidth = w;
    if (dash) ctx.setLineDash(dash.split(' ').map(Number));
    ctx.stroke(path);
    if (dash) ctx.setLineDash([]);
  }
  ctx.restore();
  return true;
}
