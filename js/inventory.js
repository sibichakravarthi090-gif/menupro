/* ==========================================================================
   inventory.js  —  Ingredient inventory
   - Add / edit / delete ingredients, set reorder levels
   - Adjust quantity (restock, record usage, or set an exact count)
   - Low-stock and out-of-stock alerts
   - Linked menu items are marked "Limited Stock" / "Out of Stock" automatically
   ========================================================================== */

const Inventory = {
  filters: { q: '', status: '', link: '' },
  UNITS: ['kg', 'g', 'l', 'ml', 'pcs', 'packs', 'bottles'],

  render() {
    const canWrite = Auth.can('inventory.write');
    const f = Inventory.filters;
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Inventory</h2><p class="muted">Track ingredient stock. When an ingredient runs low, the dishes that use it are flagged automatically.</p></div>
        <div class="head-actions">${canWrite ? `<button class="btn btn-primary" onclick="Inventory.openForm()">${icon('plus')} Add ingredient</button>` : ''}</div>
      </div>
      <div class="stat-grid" id="inv-stats"></div>
      <div class="toolbar wrap">
        <div class="search-box">${icon('search')}<input class="input" type="search" placeholder="Search ingredient or related item..." value="${Utils.esc(f.q)}" oninput="Inventory.filters.q=this.value;Inventory.renderList()"></div>
        <select class="input select-sm" onchange="Inventory.filters.status=this.value;Inventory.renderList()">
          <option value="">All stock levels</option>
          <option value="ok" ${f.status === 'ok' ? 'selected' : ''}>In stock</option>
          <option value="low" ${f.status === 'low' ? 'selected' : ''}>Low stock</option>
          <option value="out" ${f.status === 'out' ? 'selected' : ''}>Out of stock</option>
          <option value="alert" ${f.status === 'alert' ? 'selected' : ''}>Low + out (alerts)</option></select>
        <select class="input select-sm" onchange="Inventory.filters.link=this.value;Inventory.renderList()">
          <option value="">All ingredients</option>
          <option value="linked" ${f.link === 'linked' ? 'selected' : ''}>Linked to a menu item</option>
          <option value="general" ${f.link === 'general' ? 'selected' : ''}>General stock</option></select>
      </div>
      <div class="card" id="inv-table"></div>
      <h3 class="section-title">Recent usage &amp; stock movements</h3>
      <div class="card" id="inv-log"></div>`;
    Inventory.renderList();
  },

  counts() {
    const inv = Store.db.inventory;
    return { total: inv.length, ok: inv.filter(i => Stock.state(i) === 'ok').length, low: inv.filter(i => Stock.state(i) === 'low').length, out: inv.filter(i => Stock.state(i) === 'out').length };
  },

  renderList() {
    const c = Inventory.counts();
    const week = Utils.addDays(Utils.today(), -6);
    const usage7 = Store.db.inventory_log.filter(l => l.type === 'usage' && l.date.slice(0, 10) >= week).length;
    document.getElementById('inv-stats').innerHTML = `
      <div class="stat-card"><div class="stat-ico">${icon('inventory', 22)}</div><div><span class="stat-label">Ingredients</span><b class="stat-num">${c.total}</b></div></div>
      <div class="stat-card"><div class="stat-ico ok">${icon('check', 22)}</div><div><span class="stat-label">In stock</span><b class="stat-num">${c.ok}</b></div></div>
      <div class="stat-card"><div class="stat-ico warn">${icon('alert', 22)}</div><div><span class="stat-label">Low stock</span><b class="stat-num">${c.low}</b></div></div>
      <div class="stat-card"><div class="stat-ico bad">${icon('x', 22)}</div><div><span class="stat-label">Out of stock</span><b class="stat-num">${c.out}</b></div></div>
      <div class="stat-card"><div class="stat-ico">${icon('history', 22)}</div><div><span class="stat-label">Usage events (7 days)</span><b class="stat-num">${usage7}</b></div></div>`;

    const f = Inventory.filters, q = f.q.trim().toLowerCase();
    const list = Store.db.inventory.filter(g => {
      const item = Utils.item(g.item_id), st = Stock.state(g);
      if (f.status === 'alert' ? st === 'ok' : (f.status && st !== f.status)) return false;
      if (f.link === 'linked' && !g.item_id) return false;
      if (f.link === 'general' && g.item_id) return false;
      return !q || g.ingredient_name.toLowerCase().includes(q) || (item && item.name.toLowerCase().includes(q)) || g.id.toLowerCase().includes(q);
    }).sort((a, b) => ['out', 'low', 'ok'].indexOf(Stock.state(a)) - ['out', 'low', 'ok'].indexOf(Stock.state(b)) || a.ingredient_name.localeCompare(b.ingredient_name));

    const canWrite = Auth.can('inventory.write'), canUpdate = Auth.can('inventory.update');
    const el = document.getElementById('inv-table');
    el.innerHTML = list.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>ID</th><th>Ingredient</th><th>Quantity</th><th>Reorder level</th><th>Status</th><th>Related menu item</th><th></th></tr></thead><tbody>
      ${list.map(g => {
        const item = Utils.item(g.item_id);
        const pct = Math.max(0, Math.min(100, Math.round(g.quantity / Math.max(g.reorder_level * 2, 0.001) * 100)));
        return `<tr class="${Stock.state(g) !== 'ok' ? 'row-alert' : ''}"><td><small>${Utils.esc(g.id)}</small></td>
          <td><b>${Utils.esc(g.ingredient_name)}</b></td>
          <td><b>${Utils.qty(g.quantity)}</b> ${Utils.esc(g.unit)}<div class="bar"><i class="${Stock.state(g)}" style="width:${pct}%"></i></div></td>
          <td>${Utils.qty(g.reorder_level)} ${Utils.esc(g.unit)}</td><td>${Stock.stateBadge(g)}</td>
          <td>${item ? Utils.esc(item.name) : '<span class="muted">General stock</span>'}</td>
          <td class="actions">
            ${canUpdate ? `<button class="btn btn-sm btn-outline" onclick="Inventory.openAdjust('${g.id}')">Update stock</button>` : ''}
            <button class="icon-btn" title="History" onclick="Inventory.history('${g.id}')">${icon('history')}</button>
            ${canWrite ? `<button class="icon-btn" title="Edit" onclick="Inventory.openForm('${g.id}')">${icon('edit')}</button>
            <button class="icon-btn danger" title="Delete" onclick="Inventory.remove('${g.id}')">${icon('trash')}</button>` : ''}</td></tr>`;
      }).join('')}</tbody></table></div>` : UI.emptyState('No ingredients match your filters.', 'inventory');

    const logs = [...Store.db.inventory_log].reverse().slice(0, 10);
    document.getElementById('inv-log').innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>When</th><th>Ingredient</th><th>Change</th><th>Type</th><th>Note</th><th>By</th></tr></thead><tbody>
      ${logs.map(l => { const g = Store.db.inventory.find(x => x.id === l.inventory_id);
        return `<tr><td>${Utils.fmtDateTime(l.date)}</td><td>${g ? Utils.esc(g.ingredient_name) : '<span class="muted">(deleted)</span>'}</td>
        <td class="${l.change < 0 ? 'text-danger' : 'text-success'}">${l.change > 0 ? '+' : ''}${Utils.qty(l.change)} ${g ? Utils.esc(g.unit) : ''}</td>
        <td><span class="badge s-new">${Utils.esc(l.type)}</span></td><td>${Utils.esc(l.note)}</td><td>${Utils.esc(l.by)}</td></tr>`; }).join('')}</tbody></table></div>`;
  },

  /* After any stock change: refresh item statuses, record them in the version history, refresh alerts */
  afterChange() {
    const changes = Stock.syncItemStatuses();
    if (changes.length) {
      Versions.commit(changes.map(c => ({ type: 'item', item_id: c.item.id, text: `"${c.item.name}" set to ${Utils.STATUS[c.to].label} automatically (inventory)` })), 'Auto: inventory');
      UI.toast(changes.map(c => `${c.item.name} → ${Utils.STATUS[c.to].label}`).join(', '), 'info');
    } else Store.save();
    App.refreshAlerts();
    Inventory.renderList();
  },

  /* ---------- Add / edit ingredient ---------- */
  openForm(id) {
    const g = id ? Store.db.inventory.find(x => x.id === id) : null;
    const items = [...Store.db.items].sort((a, b) => a.name.localeCompare(b.name));
    UI.modal({
      title: g ? 'Edit ingredient' : 'Add ingredient',
      body: `<form id="inv-form" onsubmit="Inventory.save(event)" novalidate class="form-grid two-col">
        <input type="hidden" name="id" value="${g ? g.id : ''}">
        <div class="span-2">${UI.field('Ingredient name *', 'ingredient_name', `<input id="ingredient_name" name="ingredient_name" class="input" maxlength="50" value="${Utils.esc(g ? g.ingredient_name : '')}">`)}</div>
        ${UI.field('Quantity *', 'quantity', `<input id="quantity" name="quantity" type="number" min="0" step="any" class="input" value="${g ? g.quantity : ''}">`)}
        ${UI.field('Unit *', 'unit', `<select id="unit" name="unit" class="input">${Inventory.UNITS.map(u => `<option ${g && g.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>`)}
        ${UI.field('Reorder level *', 'reorder_level', `<input id="reorder_level" name="reorder_level" type="number" min="0" step="any" class="input" value="${g ? g.reorder_level : ''}">`, 'Alert when quantity is at or below this.')}
        ${UI.field('Used per order', 'usage_per_order', `<input id="usage_per_order" name="usage_per_order" type="number" min="0" step="any" class="input" value="${g ? g.usage_per_order || 0 : 0}">`, 'Taken from stock each time a dish is ordered.')}
        <div class="span-2">${UI.field('Related menu item', 'item_id', `<select id="item_id" name="item_id" class="input"><option value="">None (general stock)</option>${UI.options(items, g ? g.item_id : '')}</select>`, 'If this ingredient runs low, the dish is marked Limited / Out of Stock.')}</div>
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button>
               <button class="btn btn-primary" type="submit" form="inv-form">${g ? 'Save changes' : 'Add ingredient'}</button>`
    });
  },
  save(e) {
    e.preventDefault();
    const f = e.target, el = f.elements, id = el.id.value;
    const v = {
      ingredient_name: el.ingredient_name.value.trim(), quantity: parseFloat(el.quantity.value), unit: el.unit.value,
      reorder_level: parseFloat(el.reorder_level.value), usage_per_order: parseFloat(el.usage_per_order.value || '0'),
      item_id: el.item_id.value || null
    };
    const errors = {};
    if (v.ingredient_name.length < 2) errors.ingredient_name = 'Enter an ingredient name.';
    else if (Store.db.inventory.some(g => g.id !== id && g.ingredient_name.toLowerCase() === v.ingredient_name.toLowerCase() && g.item_id === v.item_id)) errors.ingredient_name = 'This ingredient already exists for that menu item.';
    if (!(v.quantity >= 0)) errors.quantity = 'Enter 0 or more.';
    if (!(v.reorder_level >= 0)) errors.reorder_level = 'Enter 0 or more.';
    if (!(v.usage_per_order >= 0)) errors.usage_per_order = 'Enter 0 or more.';
    if (v.item_id && !Utils.item(v.item_id)) errors.item_id = 'Choose a valid item.';
    if (!UI.setErrors(f, errors)) return;
    if (id) {
      const g = Store.db.inventory.find(x => x.id === id);
      if (Utils.qty(g.quantity) !== Utils.qty(v.quantity)) Stock.log(g, v.quantity - g.quantity, 'adjust', 'Edited in ingredient form', Auth.who());
      Object.assign(g, v);
    } else {
      const g = Object.assign({ id: Store.nextId('ING') }, v);
      Store.db.inventory.push(g);
      Stock.log(g, v.quantity, 'restock', 'Ingredient added', Auth.who());
    }
    UI.closeModal(); UI.toast(id ? 'Ingredient updated.' : 'Ingredient added.');
    Inventory.afterChange();
  },

  /* ---------- Update quantity ---------- */
  openAdjust(id) {
    const g = Store.db.inventory.find(x => x.id === id);
    if (!g) return;
    UI.modal({
      title: 'Update stock', size: 'sm',
      body: `<form id="adj-form" onsubmit="Inventory.saveAdjust(event)" novalidate>
        <input type="hidden" name="id" value="${g.id}">
        <p><b>${Utils.esc(g.ingredient_name)}</b><br><span class="muted">In stock: ${Utils.qty(g.quantity)} ${Utils.esc(g.unit)} · reorder at ${Utils.qty(g.reorder_level)}</span></p>
        ${UI.field('Action', 'mode', `<select id="mode" name="mode" class="input">
          <option value="restock">Restock (add)</option><option value="usage">Record usage (subtract)</option><option value="set">Set exact quantity</option></select>`)}
        ${UI.field(`Amount (${Utils.esc(g.unit)})`, 'amount', `<input id="amount" name="amount" type="number" min="0" step="any" class="input">`)}
        ${UI.field('Note (optional)', 'note', `<input id="note" name="note" class="input" maxlength="80" placeholder="e.g. Delivery from supplier">`)}
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button><button class="btn btn-primary" type="submit" form="adj-form">Update</button>`
    });
  },
  saveAdjust(e) {
    e.preventDefault();
    const f = e.target, el = f.elements;
    const g = Store.db.inventory.find(x => x.id === el.id.value);
    const mode = el.mode.value, amount = parseFloat(el.amount.value);
    const errors = {};
    if (!(amount >= 0) || el.amount.value === '') errors.amount = 'Enter an amount (0 or more).';
    else if (mode === 'usage' && amount > g.quantity) errors.amount = `Only ${Utils.qty(g.quantity)} ${g.unit} in stock.`;
    else if (mode !== 'set' && amount === 0) errors.amount = 'Amount must be greater than 0.';
    if (!UI.setErrors(f, errors)) return;
    const before = g.quantity;
    g.quantity = Utils.qty(mode === 'restock' ? before + amount : mode === 'usage' ? before - amount : amount);
    Stock.log(g, g.quantity - before, mode === 'set' ? 'adjust' : mode, el.note.value.trim() || (mode === 'set' ? 'Stock count' : ''), Auth.who());
    UI.closeModal(); UI.toast(`${g.ingredient_name}: ${Utils.qty(before)} → ${Utils.qty(g.quantity)} ${g.unit}`);
    Inventory.afterChange();
  },

  history(id) {
    const g = Store.db.inventory.find(x => x.id === id);
    if (!g) return;
    const logs = Store.db.inventory_log.filter(l => l.inventory_id === id).reverse();
    UI.modal({
      title: `${Utils.esc(g.ingredient_name)} - stock history`, size: 'lg',
      body: logs.length ? `<div class="table-wrap scroll-y"><table class="table"><thead><tr><th>When</th><th>Change</th><th>Type</th><th>Note</th><th>By</th></tr></thead><tbody>
        ${logs.map(l => `<tr><td>${Utils.fmtDateTime(l.date)}</td><td class="${l.change < 0 ? 'text-danger' : 'text-success'}">${l.change > 0 ? '+' : ''}${Utils.qty(l.change)} ${Utils.esc(g.unit)}</td>
        <td><span class="badge s-new">${Utils.esc(l.type)}</span></td><td>${Utils.esc(l.note)}</td><td>${Utils.esc(l.by)}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">No history yet.</p>'
    });
  },

  remove(id) {
    const g = Store.db.inventory.find(x => x.id === id);
    if (!g) return;
    UI.confirm({
      title: 'Delete ingredient', danger: true, confirmText: 'Delete',
      message: `Delete <b>${Utils.esc(g.ingredient_name)}</b> from inventory?`,
      onConfirm: () => {
        Store.db.inventory = Store.db.inventory.filter(x => x.id !== id);
        Store.db.inventory_log = Store.db.inventory_log.filter(l => l.inventory_id !== id);
        UI.closeModal(); UI.toast('Ingredient deleted.'); Inventory.afterChange();
      }
    });
  }
};
