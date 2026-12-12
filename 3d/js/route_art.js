// Tiny campaign postcards. No SVG IDs, so identical cards can coexist.
const ink = '#10132a';
const palette = [
  ['#143459', '#58d9ff'], ['#0a353c', '#53efa6'], ['#392f6b', '#b09bff'],
  ['#4e2948', '#ffc654'], ['#19355f', '#70e8fc'], ['#873858', '#ff987a'],
  ['#2c1c46', '#ff6882']
];
const path = (d, fill, stroke = 'none', weight = 3) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`;
const draw = (d, fill) => path(d, fill, ink);
const line = (d, color, width) => path(d, 'none', color, width);
const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const group = (transform, art) => `<g transform="${transform}">${art}</g>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const glow = (x, y, r, tint) => repeat(4, i => dot(x, y, r * (1 + i / 3), tint + '17'));
const sparkle = 'M22 24h8m-4-4v8M278 47h10m-5-5v10M225 12h4m-2-2v4M54 80h6m-3-3v6';
const cursor = draw('M0 0L8 31L13 22L21 30L26 25L18 17L29 15Z', '#fffdf2');
const scan = (color) => line('M0 44h40m12 0h4M30 51h55M0 90h48M231 23h26m8 0h8M245 82h55m-23 8h19', color + '66');

function pane(color, screen, contents) {
  return path('M5 0H112Q117 0 117 5V68Q117 73 112 73H5Q0 73 0 68V5Q0 0 5 0Z', screen, color) +
    line('M1 14H116', color, 2) + dot(9, 7, 2.5, '#ff686c') + dot(17, 7, 2.5, '#ffdd66') +
    dot(25, 7, 2.5, '#6fe297') + line('M90 7H109', color, 2) + contents;
}

function desktop(c) {
  return scan(c) +
    group('translate(146 10) rotate(6)', pane(c, '#172746',
      line('M9 25h35m-25 9h9m7 0h16M9 59h21M95 49h30m-24 7h20', '#637cb7') +
      path('M63 29h13v-5h13v7h8v21h-8v9h-7v-8H67v8h-7v-9h-7V35h10Z M93 26h28v6H93Zm18 12h22v4h-22Z', '#ff5378') +
      line('M53 42h15m13 0h23', ink, 6) + line('M64 42h4m14 0h4', '#ffdf93', 4))) +
    group('translate(46 32) rotate(-9)', draw('M0 0H85L105 19V85H0Z', '#c0e9ff') +
      draw('M85 0V19H105Z', '#6ca8e6') + line('M14 21h49M14 34h60M14 47h74M14 60h80', '#6ca8e6', 2) +
      line('M25 1v82', '#fd7a71', 2)) +
    line('M59 99Q101 82 82 95T102 101L122 93', ink, 4) +
    group('translate(118 95) rotate(41)', draw('M0 0L-11 -26V-110Q-11 -115 -6 -115H6Q11 -115 11 -110V-26Z', '#ffc679') +
      draw('M-11 -26V-99H11V-26L5 -30L0 -26L-5 -30Z', '#ff9d17') +
      line('M-6 -35V-92', '#fff180', 4) + draw('M-11 -106Q-11 -116 -6 -116H6Q11 -116 11 -106V-99H-11Z', '#ff7588') +
      draw('M-12 -99H12V-88H-12Z', '#a9c2e0') + path('M0 0L-5 -12H5Z', ink)) +
    group('translate(219 76)', cursor);
}

function terminal(c) {
  return scan(c) +
    group('translate(111 18) skewX(-8) scale(1.26)', pane(c, '#0e232d',
      line('M26 28l12 10-12 10M48 49h17', c, 5) +
      line('M75 27h28M85 35h20M54 61h30m8 0h10', '#308979', 3))) +
    group('translate(31 25) rotate(-9 40 48)', draw('M9 24H76L68 87H17Z', '#30a99c') +
      path('M18 30h33l-2 52H24Z', '#68eeb5') + line('M28 44l2 27M42 44v27M56 44l-2 27', '#1d6575', 5) +
      draw('M0 22L70 7L72 17L2 32ZM23 16L22 7L45 2L47 11Z', '#b0ffe2')) +
    path('M110 18h8v8h-8ZM95 8h5v5h-5ZM120 34h11v11h-11ZM100 41h7v7h-7Z', '#ffcb58') +
    group('translate(226 75)', cursor);
}

const cloud = (at, c) => group(at, path('M0 32Q0 15 19 16Q31 -13 53 12Q78 -2 86 22Q103 19 104 32Z', c));

function cloudTabs(c) {
  return cloud('translate(-17 23)', '#7363c2') + cloud('translate(209 5)', '#7363c2') +
    repeat(3, i => group(['translate(33 46) rotate(-11)', 'translate(162 22) rotate(11)', 'translate(87 27) scale(1.1)'][i],
      path('M0 7V-8H40L48 1H88V7Z', i === 2 ? '#ff668a' : c) +
      pane(i === 2 ? '#ffdfea' : c, i === 2 ? '#39325e' : '#524884', i === 2
        ? draw('M58 20L82 61H34Z', '#ff7290') + line('M58 34v12m0 9v0', ink, 5)
        : line('M12 28h32M12 38h79M12 49h94', '#9286ce', 4)))) +
    cloud('translate(-8 78) scale(1.6)', '#c0b8ff') + cloud('translate(196 74) scale(1.6)', '#c0b8ff') +
    cloud('translate(97 101)', '#8173cb') + cloud('translate(4 100)', '#8572ce') +
    group('translate(175 79)', cursor);
}

function portal(c) {
  const pillar = draw('M0 97V8L9 0H29L36 11V97Z', '#845258') +
    path('M4 10L10 4H16V97H4Z', '#dd8758') + line('M0 28H35M0 61H35', ink, 4) +
    line('M13 43l6-6 6 6-6 7Z', '#ffe27a');
  return glow(150, 71, 67, c) +
    path('M0 104V64H16V52H31V72H52V37H70V92H224V53H243V72H275V43H300V126H0Z', '#472338') +
    draw('M98 52Q149 -35 202 52V111H98Z', '#d88451') +
    draw('M106 62Q150 -17 194 62V111H106Z', '#652e46') +
    line('M108 61Q150 -11 192 61', '#ffe996', 4) +
    group('translate(61 26) skewX(6)', pillar) + group('translate(239 26) scale(-1 1) skewX(6)', pillar) +
    draw('M-2 126V106H78V98H222V106H302V126Z', '#442438') +
    line('M1 109H78L92 102H208L222 109H299M100 112H200M85 120H215', '#ef9c57') +
    glow(150, 65, 29, c) + dot(150, 65, 24, '#ff8a23') + dot(148, 62, 21, c) +
    path('M146 48L150 59L162 62L151 66L147 78L142 66L131 62L142 58Z', '#ffffd5') +
    group('translate(150 65) rotate(-22)', line('M-23 -7C-75 0 12 18 38 4Q49 -4 22 -7', '#fff497', 2)) +
    line('M178 35v10m-5-5h10M121 50v6m-3-3h6', '#fffce4', 2);
}

function iceRift(c) {
  const isle = draw('M0 0L75 0L69 18L55 26L43 45L23 40L13 21Z', '#3d5994') +
    path('M12 11L34 15L41 41L25 37Z', '#687ed1') +
    draw('M-3 -5H78V7L62 9L55 27L51 10H26L21 21L16 9L-3 9Z', '#94edff') +
    line('M1 0H73', '#e2ffff', 4);
  const spikes = draw('M-3 127V44L10 29L14 71L32 59L22 93L60 81L47 109L101 128Z', '#4266b2') +
    path('M0 49L8 37L12 76L0 99L24 73L15 99L55 85L36 110L0 125Z', c);
  return glow(150, 55, 56, c) + cloud('translate(-39 73) scale(2)', '#435da4') +
    cloud('translate(155 67) scale(2)', '#435da4') + group('translate(47 34) scale(.88)', isle) +
    group('translate(181 54)', isle) + group('translate(92 88) scale(.54)', isle) +
    path('M154 -2L123 53L152 51L125 80L157 68L133 129L190 50L161 55L193 26L162 31L172 -2Z', '#795dd3') +
    line('M162 -2L138 42L173 37L141 72L172 60L141 128', '#a8feff', 6) +
    line('M162 -2L138 42L173 37L141 72L172 60L141 128', '#fff', 2) +
    spikes + group('translate(300 0) scale(-1 1)', spikes);
}

function echo(c) {
  const waves = repeat(3, i => `M${180 + 14*i} ${66 - 9*i}q${10 + 8*i} ${9 + 9*i} 0 ${18 + 18*i}`);
  return glow(208, 52, 55, c) + dot(208, 52, 36, '#ffda81') +
    path('M0 64Q44 49 98 76T211 79T300 68V126H0Z', '#e47758') +
    path('M0 89L46 40L92 89Z', '#b95751') + path('M0 89L46 40L32 89Z', '#ffa652') +
    draw('M36 110L126 18L205 110Z', '#a74b4b') + path('M42 107L125 22L96 107Z', '#ffb457') +
    line('M98 55h17M80 74h24M128 63h23M159 90h20', '#da7656') +
    path('M108 106V86L116 78H130L138 86V106Z', ink) +
    path('M0 92Q65 112 156 99T300 79V126H0Z', '#ffac63') +
    path('M0 92Q56 91 122 113T300 97V126H0Z', '#693155') +
    line(waves, ink, 7) + line(waves, '#fffda3', 3);
}

function tower(c) {
  const rows = (tint, level) => repeat(13, i => {
    const x = i * 24 - 4;
    const y = level + ((i*37 + level*3) % 33);
    return path(`M${x} ${y}h22v75h-22Z`, tint) +
      line(`M${x+5} ${y+7}h3m4 0h4M${x+5} ${y+16}h4`, i%3 ? '#af5068' : '#ffb780');
  });
  return glow(155, 66, 63, c) + rows('#582950', 47) +
    path('M60 111L0 28V1L76 109ZM238 111L300 31V8L224 107Z', '#ff998836') +
    rows('#201831', 80) + draw('M103 127V82H117V51H129V36H139V27H161V36H171V51H183V82H197V127Z', '#1e1831') +
    line('M113 125V90H126V56H136V43H151M167 58H175V88H188', '#ae4369', 4) +
    line('M136 63H163M136 74H163M136 85H163M136 96H163', c, 4) +
    line('M150 35V17', ink, 6) + glow(150, 17, 17, '#ff3447') +
    path('M0 24L150 13L300 24L150 20Z', '#ff4c69') + dot(150,17,7,c) + dot(150,17,3.5,'#fff3dc');
}

const scenes = [desktop, terminal, cloudTabs, portal, iceRift, echo, tower];
export function chapterArt(chapter) {
  const index = chapter - 1;
  if (!scenes[index]) return '';
  const [sky, accent] = palette[index];
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"
    width="100%" viewBox="0 0 300 126" style="display:block;border-radius:10px"
    stroke-linejoin="round" stroke-linecap="round">
    <rect width="300" height="126" fill="${sky}"/>
    ${line(sparkle, accent, 2)}
    ${repeat(28, i => dot((i * 73) % 302, (i * 31) % 105, i % 3 ? 1 : 1.7, accent + 'a6'))}
    ${scenes[index](accent)}
  </svg>`;
}
