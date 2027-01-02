// ============================================================================
// The mark of every stage. One drawing serves the campaign map, the HUD, the
// briefing card, the exit door and the walls of the arenas, in both editions:
// the same shapes come out as SVG for the page and as canvas paths in a fight.
//
// Rules of the set:
//   - drawn in a 100 x 100 box, with a thick ink outline, so it reads at 24 px;
//   - one idea from the stage's story per mark, and no two share a silhouette;
//   - the frame wears its chapter's colour, and a boss stage's frame has horns.
// ============================================================================
import { CHAPTERS, ROUTE } from './route.js?v=1.9';

const INK = '#10132a';
const PAPER = '#fff8e2';
export const EPILOGUE_LOGO = 35;
/** Stages that end in a boss fight. The tests compare this with the boss registry. */
export const BOSS_STAGES = Object.freeze([5, 10, 11, 15, 16, 17, 19, 21, 22, 26, 33, 34]);

// --- Shapes: { d: path data, fill, line: stroke colour, w: stroke width } ------
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** A filled shape with an ink outline. */
const solid = (d, fill, w = 5) => ({ d, fill, line: INK, w });
const flat = (d, fill) => ({ d, fill });
const stroke = (d, line, w) => ({ d, line, w });
/** A coloured line with an ink outline. */
const wire = (d, line, w = 6) => [stroke(d, INK, w + 7), stroke(d, line, w)];

const pencil = [
  solid('M80 12L90 22L50 62L36 66L40 52Z', '#ffc24a', 4), flat('M40 52L50 62L36 66Z', '#ffe2b5'),
  flat('M36 66L38.5 58L43 63Z', INK), solid('M74 18L80 12Q85 10 89 14Q92 18 90 22L84 28Z', '#ff7d98', 4)
];
const crown = (y = 0, s = 1) => {
  const p = (x, v) => `${50 + (x - 50) * s} ${y + v * s}`;
  return [
    solid(`M${p(22, 60)}L${p(18, 26)}L${p(36, 42)}L${p(50, 18)}L${p(64, 42)}L${p(82, 26)}L${p(78, 60)}Z`, '#ffd23e'),
    flat(circle(50, y + 47 * s, 5 * s), '#e53950')
  ];
};

const MARKS = {
  // 1. The missing frame ---------------------------------------------------------
  1: [ // the drawing with its last frame cut out
    solid('M16 22H84V68H16Z', '#bfe9ff'), flat('M19 25H81V33H19Z', '#5bb8ff'), stroke('M36 41H64V61H36Z', INK, 4),
    flat('M39 44H61V58H39Z', '#17304f'), solid('M40 68H60V78H70V84H30V78H40Z', '#8fa9c8', 4),
    solid('M58 44L58 76L66 69L72 82L79 79L73 66L83 65Z', PAPER, 4)
  ],
  2: [ // a film strip, one frame running backwards
    solid('M10 30L84 18L90 68L16 80Z', '#2b2f4d'), flat('M18 41L38 38L41 62L21 65Z', PAPER), flat('M43 37L62 34L65 58L46 61Z', '#ff9d3c'),
    flat('M67 33L81 31L84 55L70 57Z', PAPER), stroke('M61 41L50 48L63 53', INK, 5),
    stroke('M18 34L80 24', PAPER, 3.5), stroke('M24 73L84 63', PAPER, 3.5)
  ].map((s, i) => (i > 4 ? { ...s, dash: '3 7' } : s)),
  3: [ // the download that was cut in pieces
    solid('M39 12H61V40H78L50 68L22 40H39Z', '#53efa6'), stroke('M39 27L61 21M36 47L64 38', INK, 4),
    ...wire('M16 62V84H84V62', PAPER, 7)
  ],
  4: [ // a wall that burns
    solid('M12 58H88V86H12Z', '#d9483b'), stroke('M12 72H88M36 58V72M64 58V72M24 72V86M50 72V86M76 72V86', INK, 4),
    solid('M50 10C54 24 72 30 70 48C69 58 60 62 50 62C38 62 30 56 30 45C30 36 37 33 38 24C43 27 45 30 46 34C50 27 51 20 50 10Z', '#ff9d2e'),
    flat('M50 36C53 43 59 45 58 52C57 57 54 58 50 58C45 58 42 55 42 50C42 45 48 43 50 36Z', '#ffe27a')
  ],
  5: [ // the screen that gave up, in a fist
    solid('M14 10H86V68H14Z', '#2f6bff'), flat(circle(33, 26, 5.5) + circle(33, 45, 5.5), '#ffffff'), stroke('M68 18Q50 35 68 53', '#ffffff', 7),
    solid('M14 70Q14 56 25 56Q34 56 35 63Q36 54 46 54Q55 54 56 62Q58 55 67 56Q75 57 75 65Q86 63 86 74V82Q86 93 74 93H26Q14 93 14 82Z', '#7cc060'),
    stroke('M35 64V76M56 63V76M75 66V77', INK, 4)
  ],
  // 2. Undelete --------------------------------------------------------------------
  6: [ // somebody waves from the bin
    ...wire('M50 50V26M50 30L66 14M50 30L37 22', '#5ff2ff', 5), solid(circle(50, 16, 8), '#0b3a3c', 4), stroke(circle(50, 16, 8), '#5ff2ff', 4),
    solid('M20 46H80L73 88H27Z', '#30a99c'), solid('M15 40H85V50H15Z', '#b0ffe2'), stroke('M39 58L41 80M50 58V80M61 58L59 80', INK, 4)
  ],
  7: [ // a mountain that runs over, with the restore key's glow inside
    solid('M34 34H66L90 90H10Z', '#6b3142'), solid('M30 36Q34 28 50 28Q66 28 70 36Q66 44 62 40Q60 60 54 58Q50 56 50 46Q46 74 40 72Q36 70 38 44Q32 44 30 36Z', '#ff8a23', 4),
    flat('M38 34Q50 30 62 34Q50 39 38 34Z', '#ffe27a'), solid(circle(38, 15, 5), '#ff8a23', 3.5), solid(circle(62, 13, 6.5), '#ffb02e', 3.5), solid(circle(50, 20, 3.5), '#ffe27a', 3),
    stroke('M24 84L30 70M70 72L77 86', '#8f4a58', 4)
  ],
  8: [ // the other user is typing
    solid('M12 20H88V80H12Z', '#0b2a24'), flat('M14.5 22.5H85.5V32H14.5Z', '#53efa6'), stroke('M26 44L40 55L26 66', '#53efa6', 7),
    stroke('M48 67H70', PAPER, 7)
  ],
  9: [ // a spider with a lens
    ...wire('M34 44L16 28L10 40M34 54L14 56L10 70M38 64L24 78L28 90M66 44L84 28L90 40M66 54L86 56L90 70M62 64L76 78L72 90', '#ff7aa8', 4),
    solid(circle(50, 52, 25), '#7d1d4d'), solid(circle(50, 52, 14), '#ff3b7c', 4), flat(circle(50, 52, 6), INK), flat(circle(55, 46, 4), '#ffffff')
  ],
  10: [ // horns come out of the lake
    solid('M50 66C30 66 26 50 28 42C18 38 14 24 20 12C24 26 34 28 40 30Q50 26 60 30C66 28 76 26 80 12C86 24 82 38 72 42C74 50 70 66 50 66Z', '#1d0610'),
    flat('M34 42L46 47L36 51ZM66 42L54 47L64 51Z', '#ff3048'),
    solid('M8 62Q18 54 29 62T50 62T71 62T92 62V80Q92 88 84 88H16Q8 88 8 80Z', '#3cb7ff'), stroke('M22 74H42M56 78H76', PAPER, 4)
  ],
  // 3. The counterfeit king --------------------------------------------------------
  11: [ // a crown that hangs on strings
    stroke('M20 4V34M50 4V26M80 4V34', PAPER, 3), ...crown(10, 1.08), solid('M20 76H80V90H20Z', '#c9773a'), stroke('M36 83H52M46 78L53 83L46 88', PAPER, 4)
  ],
  12: [ // the same tab again, and again
    solid('M10 34V18H34L38 26H70V34H70V62H10Z', '#ff5d8f', 4), solid('M20 44V28H44L48 36H80V72H20Z', '#5fe0ff', 4),
    solid('M30 54V38H54L58 46H90V84H30Z', PAPER), stroke('M50 58L70 76M70 58L50 76', '#ff3b5e', 8)
  ],
  13: [ // the one cloud with a shadow
    flat('M22 87Q50 76 80 87Q50 98 22 87Z', '#8f7be0'),
    solid('M28 70Q10 70 12 54Q14 42 28 42Q30 20 50 20Q68 20 72 38Q90 38 90 54Q90 70 74 70Z', '#dcd3ff'),
    stroke('M36 52Q38 38 52 38Q62 38 66 46M66 38V47H57M66 56Q62 64 51 64Q40 64 37 57', '#6a4fd0', 5)
  ],
  14: [ // root
    solid(circle(50, 50, 38), '#123f35'), stroke('M50 12V22M50 78V88M12 50H22M78 50H88', '#53efa6', 6),
    stroke('M43 30L37 70M63 30L57 70M32 42H70M30 58H68', PAPER, 7)
  ],
  // 4. The golden door -------------------------------------------------------------
  15: [ // a bomb in a beret says action
    solid(circle(48, 60, 29), '#5b4688'), ...wire('M52 26Q54 14 66 16T80 12', '#c9a06a', 4), solid('M84 2L88 9L96 9L90 15L93 23L85 19L78 24L80 15L73 11L81 9Z', '#ffb02e', 2.5),
    solid('M20 44Q18 24 46 24Q76 24 74 44Q48 34 20 44Z', '#e8452c', 4), solid(circle(38, 54, 7) + circle(58, 54, 7), PAPER, 3), flat(circle(40, 55, 3) + circle(60, 55, 3), INK),
    solid('M28 72H70V88H28Z', '#23263a', 3.5), solid('M27 64L69 57L70 64L28 71Z', PAPER, 3), flat('M34 63L40 62L44 68L38 69ZM50 60.5L56 59.5L60 65.5L54 66.5Z', INK)
  ],
  16: [ // a paw, claws out
    solid('M50 46Q72 46 76 66Q80 88 62 86Q50 82 38 86Q20 88 24 66Q28 46 50 46Z', '#f08a35'), flat('M50 58Q62 58 62 70Q58 76 50 73Q42 76 38 70Q38 58 50 58Z', '#ffd9bd'),
    ...[[20, 40], [39, 26], [61, 26], [80, 40]].flatMap(([x, y]) => [solid(`M${x - 5} ${y - 8}L${x} ${y - 22}L${x + 5} ${y - 8}Z`, PAPER, 3.5), solid(circle(x, y, 10), '#f08a35', 4.5)])
  ],
  17: [ // three bounces
    { ...stroke('M8 86Q14 56 28 86Q36 66 46 86', '#ffe27a', 4), dash: '2 7' }, solid(circle(60, 42, 30), '#ffd23e'),
    stroke('M50 34Q50 24 61 24Q72 24 71 34Q70 41 61 44V49', INK, 8), flat(circle(61, 59, 5), INK), stroke('M37 34Q40 24 48 20', PAPER, 4)
  ],
  18: [ // the key fits
    solid('M16 90V46Q16 12 50 12Q84 12 84 46V90Z', '#7b828f'), solid('M28 90V48Q28 25 50 25Q72 25 72 48V90Z', '#0f2e2b', 4),
    ...wire('M50 58V84M50 76H60M50 84H58', '#ffd23e', 6), solid(circle(50, 48, 12), '#ffd23e', 4), flat(circle(50, 48, 4.5), INK)
  ],
  // 5. The quiet side --------------------------------------------------------------
  19: [ // a dragon folded from paper, and a scrap of it
    solid('M8 78L22 44L52 30L92 50L54 58Z', PAPER), solid('M8 78L54 58L84 64L40 88Z', '#d8c493'), solid('M22 44L16 12L40 34Z', '#8f63ff', 4), solid('M38 34L42 8L56 32Z', '#b89aff', 4),
    flat('M50 40L66 44L56 51Z', '#ff5a5f'), solid('M70 74L88 70L92 88L74 92Z', PAPER, 3.5), stroke('M77 78L85 76M78 84L87 82', '#7fa0e8', 2.5)
  ],
  20: [ // a paper plane on a rising wind
    solid(circle(70, 30, 15), '#ffd23e', 4), solid('M12 38L88 26L52 66L44 50Z', PAPER), flat('M44 50L82 30L52 66Z', '#cfe0f5'), stroke('M44 50L84 28', INK, 3.5),
    stroke('M22 90Q14 72 26 60M44 92Q36 82 42 72M66 90Q60 80 68 70', '#7ef0b8', 5)
  ],
  21: [ // one note, and the city hears it
    stroke('M28 24A36 36 0 0 0 28 76M72 24A36 36 0 0 1 72 76', '#22d3ee', 6), stroke('M16 12A52 52 0 0 0 16 88M84 12A52 52 0 0 1 84 88', '#0e7c8f', 5),
    solid('M42 26L66 20V60', PAPER, 0.01), ...wire('M43 66V28L64 22V58', PAPER, 6), solid('M28 67A9 7 0 1 0 46 66A9 7 0 1 0 28 67ZM49 60A9 7 0 1 0 67 59A9 7 0 1 0 49 60Z', PAPER, 4)
  ].filter((s) => s.w !== 0.01),
  22: [ // a clock that grew roots
    stroke('M34 24L22 10M66 24L78 10M36 84L18 94M64 84L82 94M48 86L46 96', INK, 9), stroke('M34 24L22 10M66 24L78 10M36 84L18 94M64 84L82 94M48 86L46 96', '#dccfb2', 4.5),
    solid('M28 86V36L42 18H58L72 36V86Z', '#8a5a3c'), solid(circle(50, 44, 17), '#fff3d6', 4), stroke('M50 45L40 37M50 45L61 37', INK, 4), flat(circle(44, 47, 3) + circle(56, 47, 3), '#ff6b1f'),
    solid('M40 66H60V82H40Z', '#2b1a14', 3), flat('M50 81C41 75 44 68 50 72C56 68 59 75 50 81Z', '#ff7a2b')
  ],
  23: [ // the last note, frozen
    solid('M50 6L74 30L68 76L50 94L32 76L26 30Z', '#9beeff'), flat('M50 6L74 30L50 38Z', '#e4fbff'), flat('M50 38L68 76L50 94Z', '#58bfe8'), stroke('M26 30L50 38L74 30M50 38V94', '#2b78b8', 3.5),
    ...wire('M46 66V48L58 45V61', '#ffd23e', 4)
  ],
  // 6. Echoes in the sand ----------------------------------------------------------
  24: [ // the pyramid is still wet
    solid(circle(70, 28, 15), '#ff7d5c', 4), solid('M50 18L92 84H8Z', '#ffc265'), flat('M50 23L86 81H56Z', '#d98a3c'),
    stroke('M34 48H46M26 62H50M18 75H40', '#c2742c', 4), solid('M42 84V72Q50 62 58 72V84Z', INK, 2), solid('M80 80Q84 72 88 80Q90 90 84 90Q78 90 80 80Z', '#4aa3ff', 3)
  ],
  25: [ // a house, half drawn
    solid('M22 46H50V86H22Z', '#c98a4a'), solid('M50 14V46H12Z', '#e0503f'), solid('M30 62H42V86H30Z', '#5c3820', 4),
    { ...stroke('M50 14L88 46H78V86H50', PAPER, 5), dash: '8 8' }, solid('M58 56H70V68H58Z', '#7fe0ff', 4)
  ],
  26: [ // a folder that spilled over
    solid('M10 20H34L42 28H70V74H10Z', '#ffc24a'), solid('M10 36H74L66 74H10Z', '#ffd97a', 4),
    solid('M52 46L74 40L80 62L58 68Z', PAPER, 4), stroke('M59 51L71 48M61 58L73 55', '#5bb8ff', 3.5), solid('M70 66L90 72L84 90L64 84Z', '#7ef0b8', 4), solid('M36 72H54V90H36Z', '#ff7aa8', 4),
    flat('M41 77H49V85H41Z', PAPER), solid(circle(86, 50, 5), '#c06bff', 3.5), solid(circle(20, 86, 5), '#5bb8ff', 3.5)
  ],
  27: [ // the chime in the sand
    solid('M46 8H54V20H46Z', '#c98a4a', 4), solid('M50 16Q72 18 74 46L82 66H18L26 46Q28 18 50 16Z', '#5fe6d8'), stroke('M38 32Q34 40 33 50', PAPER, 5),
    solid(circle(50, 70, 8), '#ffd23e', 4), solid('M8 80Q22 70 36 80T64 80T92 80V92H8Z', '#ffb457', 4)
  ],
  // 7. The last edit ---------------------------------------------------------------
  28: [ // one viewer
    solid('M6 50Q26 20 50 20Q74 20 94 50Q74 80 50 80Q26 80 6 50Z', PAPER), solid(circle(50, 50, 23), '#ff3b5e', 4), flat(circle(50, 50, 10), INK), flat(circle(54, 45, 4), '#ffffff')
  ],
  29: [ // a tab left open, with music leaking out
    solid('M10 24H40L46 34H86V84H10Z', '#4a86ff'), flat('M14 42H82V80H14Z', '#dcebff'), solid('M30 80V50H56V80Z', INK, 2), solid('M30 50L50 44V74L30 80Z', '#ffc24a', 4),
    ...wire('M66 62V40L80 36V54', '#ff5d8f', 5), solid(circle(62, 63, 5.5) + circle(76, 56, 5.5), '#ff5d8f', 3.5)
  ],
  30: [ // the record that counts down
    solid(circle(46, 54, 36), '#1a1c2b'), stroke(circle(46, 54, 26) + circle(46, 54, 19), '#4b5070', 2.5), solid(circle(46, 54, 12), '#8f63ff', 3.5), flat(circle(46, 54, 3), INK),
    ...wire('M84 12V38L66 58', '#e8ecf6', 5), solid(circle(84, 14, 7), '#ff5d8f', 3.5)
  ],
  31: [ // the slide with the tower on it
    stroke('M50 74L32 94M50 74L68 94', INK, 9), stroke('M50 74L32 94M50 74L68 94', '#c98a4a', 4), solid('M10 16H90V74H10Z', PAPER), flat('M12.5 18.5H87.5V27H12.5Z', '#ffc24a'),
    solid('M22 66V52H34V66Z', '#4a86ff', 3.5), solid('M40 66V44H52V66Z', '#9b7bff', 3.5), solid('M58 66V38L67 28L76 38V66Z', '#ff4c69', 3.5)
  ],
  32: [ // the rocket behind the barrier
    solid('M50 6Q70 24 66 58H34Q30 24 50 6Z', '#eef1f8'), solid('M34 42L20 62L34 60ZM66 42L80 62L66 60Z', '#ff6b2e', 4), solid(circle(50, 34, 8), '#45c2ff', 4), solid('M42 58H58L50 76Z', '#ffb02e', 4),
    solid('M6 74H94V90H6Z', '#ffd23e'), flat('M14 76H26L20 88H8ZM38 76H50L44 88H32ZM62 76H74L68 88H56ZM84 76H92V82L89 88H78Z', INK)
  ],
  33: [ // something scratches inside
    solid('M50 8L88 28V72L50 92L12 72V28Z', '#ff8f2e'), flat('M50 48L85.5 29.5V70.5L50 89Z', '#c65a17'), flat('M50 11L85 29L50 47L15 29Z', '#ffc46b'), stroke('M12 28L50 48L88 28M50 48V92', INK, 5),
    stroke('M22 50L30 66M30 48L38 72M40 58L43 74', PAPER, 4), flat(circle(68, 60, 5), '#8cff00')
  ],
  34: [ // one line short of a circle, and the pencil that can finish it
    solid(circle(44, 54, 36), '#04161c'), stroke('M66 34A30 30 0 1 0 73 60', '#22e6ff', 9), stroke('M28 48L36 54L28 60M42 62H54', '#8cff00', 6), ...pencil
  ],
  [EPILOGUE_LOGO]: [ // the last line was a door
    solid('M22 90V14H70V90Z', '#ffd98a'), solid('M22 14L58 24V94L22 90Z', '#ff8a2b'), flat(circle(50, 58, 4), INK), flat('M62 18H67V87H62Z', '#fff4c9'),
    solid('M80 16L84 26L94 27L86 34L89 45L80 39L70 45L73 34L65 27L76 26Z', '#ffe27a', 4)
  ]
};

const FRAME = 'M20 5H80Q95 5 95 20V80Q95 95 80 95H20Q5 95 5 80V20Q5 5 20 5Z';
const BOSS_FRAME = 'M4 -7Q8 3 22 5H78Q92 3 96 -7Q101 8 95 22V80Q95 95 80 95H20Q5 95 5 80V22Q-1 8 4 -7Z';
const SHINE = 'M14 26V21Q14 13 22 13H50';
const DEEP = ['#123150', '#0c3a3a', '#33285f', '#4b2a3c', '#173358', '#5a2a45', '#3b1737'];

const isMark = (stage) => Object.hasOwn(MARKS, stage);
const chapterOf = (stage) => (stage === EPILOGUE_LOGO ? CHAPTERS.length : ROUTE[stage - 1].chapter);

/** The shapes of a mark: in its frame, or bare for a wall. */
export function logoShapes(stage, framed = true) {
  if (!isMark(stage)) return [];
  if (!framed) return MARKS[stage];
  const chapter = chapterOf(stage);
  const frame = BOSS_STAGES.includes(stage) ? BOSS_FRAME : FRAME;
  return [
    { d: frame, fill: DEEP[chapter - 1], line: INK, w: 10 }, { d: frame, line: CHAPTERS[chapter - 1].color, w: 4.5 },
    { d: SHINE, line: '#ffffff55', w: 3 }
  ];
}

const attrs = ({ d, fill, line, w, dash }) => `<path d="${d}" fill="${fill || 'none'}"` +
  (line ? ` stroke="${line}" stroke-width="${w}"` : '') + (dash ? ` stroke-dasharray="${dash}"` : '') + '/>';
const INSET = 'translate(9.5 10.5) scale(.81)';

/** The mark as an SVG for the page. It names the stage only when `label` is given. */
export function logoSVG(stage, { framed = true, label = '', className = 'stage-logo' } = {}) {
  if (!isMark(stage)) return '';
  const art = MARKS[stage].map(attrs).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${className}" viewBox="-4 -12 108 112" focusable="false" stroke-linejoin="round" stroke-linecap="round" ` +
    (label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"') + '>' +
    (framed ? logoShapes(stage).map(attrs).join('') + `<g transform="${INSET}">${art}</g>` : art) + '</svg>';
}

const paths = new Map();
function paint(ctx, shapes) {
  for (const { d, fill, line, w, dash } of shapes) {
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
}

/** The mark on a canvas, `size` wide, centred on x, y. */
export function drawLogo(ctx, stage, x, y, size, { framed = true, alpha = 1 } = {}) {
  if (!isMark(stage) || !globalThis.Path2D) return false;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 100, size / 100);
  if (framed) {
    paint(ctx, logoShapes(stage));
    ctx.translate(9.5, 10.5);
    ctx.scale(0.81, 0.81);
  }
  paint(ctx, MARKS[stage]);
  ctx.restore();
  return true;
}

// --- In the arenas --------------------------------------------------------------
/** The mark of the stage behind the exit, hung over the door once it opens. */
export class DoorSign {
  constructor(game) {
    this.game = game;
    this.openedAt = null;
  }

  draw(ctx, camera, portalZ = 0, height = 720) {
    const { stageManager: stages, route, state, creativeMode } = this.game;
    const door = stages.exitDoor;
    if (state !== 'PLAYING' || !door?.isOpen || stages.exitNote || stages.isTrophyRoom || creativeMode || !route?.active) {
      this.openedAt = null;
      return false;
    }
    this.openedAt ??= stages.stageTime;
    const age = stages.stageTime - this.openedAt;
    const top = door.y - door.height;
    // The camera adapters reuse one point.
    const foot = camera.worldToScreen(door.x, door.y, portalZ).y;
    const at = camera.worldToScreen(door.x, top - 78, portalZ);
    if (at.visible === false) return false;
    const size = Math.max(36, Math.min(92, (foot - at.y) * 0.36));
    const pop = age < 0.4 ? 1 - Math.cos((age / 0.4) * Math.PI * 1.5) * Math.exp(-age * 7) : 1;
    let x = at.x;
    let y = at.y;
    // Where the HUD would cover it, hang the sign beside the door instead.
    if (y - size / 2 < (height < 500 ? 132 : 90)) {
      const side = camera.worldToScreen(door.x - 82, door.y - door.height * 0.55, portalZ);
      x = Math.min(side.x, x - size * 0.8);
      y = side.y;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(stages.stageTime * 2.1) * 0.06);
    drawLogo(ctx, stages.currentStage + 1, 0, 0, size * pop);
    ctx.restore();
    return true;
  }
}

/** 2D themes that already have a landmark of their own to look at. */
const HAS_LANDMARK = new Set(['dark_core', 'drawing_vault', 'back_cover', 'updraft', 'hushabye_city', 'thyme_garden', 'ice_caves', 'desert_pyramid',
  'pencil_village', 'spillover', 'the_sift', 'video_studio', 'browser_cache', 'music_player', 'slides', 'rocket_corp_exterior', 'rocket_corp']);
const MURAL_SIZE = 380;
let mural = null;
/** A large, faint mark far behind the fight, so a 2D arena has something to be remembered by. */
export function drawMural(ctx, stages, camera, groundY) {
  const stage = stages.currentStage;
  if (stages.isTrophyRoom || !isMark(stage) || HAS_LANDMARK.has(stages.theme) || !globalThis.Path2D) return false;
  if (mural?.stage !== stage) {
    const canvas = globalThis.document?.createElement?.('canvas');
    const own = canvas?.getContext?.('2d');
    if (!own) return false;
    canvas.width = canvas.height = MURAL_SIZE;
    drawLogo(own, stage, MURAL_SIZE / 2, MURAL_SIZE / 2, MURAL_SIZE * 0.94, { framed: false });
    mural = { stage, canvas };
  }
  ctx.save();
  ctx.globalAlpha *= 0.3 * (1 - Math.min(1, stages.whiteVoidProgress || 0));
  ctx.drawImage(mural.canvas, (camera?.x || 0) * 0.62 - MURAL_SIZE / 2, groundY - MURAL_SIZE - 46);
  ctx.restore();
  return true;
}

/** The band along the foot of a 3D wall. The name repeats, so pillars never hide it. */
export function drawWallBand(ctx, w, h, stage, skirt = INK) {
  if (!isMark(stage) || stage > ROUTE.length) return false;
  const top = h - 68;
  const name = ROUTE[stage - 1].name.toUpperCase();
  ctx.fillStyle = skirt;
  ctx.fillRect(0, top, w, 68);
  ctx.fillStyle = CHAPTERS[chapterOf(stage) - 1].color;
  ctx.fillRect(0, top, w, 5);
  ctx.font = "400 26px 'Bungee', Impact, sans-serif";
  ctx.textAlign = 'left';
  const text = Math.ceil(ctx.measureText?.(name)?.width || name.length * 20);
  const step = w / Math.max(1, Math.floor(w / (text + 92)));
  for (let x = (step - text - 56) / 2; x < w - 10; x += step) {
    drawLogo(ctx, stage, x + 22, top + 38, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, x + 56, top + 48);
  }
  return true;
}
