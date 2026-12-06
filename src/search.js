'use strict';

/** People type what they call the thing, not our category names. Expand a few
 *  common campus synonyms so "airpods" finds "earbuds" and "bottle" finds
 *  "flask". Keep this list short and honest — a bad synonym is a wrong result. */
const SYNONYMS = {
  airpods: ['earbuds', 'headphones', 'airpods'],
  earbuds: ['earbuds', 'airpods', 'headphones'],
  headphones: ['headphones', 'earbuds'],
  mobile: ['phone', 'mobile'],
  phone: ['phone', 'mobile'],
  charger: ['charger', 'adapter', 'cable'],
  bottle: ['bottle', 'flask'],
  flask: ['flask', 'bottle'],
  bag: ['bag', 'backpack', 'rucksack'],
  backpack: ['backpack', 'bag'],
  laptop: ['laptop', 'macbook', 'notebook'],
  keys: ['keys', 'keychain'],
  specs: ['glasses', 'spectacles'],
  glasses: ['glasses', 'spectacles'],
  umbrella: ['umbrella'],
  id: ['card', 'id'],
  watch: ['watch', 'smartwatch'],
};

/** Split a query into term groups; each group is an OR of acceptable spellings. */
function expand(query) {
  const tokens = String(query || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 6);
  return tokens.map((token) => SYNONYMS[token] || [token]);
}

module.exports = { expand, SYNONYMS };
