// Which perks the player holds this run. Its own small file, so that anything in
// the fight can ask without importing the menus (gameplay_features.js fills it).
export const ownedPerks = new Set();
export const hasPerk = (id) => ownedPerks.has(id);
/** Both halves of a pair: together they do a little more than each alone. */
export const hasPair = (a, b) => ownedPerks.has(a) && ownedPerks.has(b);
