// How our own places look in 3D, in tiles (place_tiles.js) and colours: read by the arena,
// the wall screen and the sky.
/** theme -> floor, what is under it, platforms, door frames, and the colours of the rest. */
export const PLACE_LOOKS = Object.freeze({
  drawing_vault: { floor: 'vault_floor', sub: 'vault_drawers', platform: 'vault_drawers', moving: 'garden_beam', door: 'vault_drawers', accent: 0xe2b24a, top: 0x7fa0b3, movingTop: 0xe3b873, rubble: 0x4a6678, back: '#15212d', frame: 0x6d5a34, air: 0x15212d, title: '#ffd98a', fog: 0.014 },
  back_cover: { floor: 'cover_cloth', sub: 'page_edges', platform: 'book_spine', moving: 'book_spine', door: 'book_spine', accent: 0xf0c65a, top: 0xf1e3bd, movingTop: 0xf0c65a, rubble: 0xf1e3bd, back: '#24123a', frame: 0xa02c45, air: 0x24123a, title: '#f0c65a', fog: 0.013 },
  updraft: { floor: 'paper_cloud', sub: 'cardboard', platform: 'cardboard', moving: 'cardboard', door: 'cardboard', accent: 0xff7a59, top: 0xcfe8f5, movingTop: 0xffc93c, rubble: 0xffffff, back: '#a9dcf2', frame: 0xffffff, air: 0x8fd0ef, title: '#fff0c4', fog: 0.007 },
  hushabye_city: { floor: 'star_quilt', sub: 'bed_wood', platform: 'bed_wood', moving: 'cardboard', door: 'bed_wood', accent: 0x8fe3ee, top: 0x8fe3ee, movingTop: 0xf4f8ff, rubble: 0x27446f, back: '#0c1a30', frame: 0x5b3f34, air: 0x0c1a30, title: '#8fe3ee', fog: 0.015 },
  thyme_garden: { floor: 'garden_turf', sub: 'garden_beam', platform: 'garden_beam', moving: 'garden_beam', door: 'garden_beam', accent: 0xc79a3d, top: 0x93b25f, movingTop: 0x93b25f, rubble: 0x4b3a30, back: '#5c7362', frame: 0x7b5a3d, air: 0x4a5d52, title: '#ffe9bd', fog: 0.012 },
  pencil_village: { floor: 'lawn_top', sub: 'pebble_wall', platform: 'desk_boards', moving: 'desk_boards', door: 'crate', accent: 0x74c04f, top: 0x8fd66a, movingTop: 0xffd0a8, rubble: 0xa8703f, back: '#a9dcf2', frame: 0xc98f55, air: 0x9fd6f2, title: '#fff0c4', fog: 0.008 },
  spillover: { floor: 'window_floor', sub: 'blank_canvas', platform: 'window_pile', moving: 'window_pile', door: 'window_pile', accent: 0xe879f9, top: 0xff9df2, movingTop: 0xdff9ff, rubble: 0x8d83b8, back: '#23124f', frame: 0x574a8f, air: 0x23124f, title: '#ff9df2', fog: 0.011 }
});
export const isPlace3D = (theme) => Object.hasOwn(PLACE_LOOKS, theme);
