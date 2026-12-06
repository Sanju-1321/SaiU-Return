/** People type what they call the thing, not our category names. */
const SYNONYMS: Record<string, string[]> = {
  airpods: ['earbuds', 'airpods', 'headphones'],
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
  watch: ['watch', 'smartwatch'],
  umbrella: ['umbrella'],
  id: ['card', 'id'],
  wallet: ['wallet', 'purse'],
};

export function expandQuery(query: string): string[][] {
  return String(query || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 6)
    .map((token) => SYNONYMS[token] ?? [token]);
}
