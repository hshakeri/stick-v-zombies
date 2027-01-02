// What bosses and runners drop, in 3D: a coin of paper with its picture on both sides.
// It rocks instead of spinning, so the picture can be read at any moment.
import * as THREE from '../lib/three.module.min.js';
import { cutout, plate } from './place_kit3d.js?v=1.3';
import { disc } from './pen.js?v=1.1';
import { drawIcon } from './icons.js?v=1.1';

const SIDE = 46; // the picture's side, in units of the drawings

/** One coin. `look` is an entry of LOOT (gameplay_features.js). */
export function createLootCoin3D(look) {
  const coin = new THREE.Group();
  plate(coin, new THREE.MeshStandardMaterial({ color: look.color, emissive: look.color, emissiveIntensity: 0.55, roughness: 0.4 }), 0.66, 0.16, 0);
  const face = (c) => { disc(c, SIDE / 2, SIDE / 2, 19, '#fffaf0', 2.2); drawIcon(c, look.icon, SIDE / 2, SIDE / 2, 27); };
  cutout(coin, SIDE, SIDE, face, 0, 0, 0.09, 4);
  cutout(coin, SIDE, SIDE, face, 0, 0, -0.09, 4).rotation.y = Math.PI;
  return coin;
}

export function rockLootCoin3D(coin, dt) {
  coin.userData.turn = (coin.userData.turn || 0) + dt * 2.4;
  coin.rotation.y = Math.sin(coin.userData.turn) * 0.7;
}
