// The sign on a post beside the door you come in by: what the house would like you to know.
// One line for each place, drawn once for both editions.
import { INK, PAPER, disc, rect, word } from './pen.js?v=1.1';

/** theme -> the lines on its sign. The hall at the end has its statues there instead. */
export const HOUSE_SIGNS = Object.freeze({
  desktop: ['SOMEBODY LEFT IT', 'ON ALL NIGHT'],
  animate: ['ONE FRAME', 'IS MISSING'],
  downloads: ['PLEASE', 'SIGN HERE'],
  firewall: ['DO NOT POKE'],
  bsod: ['SOMETHING BIG', 'CAME THROUGH'],
  recycle: ['NOTHING HERE', 'IS REALLY GONE'],
  lava_core: ['IT BREATHES'],
  terminal: ['TWO CURSORS,', 'ONE KEYBOARD'],
  virabot: ['DO NOT TAP', 'THE GLASS'],
  dark_core: ['SOMEBODY KNOCKED', 'OVER THE INK'],
  command_realm: ['STUCK', 'ON REPEAT'],
  browser_glitch: ['ONE OF THEM', 'IS REAL'],
  cloud_cache: ['SAVED FOUR TIMES', 'TO BE SAFE'],
  root_gateway: ['THIS IS AS DEEP', 'AS IT GOES'],
  film_set: ['QUIET', 'PLEASE'],
  cat_archive: ['SHOES OFF'],
  lucky_orb: ['EVERY TICKET', 'WINS SOMETHING'],
  drawing_vault: ['NOTHING IS EVER', 'REALLY DELETED'],
  back_cover: ['THERE ARE NO', 'MORE PAGES'],
  updraft: ['PLEASE MIND', 'THE STRINGS'],
  hushabye_city: ['QUIET HOURS:', 'ALL OF THEM'],
  thyme_garden: ['KEEP AN EYE', 'ON THE CLOCK'],
  ice_caves: ['SING', 'QUIETLY'],
  desert_pyramid: ['THE OLDEST', 'ANIMATION'],
  pencil_village: ['WET INK', 'MIND THE EDGE'],
  spillover: ['ROOM FOR', 'ONE MORE'],
  the_sift: ['IT PLAYS', 'EVERYTHING BACK'],
  video_studio: ['99 SEATS LEFT'],
  browser_cache: ['PLEASE CLOSE THE', 'DOOR. ANY DOOR'],
  music_player: ['IT KNOWS', 'ONE SONG'],
  slides: ['THIS COULD HAVE', 'BEEN A LETTER'],
  rocket_corp_exterior: ['TAKE', 'THE STAIRS'],
  rocket_corp: ['THINK', 'INSIDE'],
  zero_day: ['34 COPIES,', 'NONE OF THEM RIGHT']
});

export const POST = 64;       // from the floor to the board
export const BESIDE = 50;     // from the middle of the door to the board
const LINE = 15;

/** The size of a place's board, or null. */
export function houseSign(theme) {
  const lines = HOUSE_SIGNS[theme];
  return lines ? { lines, w: Math.max(...lines.map((text) => text.length)) * 8.7 + 24, h: lines.length * LINE + 14 } : null;
}

/** The board alone; (0, 0) is its top left corner. */
export function drawBoard(c, { lines, w, h }) {
  rect(c, 0, 0, w, h, PAPER, 2.6, INK, 6);
  for (const x of [7, w - 7]) disc(c, x, h / 2, 1.8, '#a9874f');
  lines.forEach((text, i) => word(c, text, w / 2, 7.5 + LINE * (i + 0.5), "400 11.5px 'Bungee', Impact, sans-serif", INK));
}

/** Board and post, for the 2D edition; (x, ground) is the foot of the door. */
export function drawHouseSign(c, theme, x, ground) {
  const sign = houseSign(theme);
  if (!sign) return;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.translate(x + BESIDE, ground - POST - sign.h);
  rect(c, sign.w / 2 - 4, sign.h - 2, 8, POST + 2, '#a9774a', 2.6);
  drawBoard(c, sign);
  c.restore();
}
