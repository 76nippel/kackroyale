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
  // list owned entries with optional filter/sort
  list({ category = 'all', rarity = 'all', search = '', sort = 'rarity' } = {}) {
    const q = search.trim().toLowerCase();
    const rows = Object.entries(this.data)
      .filter(([id, n]) => ITEMS[id] && n > 0)
      .map(([id, n]) => ({ item: ITEMS[id], count: n }))
      .filter((r) => (category === 'all' || r.item.category === category)
        && (rarity === 'all' || r.item.rarity === rarity)
        && (!q || r.item.name.toLowerCase().includes(q)));
    const byRarity = (a, b) => RARITIES[b.item.rarity].order - RARITIES[a.item.rarity].order;
    const byName = (a, b) => a.item.name.localeCompare(b.item.name, 'de');
    const sorters = {
      rarity: (a, b) => byRarity(a, b) || byName(a, b),
      name: byName,
      count: (a, b) => b.count - a.count || byName(a, b),
      value: (a, b) => b.item.value - a.item.value || byName(a, b),
    };
    return rows.sort(sorters[sort] || sorters.rarity);
  }
}
