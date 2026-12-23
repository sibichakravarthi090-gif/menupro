/* ==========================================================================
   reports.js  —  Reports with summary cards, tables, date filters,
   CSV export and PDF export (via the browser print dialog).

   Each report is a function that returns:
     { title, cards:[[label,value]...], columns:[...], rows:[[...]...], note }
   The same data feeds the on-screen table, the CSV file and the PDF.
   ========================================================================== */

const Reports = {
  type: 'items',
  from: '',
  to: '',

  TYPES: {
    items: 'Menu items', categories: 'Categories', inventory: 'Inventory',
    pricing: 'Pricing & offers', popular: 'Popular items', alerts: 'Stock alerts'
  },
  /* Which reports use the date filter */
  USES_DATES: { items: true, categories: true, inventory: true, pricing: true, popular: true, alerts: false },

  render() {
    if (!Reports.from) { Reports.to = Utils.today(); Reports.from = Utils.addDays(Reports.to, -29); }
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Reports</h2><p class="muted">Generate, review and export reports for your menu.</p></div>
        <div class="head-actions">
          <button class="btn btn-outline" onclick="Reports.exportCsv()">${icon('download')} Export CSV</button>
          <button class="btn btn-primary" onclick="Reports.exportPdf()">${icon('printer')} Export PDF</button>
        </div>
      </div>
      <div class="tabs wrap">${Object.entries(Reports.TYPES).map(([k, v]) => `<button class="tab ${Reports.type === k ? 'active' : ''}" onclick="Reports.setType('${k}')">${v}</button>`).join('')}</div>
      <div class="toolbar wrap" id="rep-filters">
        <label class="inline-label">From <input type="date" class="input select-sm" id="rep-from" value="${Reports.from}" onchange="Reports.onDate()"></label>
        <label class="inline-label">To <input type="date" class="input select-sm" id="rep-to" value="${Reports.to}" onchange="Reports.onDate()"></label>
        <div class="quick-dates"><button class="btn btn-ghost btn-sm" onclick="Reports.quick(7)">7 days</button><button class="btn btn-ghost btn-sm" onclick="Reports.quick(30)">30 days</button></div>
        <small class="muted" id="rep-date-note"></small>
      </div>
      <div id="rep-body"></div>`;
    Reports.renderBody();
  },
  setType(t) { Reports.type = t; Reports.render(); },
  quick(n) { Reports.to = Utils.today(); Reports.from = Utils.addDays(Reports.to, -(n - 1)); Reports.render(); },
  onDate() {
    const f = document.getElementById('rep-from').value, t = document.getElementById('rep-to').value;
    if (f && t && f > t) { UI.toast('The "From" date must be before the "To" date.', 'error'); document.getElementById('rep-from').value = Reports.from; document.getElementById('rep-to').value = Reports.to; return; }
    Reports.from = f || Reports.from; Reports.to = t || Reports.to;
    Reports.renderBody();
  },

  renderBody() {
    const r = Reports.build(Reports.type);
    document.getElementById('rep-date-note').textContent = Reports.USES_DATES[Reports.type]
      ? `Date filter applies to: ${r.dateNote}` : 'Stock alerts always show the current stock position.';
    document.getElementById('rep-body').innerHTML = `
      <div class="stat-grid">${r.cards.map(c => `<div class="stat-card"><div><span class="stat-label">${Utils.esc(c[0])}</span><b class="stat-num sm">${Utils.esc(c[1])}</b></div></div>`).join('')}</div>
      <div class="card"><div class="card-head"><h3>${Utils.esc(r.title)}</h3><small class="muted">${r.rows.length} row(s) · ${Utils.fmtDate(Reports.from)} – ${Utils.fmtDate(Reports.to)}</small></div>
      ${r.rows.length ? `<div class="table-wrap scroll-y tall"><table class="table"><thead><tr>${r.columns.map(c => `<th>${Utils.esc(c)}</th>`).join('')}</tr></thead>
        <tbody>${r.rows.map(row => `<tr>${row.map(c => `<td>${Utils.esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
        : UI.emptyState('No data for this report and date range.', 'reports')}</div>`;
  },

  /* ---------- Build each report ---------- */
  build(type) {
    const { from, to } = Reports;
    const db = Store.db, S = Utils.statsByItem(from, to);
    const catName = id => (Utils.category(id) || {}).name || '—';
    const tagNames = i => i.dietary_tags.map(x => (Utils.tag(x) || {}).name).filter(Boolean).join(' | ');
    const sumOrders = Object.values(S).reduce((s, x) => s + x.orders, 0);
    const sumRev = Utils.round2(Object.values(S).reduce((s, x) => s + x.revenue, 0));

    if (type === 'items') {
      const rows = [...db.items].sort((a, b) => a.name.localeCompare(b.name)).map(i => [
        i.id, i.name, catName(i.category_id), Utils.money(i.price), Utils.money(Utils.effectivePrice(i).price),
        Utils.STATUS[i.status].label, tagNames(i), i.allergens.join(' | ') || '—', S[i.id].views, S[i.id].orders, Utils.money(S[i.id].revenue)]);
      const by = s => db.items.filter(i => i.status === s).length;
      return { title: 'Menu item report', dateNote: 'views, orders and revenue columns',
        cards: [['Total items', db.items.length], ['Available', by('available')], ['Limited stock', by('limited')], ['Out of stock', by('out')], ['New items', by('new')], ['Orders in range', sumOrders]],
        columns: ['ID', 'Item', 'Category', 'Base price', 'Current price', 'Status', 'Dietary tags', 'Allergens', 'Views', 'Orders', 'Revenue'], rows };
    }
    if (type === 'categories') {
      const rows = Utils.sortedCategories().map(c => {
        const mine = db.items.filter(i => i.category_id === c.id);
        const o = mine.reduce((s, i) => s + S[i.id].orders, 0), rev = mine.reduce((s, i) => s + S[i.id].revenue, 0);
        const avg = mine.length ? mine.reduce((s, i) => s + i.price, 0) / mine.length : 0;
        return [c.display_order, c.id, c.name, mine.length, mine.filter(i => i.status === 'available' || i.status === 'new').length, Utils.money(avg), o, Utils.money(rev)];
      });
      return { title: 'Category report', dateNote: 'orders and revenue columns',
        cards: [['Categories', db.categories.length], ['Items', db.items.length], ['Orders in range', sumOrders], ['Revenue in range', Utils.money(sumRev)]],
        columns: ['Order', 'ID', 'Category', 'Items', 'Available items', 'Average price', 'Orders', 'Revenue'], rows };
    }
    if (type === 'inventory') {
      const log = db.inventory_log.filter(l => l.type === 'usage' && l.date.slice(0, 10) >= from && l.date.slice(0, 10) <= to);
      const usedBy = {}; log.forEach(l => { usedBy[l.inventory_id] = (usedBy[l.inventory_id] || 0) + Math.abs(l.change); });
      const rows = db.inventory.map(g => [g.id, g.ingredient_name, Utils.qty(g.quantity), g.unit, Utils.qty(g.reorder_level),
        { ok: 'In stock', low: 'Low stock', out: 'Out of stock' }[Stock.state(g)], (Utils.item(g.item_id) || {}).name || 'General stock', Utils.qty(usedBy[g.id] || 0)]);
      const c = Inventory.counts();
      return { title: 'Inventory report', dateNote: 'usage in range column',
        cards: [['Ingredients', c.total], ['In stock', c.ok], ['Low stock', c.low], ['Out of stock', c.out], ['Usage events in range', log.length]],
        columns: ['ID', 'Ingredient', 'Quantity', 'Unit', 'Reorder level', 'Status', 'Related item', 'Used in range'], rows };
    }
    if (type === 'pricing') {
      const rows = db.pricing.filter(o => o.start_date <= to && o.end_date >= from).map(o => {
        const item = Utils.item(o.item_id);
        return [o.id, o.title, item ? item.name : '—', Utils.money(o.price), Utils.money(o.special_price), Math.round((1 - o.special_price / o.price) * 100) + '%',
          o.start_date, o.end_date, Utils.offerState(o)];
      });
      const live = db.pricing.filter(o => Utils.offerState(o) === 'active');
      const prices = db.items.map(i => i.price);
      return { title: 'Pricing report', dateNote: 'offers overlapping the range',
        cards: [['Offers in range', rows.length], ['Live offers now', live.length], ['Lowest item price', Utils.money(Math.min(...prices, 0))], ['Highest item price', Utils.money(Math.max(...prices, 0))],
          ['Average item price', Utils.money(prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0)]],
        columns: ['Offer ID', 'Title', 'Item', 'Original', 'Offer price', 'Discount', 'Start', 'End', 'State'], rows };
    }
    if (type === 'popular') {
      const ranked = db.items.map(i => ({ i, ...S[i.id] })).sort((a, b) => b.orders - a.orders || b.views - a.views);
      const rows = ranked.map((x, n) => [n + 1, x.i.name, catName(x.i.category_id), x.views, x.orders, x.views ? (Math.round(x.orders / x.views * 1000) / 10) + '%' : '0%', Utils.money(x.revenue)]);
      return { title: 'Popular items report', dateNote: 'all columns',
        cards: [['Top item', ranked[0] ? ranked[0].i.name : '—'], ['Top item orders', ranked[0] ? ranked[0].orders : 0], ['Total orders', sumOrders], ['Total revenue', Utils.money(sumRev)]],
        columns: ['Rank', 'Item', 'Category', 'Views', 'Orders', 'Conversion', 'Revenue'], rows };
    }
    /* alerts */
    const bad = db.inventory.filter(g => Stock.state(g) !== 'ok').sort((a, b) => Stock.state(a) === 'out' ? -1 : 1);
    const rows = bad.map(g => [g.id, g.ingredient_name, Utils.qty(g.quantity) + ' ' + g.unit, Utils.qty(g.reorder_level) + ' ' + g.unit,
      Stock.state(g) === 'out' ? 'OUT OF STOCK' : 'Low stock', (Utils.item(g.item_id) || {}).name || 'General stock',
      Utils.qty(Math.max(0, g.reorder_level * 2 - g.quantity)) + ' ' + g.unit]);
    const flagged = db.items.filter(i => i.status === 'limited' || i.status === 'out');
    return { title: 'Stock alert report', dateNote: '',
      cards: [['Ingredient alerts', rows.length], ['Out of stock', bad.filter(g => Stock.state(g) === 'out').length], ['Low stock', bad.filter(g => Stock.state(g) === 'low').length], ['Dishes affected', flagged.length]],
      columns: ['ID', 'Ingredient', 'Quantity', 'Reorder level', 'Alert', 'Related item', 'Suggested reorder'], rows };
  },

  /* ---------- Exports ---------- */
  fileName(ext) { return `menupro-${Reports.type}-report-${Utils.today()}.${ext}`; },
  exportCsv() {
    const r = Reports.build(Reports.type);
    UI.download(Reports.fileName('csv'), UI.csv([r.columns, ...r.rows]), 'text/csv');
    UI.toast('CSV downloaded.');
  },
  exportPdf() {
    const r = Reports.build(Reports.type), s = Store.db.settings;
    const html = `<h1>${Utils.esc(s.restaurant_name)} — ${Utils.esc(r.title)}</h1>
      <div class="meta">Generated ${Utils.fmtDateTime(Utils.nowIso())}${Reports.USES_DATES[Reports.type] ? ` · Period ${Utils.fmtDate(Reports.from)} to ${Utils.fmtDate(Reports.to)}` : ''}</div>
      <div class="cards">${r.cards.map(c => `<div class="card"><b>${Utils.esc(c[1])}</b>${Utils.esc(c[0])}</div>`).join('')}</div>
      <table><thead><tr>${r.columns.map(c => `<th>${Utils.esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${r.rows.map(row => `<tr>${row.map(c => `<td>${Utils.esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      ${r.rows.length ? '' : '<p>No data for this report.</p>'}<p class="meta">Analytics figures include simulated sample data.</p>`;
    UI.printHtml(r.title, html);
    UI.toast('In the print window, choose "Save as PDF".', 'info');
  }
};
