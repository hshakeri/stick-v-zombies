// Puts the pictures of icons.js on the page: every element with data-icon gets one, every
// element with data-sign the same sign as its button for thumbs (touch_controls.js).
import { looks } from '../../js/systems/looks.js?v=12.5';
import { iconSVG } from './icons.js?v=1.1';
import { signSVG } from './touch_controls.js?v=1.0';

export function setIcon(el, name) {
  if (!el || el.dataset?.icon === name && el.innerHTML) return;
  if (el.dataset) el.dataset.icon = name;
  el.innerHTML = iconSVG(name);
}
export function dressPage(doc = globalThis.document) {
  looks.icon = iconSVG;
  for (const el of doc?.querySelectorAll?.('[data-icon]') || []) el.innerHTML = iconSVG(el.dataset.icon);
  for (const el of doc?.querySelectorAll?.('[data-sign]') || []) el.innerHTML = signSVG(el.dataset.sign);
}
