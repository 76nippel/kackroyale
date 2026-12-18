// Inventory operations on save.inventory ({ itemId: count }).
import { ITEMS, RARITIES } from './FoodDatabase.js';

export class Inventory {
  constructor(save) {
    this.save = save;
  }
  get data() {
    return this.save.inventory;
  }
  count(id) {
    return this.data[id] || 0;
  }
  has(id, n = 1) {
    return this.count(id) >= n;
  }
  // free room until the stack size is reached
  space(id) {
    return ITEMS[id] ? Math.max(0, ITEMS[id].stack - this.count(id)) : 0;
  }
  // adds up to the stack size, returns how many were actually added
  add(id, n = 1) {
    if (!ITEMS[id] || n <= 0) return 0;
    const added = Math.min(n, this.space(id));
    if (added > 0) this.data[id] = this.count(id) + added;
    return added;
  }
  remove(id, n = 1) {
    if (!this.has(id, n)) return false;
    this.data[id] -= n;
    if (this.data[id] <= 0) delete this.data[id];
    return true;
  }
  hasAll(items) {
    return Object.entries(items).every(([id, n]) => this.has(id, n));
  }
  removeAll(items) {
    if (!this.hasAll(items)) return false;
    for (const [id, n] of Object.entries(items)) this.remove(id, n);
    return true;
  }
  totalCount() {
    return Object.values(this.data).reduce((a, b) => a + b, 0);
  }
  // favourites and locks: save.itemMeta = { fav: { id: true }, lock: { id: true } }
  isFav(id) {
    return !!this.save.itemMeta?.fav?.[id];
  }
  isLocked(id) {
    return !!this.save.itemMeta?.lock?.[id];
  }
  toggleMeta(kind, id) {
    const m = (this.save.itemMeta ||= { fav: {}, lock: {} });
    const set = (m[kind] ||= {});
    if (set[id]) delete set[id]; else set[id] = true;
    return !!set[id];
  }
  // storage overview: kinds owned, total pieces, how many stacks are full
  capacity() {
    const rows = Object.entries(this.data).filter(([id, n]) => ITEMS[id] && n > 0);
    return {
      kinds: rows.length,
      kindsMax: Object.keys(ITEMS).length,
      total: rows.reduce((a, [, n]) => a + n, 0),
      max: rows.reduce((a, [id]) => a + ITEMS[id].stack, 0),
      full: rows.filter(([id, n]) => n >= ITEMS[id].stack).map(([id]) => id),
    };
  }
  // list owned entries with optional filter/sort. Favourites always come first.
  list({ category = 'all', rarity = 'all', element = 'all', search = '', sort = 'rarity' } = {}) {
    const q = search.trim().toLowerCase();
    const mainEl = (it) => Object.entries(it.element).sort((a, b) => b[1] - a[1])[0]?.[0] || '~';
    const rows = Object.entries(this.data)
      .filter(([id, n]) => ITEMS[id] && n > 0)
      .map(([id, n]) => ({ item: ITEMS[id], count: n, fav: this.isFav(id), locked: this.isLocked(id) }))
      .filter((r) => (category === 'all' || r.item.category === category || (category === 'fav' && r.fav) || (category === 'locked' && r.locked))
        && (rarity === 'all' || r.item.rarity === rarity)
        && (element === 'all' || r.item.element[element] > 0)
        && (!q || r.item.name.toLowerCase().includes(q) || r.item.description.toLowerCase().includes(q)));
    const byRarity = (a, b) => RARITIES[b.item.rarity].order - RARITIES[a.item.rarity].order;
    const byName = (a, b) => a.item.name.localeCompare(b.item.name, 'de');
    const sorters = {
      rarity: (a, b) => byRarity(a, b) || byName(a, b),
      name: byName,
      count: (a, b) => b.count - a.count || byName(a, b),
      value: (a, b) => b.item.value - a.item.value || byName(a, b),
      element: (a, b) => mainEl(a.item).localeCompare(mainEl(b.item)) || byRarity(a, b) || byName(a, b),
      type: (a, b) => a.item.category.localeCompare(b.item.category) || byRarity(a, b) || byName(a, b),
    };
    const sorter = sorters[sort] || sorters.rarity;
    return rows.sort((a, b) => b.fav - a.fav || sorter(a, b));
  }
}
