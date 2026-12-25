// ============================================================================
// Who is on stage. Each game tells the speech engine where its characters are,
// so a line comes from the character who says it: from them when they are on
// the field, as a call-in when they are elsewhere, and not at all before they
// have joined.
// ============================================================================
import { FRIEND_JOINS } from './story.js?v=1.0';

const SAME_PERSON = {
  chosen_one: 'chosen', creeking: 'creaking', mutant_enderman: 'mutated_enderman',
  glitched_enderman: 'mutated_enderman', far_lands_entity: 'mutated_enderman', p2: 'player2'
};
const keys = new Map();
/** One name per character: 'ally-red', 'redAlly:campaign' and 'RED' all give 'red'; 'warden_boss' gives 'warden'. */
export function speakerKey(id) {
  const raw = String(id || '');
  let key = keys.get(raw);
  if (key !== undefined) return key;
  key = raw.replace(/:.*$/, '').replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase().replace(/[-\s]+/g, '_')
    .replace(/^(ally|mercenary|the)_/, '').replace(/_(boss|ally)$/, '');
  if (/^player($|_)/.test(key)) key = 'orange';
  else if (key.startsWith('zombie')) key = 'zombie';
  key = SAME_PERSON[key] || key;
  if (keys.size > 400) keys.clear();
  keys.set(raw, key);
  return key;
}

export const isFriend = (key) => Object.hasOwn(FRIEND_JOINS, key);
/** The hero's side of the story: they speak from pale bubbles. */
export const onHeroSide = (key) => key === 'orange' || isFriend(key) || key === 'cured_mario' || key === 'player2';

/**
 * @param {object} opts { allies: the ally manager, enemies: () => the live enemy list }
 * @returns {{ joined(key): boolean, find(key): object|null }}
 */
export function createCast({ allies, enemies }) {
  return {
    joined: (key) => (key === 'king' ? Boolean(allies.unlocked?.king) : allies.unlocked?.[key] !== false),
    find(key) {
      if (key === 'cursor') return allies.activeCursors?.at(-1) || null;
      if (isFriend(key)) return allies.activeAllies?.find((a) => a.type === key && !a.isDead && !a.retreating) || null;
      let found = allies.activeAllies?.find((a) => a.type === key) || null; // H4C3R, once finished
      if (found) return found;
      for (const e of enemies() || []) {
        if (speakerKey(e?.type) !== key) continue;
        if (!e.isDead) return e;
        found = e;
      }
      return found;
    }
  };
}
