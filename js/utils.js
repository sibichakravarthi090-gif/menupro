/* ==========================================================================
   utils.js  —  Helper functions shared by the admin app AND the customer menu
   Contents: Utils (formatting, prices, recommendations), ICONS, Stock
   (inventory rules), Track (analytics tracking), Lang (translations), Theme
   ========================================================================== */

const Utils = {
  /* Escape text before putting it inside HTML (prevents broken markup / XSS) */
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  pad(n) { return String(n).padStart(2, '0'); },
  dateStr(d) { return d.getFullYear() + '-' + Utils.pad(d.getMonth() + 1) + '-' + Utils.pad(d.getDate()); },
  today() { return Utils.dateStr(new Date()); },
  addDays(dateString, n) {
    const d = new Date(dateString + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return Utils.dateStr(d);
  },
  nowIso() { return new Date().toISOString(); },
  fmtDate(s) {
    if (!s) return '—';
    const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s);
    return isNaN(d) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  },
  fmtDateTime(s) {
    if (!s) return '—';
    const d = new Date(s);
    return isNaN(d) ? '—' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  },
  round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; },
  money(n) {
    n = Utils.round2(n);
    return CURRENCY + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  },
  num(n) { return Number(n || 0).toLocaleString('en-IN'); },
  qty(n) { return Math.round(Number(n) * 1000) / 1000; },
  uniq(arr) { return [...new Set(arr)]; },
  splitList(text) {            // "a, b ,c" -> ["a","b","c"]
    return Utils.uniq(String(text || '').split(',').map(s => s.trim()).filter(Boolean));
  },

  /* ---------- Look-ups ---------- */
  item(id) { return Store.db.items.find(i => i.id === id); },
  category(id) { return Store.db.categories.find(c => c.id === id); },
  tag(id) { return Store.db.tags.find(t => t.id === id); },
  sortedCategories() { return [...Store.db.categories].sort((a, b) => a.display_order - b.display_order); },

  /* ---------- Item status ---------- */
  STATUS: {
    available: { label: 'Available', cls: 's-available' },
    limited: { label: 'Limited Stock', cls: 's-limited' },
    out: { label: 'Out of Stock', cls: 's-out' },
    new: { label: 'New Item', cls: 's-new' }
  },
  statusBadge(status) {
    const s = Utils.STATUS[status] || Utils.STATUS.available;
    return `<span class="badge ${s.cls}">${s.label}</span>`;
  },
  tagChip(tag, small) {
    if (!tag) return '';
    return `<span class="chip ${small ? 'chip-sm' : ''}" style="--chip:${Utils.esc(tag.color)}">${Utils.esc(tag.icon)} ${Utils.esc(tag.name)}</span>`;
  },
  tagChips(item, small) {
    return (item.dietary_tags || []).map(id => Utils.tagChip(Utils.tag(id), small)).join('');
  },

  /* ---------- Offers and prices ---------- */
  offerState(offer, today = Utils.today()) {
    if (!offer.is_active) return 'inactive';
    if (today < offer.start_date) return 'scheduled';
    if (today > offer.end_date) return 'expired';
    return 'active';
  },
  /* The price a customer pays right now (lowest running offer wins) */
  effectivePrice(item) {
    const running = Store.db.pricing.filter(p => p.item_id === item.id && Utils.offerState(p) === 'active' && p.special_price < item.price);
    let best = null;
    running.forEach(o => { if (!best || o.special_price < best.special_price) best = o; });
    if (best) {
      return { price: best.special_price, original: item.price, discounted: true, offer: best,
        percent: Math.round((1 - best.special_price / item.price) * 100) };
    }
    return { price: item.price, original: item.price, discounted: false, offer: null, percent: 0 };
  },
  priceHtml(item) {
    const p = Utils.effectivePrice(item);
    return p.discounted
      ? `<span class="price"><span class="price-now">${Utils.money(p.price)}</span> <s class="price-old">${Utils.money(p.original)}</s></span>`
      : `<span class="price"><span class="price-now">${Utils.money(p.price)}</span></span>`;
  },
  /* Work out the special price for an offer. Returns a number (2 decimals). */
  calcSpecial(price, type, value) {
    let sp;
    if (type === 'percent') sp = price * (1 - value / 100);
    else if (type === 'amount') sp = price - value;
    else sp = value;
    return Utils.round2(sp);
  },

  /* ---------- Images ---------- */
  placeholderSvg(emoji, name) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FCE7F3"/><stop offset="1" stop-color="#FDA4AF"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#g)"/>
<text x="400" y="330" font-size="190" text-anchor="middle">${emoji || '🍽️'}</text>
<text x="400" y="470" font-size="38" font-family="Arial,sans-serif" fill="#9F1239" text-anchor="middle">${Utils.esc((name || '').slice(0, 34))}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  },
  /* If a food photo fails to load we swap in a pretty placeholder */
  imgFallback(img) {
    if (img.dataset.failed) return;
    img.dataset.failed = '1';
    img.src = Utils.placeholderSvg(img.dataset.emoji, img.dataset.name);
  },
  imgTag(item, cls = '') {
    const cat = Utils.category(item.category_id);
    const src = item.image && item.image.trim() ? item.image : Utils.placeholderSvg(cat ? cat.icon : '🍽️', item.name);
    return `<img class="${cls}" src="${Utils.esc(src)}" alt="${Utils.esc(item.name)}" loading="lazy"
      data-emoji="${Utils.esc(cat ? cat.icon : '🍽️')}" data-name="${Utils.esc(item.name)}" onerror="Utils.imgFallback(this)">`;
  },

  /* ---------- Analytics helpers ---------- */
  /* Add up analytics rows. opts: {from, to, itemId} (dates are 'YYYY-MM-DD') */
  sumStats(opts = {}) {
    let views = 0, orders = 0, revenue = 0;
    Store.db.analytics.forEach(r => {
      if (opts.itemId && r.item_id !== opts.itemId) return;
      if (opts.from && r.date < opts.from) return;
      if (opts.to && r.date > opts.to) return;
      views += r.views; orders += r.orders; revenue += r.revenue;
    });
    return { views, orders, revenue: Utils.round2(revenue) };
  },
  /* One pass: stats for every item in a date range -> { itemId: {views, orders, revenue} } */
  statsByItem(from, to) {
    const map = {};
    Store.db.items.forEach(i => { map[i.id] = { views: 0, orders: 0, revenue: 0 }; });
    Store.db.analytics.forEach(r => {
      if (from && r.date < from) return;
      if (to && r.date > to) return;
      const m = map[r.item_id];
      if (m) { m.views += r.views; m.orders += r.orders; m.revenue += r.revenue; }
    });
    return map;
  },
  /* "You may also like": same category + shared tags + popularity */
  recommend(itemId, n = 3) {
    const base = Utils.item(itemId);
    if (!base) return [];
    const stats = Utils.statsByItem(Utils.addDays(Utils.today(), -29), Utils.today());
    const maxOrders = Math.max(1, ...Object.values(stats).map(s => s.orders));
    return Store.db.items
      .filter(i => i.id !== itemId && i.status !== 'out')
      .map(i => {
        let score = 0;
        if (i.category_id === base.category_id) score += 3;
        score += i.dietary_tags.filter(t => base.dietary_tags.includes(t)).length;
        score += 2 * (stats[i.id].orders / maxOrders);
        return { i, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .map(x => x.i);
  }
};

/* ==========================================================================
   Icons (small inline SVGs)
   ========================================================================== */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
  categories: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  items: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 4v16"/>',
  menu: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  versions: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pricing: '<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  inventory: '<path d="M21 8l-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  tags: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15z"/><path d="M5 19l8-8"/>',
  analytics: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
  reports: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM17 20h4M20 17v3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  hamburger: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/>',
  upload: '<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M4 21h16"/>',
  printer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="9" rx="2"/><path d="M7 14h10v7H7z"/>',
  up: '<path d="M18 15l-6-6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
  check: '<path d="M5 12l5 5 10-10"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M17 4.5a3.5 3.5 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  external: '<path d="M14 3h7v7"/><path d="M21 3l-9 9"/><path d="M19 14v6H4V5h6"/>',
  history: '<path d="M12 8v5l3 2"/><circle cx="12" cy="12" r="9"/>',
  minus: '<path d="M5 12h14"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'
};
function icon(name, size = 18) {
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/* ==========================================================================
   Stock — rules that connect inventory to menu item availability
   ========================================================================== */
const Stock = {
  /* 'out' (quantity 0), 'low' (at or below reorder level) or 'ok' */
  state(ing) {
    if (Number(ing.quantity) <= 0) return 'out';
    if (Number(ing.quantity) <= Number(ing.reorder_level)) return 'low';
    return 'ok';
  },
  stateBadge(ing) {
    const s = Stock.state(ing);
    return s === 'out' ? '<span class="badge s-out">Out of Stock</span>'
      : s === 'low' ? '<span class="badge s-limited">Low Stock</span>'
        : '<span class="badge s-available">In Stock</span>';
  },
  /* Look at every item that has ingredients in inventory and update its status:
       any ingredient out  -> item "Out of Stock"
       any ingredient low  -> item "Limited Stock"
       all fine again      -> item goes back to "Available" (only if the status was set automatically)
     Returns a list of what changed. */
  syncItemStatuses() {
    const changes = [];
    Store.db.items.forEach(item => {
      const ings = Store.db.inventory.filter(i => i.item_id === item.id);
      const states = ings.map(Stock.state);        // (an item with no linked ingredients has no alerts)
      const derived = states.includes('out') ? 'out' : states.includes('low') ? 'limited' : null;
      if (derived && item.status !== derived) {
        if (item.status === 'out' && derived === 'limited' && !item.auto_status) return; // keep manual "Out of Stock"
        changes.push({ item, from: item.status, to: derived });
        item.status = derived; item.auto_status = true; item.updated_at = Utils.nowIso();
      } else if (!derived && item.auto_status && (item.status === 'out' || item.status === 'limited')) {
        changes.push({ item, from: item.status, to: 'available' });
        item.status = 'available'; item.auto_status = false; item.updated_at = Utils.nowIso();
      }
    });
    return changes;
  },
  /* Write a line in the usage history */
  log(ing, change, type, note, by) {
    Store.db.inventory_log.push({
      id: Store.nextId('LOG', 4), inventory_id: ing.id, change: Utils.qty(change), type, note: note || '',
      date: Utils.nowIso(), by: by || 'System'
    });
    if (Store.db.inventory_log.length > 1500) Store.db.inventory_log.splice(0, Store.db.inventory_log.length - 1500);
  },
  /* A customer ordered `count` of an item: use up its ingredients */
  consume(itemId, count, by) {
    Store.db.inventory.filter(i => i.item_id === itemId && Number(i.usage_per_order) > 0).forEach(ing => {
      const used = Math.min(ing.quantity, Utils.qty(ing.usage_per_order * count));
      if (used <= 0) return;
      ing.quantity = Utils.qty(ing.quantity - used);
      Stock.log(ing, -used, 'usage', 'Used for ' + count + ' order(s)', by);
    });
    return Stock.syncItemStatuses();
  }
};

/* ==========================================================================
   Track — records REAL activity (views and orders) into the analytics table
   ========================================================================== */
const Track = {
  /* Add to today's "real" row for an item (separate from the simulated rows) */
  add(itemId, views, orders, revenue) {
    const date = Utils.today();
    let row = Store.db.analytics.find(r => r.item_id === itemId && r.date === date && !r.simulated);
    if (!row) {
      row = { id: Store.nextId('AN', 4), item_id: itemId, views: 0, orders: 0, revenue: 0, date, simulated: false };
      Store.db.analytics.push(row);
    }
    row.views += views; row.orders += orders; row.revenue = Utils.round2(row.revenue + revenue);
  },
  view(itemId) { Track.add(itemId, 1, 0, 0); Store.save(); },
  /* lines: [{id, qty}] */
  order(lines, by) {
    let total = 0;
    lines.forEach(l => {
      const item = Utils.item(l.id);
      if (!item) return;
      const price = Utils.effectivePrice(item).price;
      Track.add(item.id, 0, l.qty, Utils.round2(price * l.qty));
      total += price * l.qty;
      Stock.consume(item.id, l.qty, by);
    });
    Store.save();
    return Utils.round2(total);
  }
};

/* ==========================================================================
   Lang — a small multi-language system (English, Hindi, Tamil)
   Only navigation and key headings are translated. Menu data stays as typed.
   ========================================================================== */
const I18N = {
  en: {
    'nav.dashboard': 'Dashboard', 'nav.categories': 'Categories', 'nav.items': 'Menu Items', 'nav.menu': 'Digital Menu',
    'nav.versions': 'Menu Versions', 'nav.pricing': 'Pricing & Offers', 'nav.inventory': 'Inventory', 'nav.tags': 'Dietary Tags',
    'nav.analytics': 'Analytics', 'nav.reports': 'Reports', 'nav.settings': 'Settings & Users', 'common.logout': 'Logout',
    'common.search': 'Search...', 'dash.total_items': 'Total Menu Items', 'dash.total_categories': 'Categories', 'dash.available': 'Available',
    'dash.limited': 'Limited Stock', 'dash.out': 'Out of Stock', 'dash.offers': 'Active Offers', 'dash.popular': 'Popular Items',
    'dash.alerts': 'Inventory Alerts', 'dash.recent': 'Recent Menu Updates', 'dash.catstats': 'Category Statistics',
    'menu.our_menu': 'Our Menu', 'menu.today': "Today's Specials", 'menu.chef': "Chef's Specials", 'menu.search': 'Search dishes, ingredients...',
    'menu.all': 'All', 'menu.add': 'Add', 'menu.order': 'Your Order', 'menu.place': 'Place Order', 'menu.hide_out': 'Hide sold-out dishes',
    'menu.sold_out': 'Sold out', 'menu.empty': 'No dishes match your search.', 'menu.view': 'Order', 'menu.like': 'You may also like'
  },
  hi: {
    'nav.dashboard': 'डैशबोर्ड', 'nav.categories': 'श्रेणियाँ', 'nav.items': 'मेनू आइटम', 'nav.menu': 'डिजिटल मेनू',
    'nav.versions': 'मेनू संस्करण', 'nav.pricing': 'मूल्य और ऑफ़र', 'nav.inventory': 'इन्वेंटरी', 'nav.tags': 'आहार टैग',
    'nav.analytics': 'विश्लेषण', 'nav.reports': 'रिपोर्ट', 'nav.settings': 'सेटिंग्स और उपयोगकर्ता', 'common.logout': 'लॉग आउट',
    'common.search': 'खोजें...', 'dash.total_items': 'कुल मेनू आइटम', 'dash.total_categories': 'श्रेणियाँ', 'dash.available': 'उपलब्ध',
    'dash.limited': 'सीमित स्टॉक', 'dash.out': 'स्टॉक में नहीं', 'dash.offers': 'सक्रिय ऑफ़र', 'dash.popular': 'लोकप्रिय आइटम',
    'dash.alerts': 'इन्वेंटरी अलर्ट', 'dash.recent': 'हाल के मेनू अपडेट', 'dash.catstats': 'श्रेणी आँकड़े',
    'menu.our_menu': 'हमारा मेनू', 'menu.today': 'आज के स्पेशल', 'menu.chef': 'शेफ़ के स्पेशल', 'menu.search': 'व्यंजन खोजें...',
    'menu.all': 'सभी', 'menu.add': 'जोड़ें', 'menu.order': 'आपका ऑर्डर', 'menu.place': 'ऑर्डर दें', 'menu.hide_out': 'ख़त्म हुए व्यंजन छुपाएँ',
    'menu.sold_out': 'ख़त्म', 'menu.empty': 'कोई व्यंजन नहीं मिला।', 'menu.view': 'ऑर्डर', 'menu.like': 'आपको ये भी पसंद आ सकते हैं'
  },
  ta: {
    'nav.dashboard': 'டாஷ்போர்டு', 'nav.categories': 'வகைகள்', 'nav.items': 'மெனு உருப்படிகள்', 'nav.menu': 'டிஜிட்டல் மெனு',
    'nav.versions': 'மெனு பதிப்புகள்', 'nav.pricing': 'விலை & சலுகைகள்', 'nav.inventory': 'சரக்கு இருப்பு', 'nav.tags': 'உணவு குறிச்சொற்கள்',
    'nav.analytics': 'பகுப்பாய்வு', 'nav.reports': 'அறிக்கைகள்', 'nav.settings': 'அமைப்புகள் & பயனர்கள்', 'common.logout': 'வெளியேறு',
    'common.search': 'தேடு...', 'dash.total_items': 'மொத்த மெனு உருப்படிகள்', 'dash.total_categories': 'வகைகள்', 'dash.available': 'கிடைக்கும்',
    'dash.limited': 'குறைந்த இருப்பு', 'dash.out': 'இருப்பு இல்லை', 'dash.offers': 'செயலில் உள்ள சலுகைகள்', 'dash.popular': 'பிரபல உருப்படிகள்',
    'dash.alerts': 'இருப்பு எச்சரிக்கைகள்', 'dash.recent': 'சமீபத்திய மெனு மாற்றங்கள்', 'dash.catstats': 'வகை புள்ளிவிவரங்கள்',
    'menu.our_menu': 'எங்கள் மெனு', 'menu.today': 'இன்றைய சிறப்பு உணவுகள்', 'menu.chef': 'சமையல் நிபுணரின் சிறப்புகள்', 'menu.search': 'உணவுகளைத் தேடுங்கள்...',
    'menu.all': 'அனைத்தும்', 'menu.add': 'சேர்', 'menu.order': 'உங்கள் ஆர்டர்', 'menu.place': 'ஆர்டர் செய்', 'menu.hide_out': 'தீர்ந்த உணவுகளை மறை',
    'menu.sold_out': 'தீர்ந்தது', 'menu.empty': 'பொருத்தமான உணவுகள் இல்லை.', 'menu.view': 'ஆர்டர்', 'menu.like': 'இவையும் பிடிக்கலாம்'
  }
};
const Lang = {
  current() { return localStorage.getItem('menupro_lang') || 'en'; },
  set(l) { localStorage.setItem('menupro_lang', I18N[l] ? l : 'en'); },
  t(key) {
    const d = I18N[Lang.current()] || I18N.en;
    return d[key] !== undefined ? d[key] : (I18N.en[key] !== undefined ? I18N.en[key] : key);
  },
  /* Translate every element that has data-i18n="key" */
  apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = Lang.t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = Lang.t(el.dataset.i18nPh); });
    document.documentElement.lang = Lang.current();
  }
};
const t = key => Lang.t(key);

/* ==========================================================================
   Theme — light / dark mode (remembered in localStorage)
   ========================================================================== */
const Theme = {
  init() {
    let th = localStorage.getItem('menupro_theme');
    if (!th) th = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    Theme.set(th);
  },
  set(th) {
    document.documentElement.setAttribute('data-theme', th);
    localStorage.setItem('menupro_theme', th);
    document.querySelectorAll('[data-theme-icon]').forEach(el => { el.innerHTML = icon(th === 'dark' ? 'sun' : 'moon'); });
  },
  current() { return document.documentElement.getAttribute('data-theme') || 'light'; },
  toggle() { Theme.set(Theme.current() === 'dark' ? 'light' : 'dark'); }
};
