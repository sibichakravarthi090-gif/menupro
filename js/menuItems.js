/* ==========================================================================
   menuItems.js  —  Menu item management
   Add / edit / delete / view, search, and filter by category, tag, status.
   ========================================================================== */

const MenuItems = {
  filters: { q: '', category: '', tag: '', status: '' },
  view_mode: 'grid',
  SAMPLE_IMAGES: [
    ['Pizza', '1513104890138-7c749659a591'], ['Burger', '1568901346375-23c9450c58cd'], ['Salad', '1546069901-ba9599a7e63c'],
    ['Pasta', '1473093295043-cdd812d0e601'], ['Curry', '1565557623262-b51c2513a641'], ['Dessert', '1578985545062-69928b1d9587'],
    ['Cheesecake', '1565958011703-44f9829ba187'], ['Coffee', '1461023058943-07fcbe16d735'], ['Seafood', '1467003909585-2f8a72700288'],
    ['Soup', '1547592166-23ac45744acd'], ['Platter', '1555939594-58d7cb561ad1'], ['Steak', '1544025162-d76694265947']
  ],

  render() {
    // Another page (dashboard card, tag page) may ask for a preset filter
    if (App.preset) { MenuItems.filters = Object.assign({ q: '', category: '', tag: '', status: '' }, App.preset); App.preset = null; }
    const f = MenuItems.filters;
    const canAdd = Auth.can('item.write');
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Menu Items</h2><p class="muted">Create and manage every dish on your menu.</p></div>
        <div class="head-actions">
          <button class="btn btn-outline" onclick="MenuItems.exportMenuPdf()">${icon('printer')} Export menu PDF</button>
          ${canAdd ? `<button class="btn btn-primary" onclick="MenuItems.openForm()">${icon('plus')} Add item</button>` : ''}
        </div>
      </div>
      <div class="toolbar wrap">
        <div class="search-box">${icon('search')}<input id="item-search" class="input" type="search" placeholder="Search name, description, ingredients..." value="${Utils.esc(f.q)}" oninput="MenuItems.onFilter('q', this.value)"></div>
        <select class="input select-sm" id="f-category" onchange="MenuItems.onFilter('category', this.value)">
          <option value="">All categories</option>${UI.options(Utils.sortedCategories(), f.category)}</select>
        <select class="input select-sm" id="f-tag" onchange="MenuItems.onFilter('tag', this.value)">
          <option value="">All dietary tags</option>${UI.options(Store.db.tags, f.tag)}</select>
        <select class="input select-sm" id="f-status" onchange="MenuItems.onFilter('status', this.value)">
          <option value="">All availability</option>
          ${Object.entries(Utils.STATUS).map(([k, v]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
        <button class="btn btn-ghost btn-sm" onclick="MenuItems.clearFilters()">Clear filters</button>
        <div class="view-toggle">
          <button class="icon-btn ${MenuItems.view_mode === 'grid' ? 'active' : ''}" title="Card view" onclick="MenuItems.setView('grid')">${icon('categories')}</button>
          <button class="icon-btn ${MenuItems.view_mode === 'table' ? 'active' : ''}" title="Table view" onclick="MenuItems.setView('table')">${icon('hamburger')}</button>
        </div>
      </div>
      <p class="muted" id="item-count"></p>
      <div id="item-list"></div>`;
    MenuItems.renderList();
  },
  onFilter(key, value) { MenuItems.filters[key] = value; MenuItems.renderList(); },
  clearFilters() { MenuItems.filters = { q: '', category: '', tag: '', status: '' }; MenuItems.render(); },
  setView(m) { MenuItems.view_mode = m; MenuItems.render(); },

  /* Apply the filters and return matching items (also used by tests) */
  filtered() {
    const f = MenuItems.filters, q = f.q.trim().toLowerCase();
    return Store.db.items.filter(i => {
      if (f.category && i.category_id !== f.category) return false;
      if (f.tag && !i.dietary_tags.includes(f.tag)) return false;
      if (f.status && i.status !== f.status) return false;
      if (q) {
        const hay = [i.name, i.description, i.ingredients.join(' '), i.allergens.join(' '), i.id].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const ca = Utils.category(a.category_id), cb = Utils.category(b.category_id);
      return ((ca ? ca.display_order : 99) - (cb ? cb.display_order : 99)) || a.name.localeCompare(b.name);
    });
  },

  renderList() {
    if (!document.getElementById('item-list')) return;     // page not on screen
    const list = MenuItems.filtered();
    document.getElementById('item-count').textContent = `Showing ${list.length} of ${Store.db.items.length} items`;
    const el = document.getElementById('item-list');
    if (!list.length) { el.innerHTML = UI.emptyState('No menu items match your filters.', 'items'); return; }
    el.innerHTML = MenuItems.view_mode === 'grid' ? MenuItems.gridHtml(list) : MenuItems.tableHtml(list);
  },

  actionButtons(i) {
    let h = `<button class="icon-btn" title="View details" onclick="MenuItems.view('${i.id}')">${icon('eye')}</button>`;
    if (Auth.can('item.write')) h += `<button class="icon-btn" title="Edit" onclick="MenuItems.openForm('${i.id}')">${icon('edit')}</button>`;
    if (Auth.can('item.delete')) h += `<button class="icon-btn danger" title="Delete" onclick="MenuItems.remove('${i.id}')">${icon('trash')}</button>`;
    return h;
  },
  quickStatus(i) {
    if (!Auth.can('item.status')) return '';
    return `<select class="select-sm status-select" title="Change availability" onchange="MenuItems.setStatus('${i.id}', this.value)">
      ${Object.entries(Utils.STATUS).map(([k, v]) => `<option value="${k}" ${i.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>`;
  },
  gridHtml(list) {
    return `<div class="card-grid food-grid">${list.map(i => {
      const cat = Utils.category(i.category_id);
      return `<article class="card food-card ${i.status === 'out' ? 'is-out' : ''}">
        <div class="food-img">${Utils.imgTag(i)}<span class="food-status">${Utils.statusBadge(i.status)}</span>
          ${i.daily_special ? '<span class="ribbon">Daily special</span>' : ''}</div>
        <div class="food-body">
          <small class="muted">${cat ? Utils.esc(cat.icon + ' ' + cat.name) : 'No category'}</small>
          <h3>${Utils.esc(i.name)}</h3>
          <p class="muted clamp-2">${Utils.esc(i.description)}</p>
          <div class="chips">${Utils.tagChips(i, true)}</div>
          <div class="food-foot">${Utils.priceHtml(i)}<div class="card-actions inline">${MenuItems.actionButtons(i)}</div></div>
          ${MenuItems.quickStatus(i) ? `<div class="food-quick">${MenuItems.quickStatus(i)}</div>` : ''}
        </div></article>`;
    }).join('')}</div>`;
  },
  tableHtml(list) {
    return `<div class="card"><div class="table-wrap"><table class="table">
      <thead><tr><th></th><th>Item</th><th>Category</th><th>Price</th><th>Status</th><th>Tags</th><th></th></tr></thead><tbody>
      ${list.map(i => {
        const cat = Utils.category(i.category_id);
        return `<tr><td class="thumb-cell">${Utils.imgTag(i, 'thumb')}</td>
          <td><b>${Utils.esc(i.name)}</b><br><small class="muted">${Utils.esc(i.id)}</small></td>
          <td>${cat ? Utils.esc(cat.name) : '—'}</td><td>${Utils.priceHtml(i)}</td>
          <td>${MenuItems.quickStatus(i) || Utils.statusBadge(i.status)}</td>
          <td><div class="chips">${Utils.tagChips(i, true)}</div></td>
          <td class="actions">${MenuItems.actionButtons(i)}</td></tr>`;
      }).join('')}</tbody></table></div></div>`;
  },

  /* ---------- Quick availability change (allowed for staff too) ---------- */
  setStatus(id, status) {
    const i = Utils.item(id);
    if (!i || !Auth.can('item.status') || !Utils.STATUS[status] || i.status === status) return;
    const from = i.status;
    i.status = status; i.auto_status = false; i.updated_at = Utils.nowIso();
    Versions.commit([{ type: 'item', text: `"${i.name}" availability changed: ${Utils.STATUS[from].label} → ${Utils.STATUS[status].label}` }]);
    MenuItems.renderList(); UI.toast(`${i.name} is now ${Utils.STATUS[status].label}.`);
  },

  /* ---------- Details ---------- */
  view(id) {
    const i = Utils.item(id);
    if (!i) return;
    const cat = Utils.category(i.category_id);
    const stats = Utils.sumStats({ itemId: id, from: Utils.addDays(Utils.today(), -29), to: Utils.today() });
    const ings = Store.db.inventory.filter(x => x.item_id === id);
    const offers = Store.db.pricing.filter(p => p.item_id === id);
    const recs = Utils.recommend(id, 3);
    UI.modal({
      title: Utils.esc(i.name), size: 'lg',
      body: `<div class="detail-grid">
        <div class="detail-img">${Utils.imgTag(i)}</div>
        <div>
          <p class="muted">${cat ? Utils.esc(cat.icon + ' ' + cat.name) : 'No category'} · <small>${Utils.esc(i.id)}</small></p>
          <div class="detail-price">${Utils.priceHtml(i)} ${Utils.statusBadge(i.status)} ${i.daily_special ? '<span class="badge s-new">Daily special</span>' : ''}</div>
          <p>${Utils.esc(i.description)}</p>
          <div class="chips">${Utils.tagChips(i)}</div>
          <h4>Ingredients</h4><p>${i.ingredients.length ? i.ingredients.map(Utils.esc).join(', ') : '<span class="muted">Not listed</span>'}</p>
          <h4>Allergens</h4><p>${i.allergens.length ? i.allergens.map(a => `<span class="badge s-out">${Utils.esc(a)}</span>`).join(' ') : '<span class="muted">None listed</span>'}</p>
        </div></div>
        <div class="mini-stats">
          <span>Views (30d, sample) <b>${Utils.num(stats.views)}</b></span><span>Orders <b>${Utils.num(stats.orders)}</b></span><span>Revenue <b>${Utils.money(stats.revenue)}</b></span>
          <span>Updated <b>${Utils.fmtDate(i.updated_at)}</b></span>
        </div>
        ${ings.length ? `<h4>Stock levels</h4><div class="table-wrap"><table class="table"><thead><tr><th>Ingredient</th><th>Quantity</th><th>Status</th></tr></thead><tbody>
          ${ings.map(g => `<tr><td>${Utils.esc(g.ingredient_name)}</td><td>${Utils.qty(g.quantity)} ${Utils.esc(g.unit)}</td><td>${Stock.stateBadge(g)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${offers.length ? `<h4>Offers</h4><ul class="tl-changes">${offers.map(o => `<li>${Utils.esc(o.title)}: ${Utils.money(o.special_price)} (${Utils.offerState(o)})</li>`).join('')}</ul>` : ''}
        ${recs.length ? `<h4>Recommended pairings</h4><div class="rec-row">${recs.map(r => `<button class="rec-card" onclick="MenuItems.view('${r.id}')">${Utils.imgTag(r)}<span>${Utils.esc(r.name)}</span><small>${Utils.priceHtml(r)}</small></button>`).join('')}</div>` : ''}`
    });
  },

  /* ---------- Add / Edit form ---------- */
  openForm(id) {
    const i = id ? Utils.item(id) : null;
    const cats = Utils.sortedCategories();
    if (!cats.length) { UI.toast('Add a category first.', 'error'); return; }
    const sel = i ? i.dietary_tags : [];
    UI.modal({
      title: i ? 'Edit menu item' : 'Add menu item', size: 'lg',
      body: `<form id="item-form" onsubmit="MenuItems.save(event)" novalidate class="form-grid two-col">
        <input type="hidden" name="id" value="${i ? i.id : ''}">
        ${UI.field('Item name *', 'name', `<input id="name" name="name" class="input" maxlength="60" value="${Utils.esc(i ? i.name : '')}">`)}
        ${UI.field('Category *', 'category_id', `<select id="category_id" name="category_id" class="input">${UI.options(cats, i ? i.category_id : cats[0].id)}</select>`)}
        ${UI.field(`Price (${CURRENCY}) *`, 'price', `<input id="price" name="price" type="number" min="0.01" step="0.01" class="input" value="${i ? i.price : ''}">`)}
        ${UI.field('Availability status', 'status', `<select id="status" name="status" class="input">${Object.entries(Utils.STATUS).map(([k, v]) => `<option value="${k}" ${(i ? i.status : 'available') === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>`)}
        <div class="span-2">${UI.field('Description *', 'description', `<textarea id="description" name="description" class="input" rows="3" maxlength="300">${Utils.esc(i ? i.description : '')}</textarea>`)}</div>
        <div class="span-2">${UI.field('Food image URL', 'image', `<input id="image" name="image" class="input" value="${Utils.esc(i ? i.image : '')}" placeholder="https://... or assets/images/my-dish.jpg" oninput="MenuItems.previewImage()">
          <div class="img-pick"><select id="sample-img" class="input select-sm" onchange="MenuItems.pickSample(this.value)"><option value="">Pick a sample photo...</option>
          ${MenuItems.SAMPLE_IMAGES.map(s => `<option value="${IMG(s[1])}">${s[0]}</option>`).join('')}</select>
          <img id="img-preview" class="img-preview" alt="Preview" onerror="Utils.imgFallback(this)" data-emoji="🍽️" data-name="Image preview" src="${Utils.esc(i && i.image ? i.image : Utils.placeholderSvg('🍽️', 'Image preview'))}"></div>`, 'Leave empty to use an automatic placeholder. If a photo cannot be loaded, a placeholder is shown instead.')}</div>
        <div class="span-2"><div class="field"><label>Dietary tags</label>
          <div class="tag-picker">${Store.db.tags.map(tg => `<label class="tag-opt" style="--chip:${Utils.esc(tg.color)}"><input type="checkbox" name="tags" value="${tg.id}" ${sel.includes(tg.id) ? 'checked' : ''}><span>${Utils.esc(tg.icon)} ${Utils.esc(tg.name)}</span></label>`).join('') || '<span class="muted">No tags exist yet - add some on the Dietary Tags page.</span>'}</div></div></div>
        ${UI.field('Ingredients', 'ingredients', `<textarea id="ingredients" name="ingredients" class="input" rows="2" placeholder="Separate with commas: Paneer, Onion, Cream">${Utils.esc(i ? i.ingredients.join(', ') : '')}</textarea>`)}
        ${UI.field('Allergens', 'allergens', `<textarea id="allergens" name="allergens" class="input" rows="2" placeholder="Separate with commas: Dairy, Gluten, Nuts">${Utils.esc(i ? i.allergens.join(', ') : '')}</textarea>`)}
        <div class="span-2"><label class="check"><input type="checkbox" name="daily_special" ${i && i.daily_special ? 'checked' : ''}> Show in "Today's Specials" on the digital menu</label></div>
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button>
               <button class="btn btn-primary" type="submit" form="item-form">${i ? 'Save changes' : 'Add item'}</button>`
    });
  },
  previewImage() {
    const v = document.getElementById('image').value.trim();
    const img = document.getElementById('img-preview');
    img.removeAttribute('data-failed');
    img.src = v || Utils.placeholderSvg('🍽️', 'Image preview');
  },
  pickSample(url) { if (!url) return; document.getElementById('image').value = url; MenuItems.previewImage(); },

  save(e) {
    e.preventDefault();
    const f = e.target, el = f.elements;
    const id = el.id.value;
    const v = {
      name: el.name.value.trim(), category_id: el.category_id.value, price: parseFloat(el.price.value),
      status: el.status.value, description: el.description.value.trim(), image: el.image.value.trim(),
      dietary_tags: [...f.querySelectorAll('input[name="tags"]:checked')].map(x => x.value),
      ingredients: Utils.splitList(el.ingredients.value), allergens: Utils.splitList(el.allergens.value),
      daily_special: el.daily_special.checked
    };
    const errors = {};
    if (v.name.length < 2) errors.name = 'Name must be at least 2 characters.';
    else if (Store.db.items.some(x => x.id !== id && x.name.toLowerCase() === v.name.toLowerCase())) errors.name = 'An item with this name already exists.';
    if (!Utils.category(v.category_id)) errors.category_id = 'Choose a valid category.';
    if (!(v.price > 0) || v.price > 100000) errors.price = 'Enter a price greater than 0.';
    else if ((String(el.price.value).split('.')[1] || '').length > 2) errors.price = 'Use at most 2 decimal places.';
    if (v.description.length < 10) errors.description = 'Description must be at least 10 characters.';
    if (v.image && !/^(https?:\/\/|assets\/|\.\/|data:image\/)/i.test(v.image)) errors.image = 'Use a web address (https://...) or a path like assets/images/dish.jpg';
    if (!Utils.STATUS[v.status]) errors.status = 'Choose a status.';
    if (!UI.setErrors(f, errors)) return;
    v.price = Utils.round2(v.price);

    const changes = [];
    if (!id) {
      const item = Object.assign({ id: Store.nextId('ITM'), auto_status: false, created_at: Utils.nowIso(), updated_at: Utils.nowIso() }, v);
      Store.db.items.push(item);
      changes.push({ type: 'item', item_id: item.id, text: `Added menu item "${item.name}" at ${Utils.money(item.price)}` });
    } else {
      const item = Utils.item(id);
      const tagNames = ids => ids.map(x => (Utils.tag(x) || {}).name).filter(Boolean).sort().join(', ') || 'none';
      if (item.name !== v.name) changes.push({ type: 'item', item_id: id, text: `Renamed "${item.name}" to "${v.name}"` });
      if (item.price !== v.price) changes.push({ type: 'price', item_id: id, item_name: v.name, from: item.price, to: v.price, text: `Price of "${v.name}" changed from ${Utils.money(item.price)} to ${Utils.money(v.price)}` });
      if (item.status !== v.status) changes.push({ type: 'item', item_id: id, text: `"${v.name}" status: ${Utils.STATUS[item.status].label} → ${Utils.STATUS[v.status].label}` });
      if (item.category_id !== v.category_id) changes.push({ type: 'item', item_id: id, text: `"${v.name}" moved to category "${Utils.category(v.category_id).name}"` });
      if (item.description !== v.description) changes.push({ type: 'item', item_id: id, text: `Updated description of "${v.name}"` });
      if (tagNames(item.dietary_tags) !== tagNames(v.dietary_tags)) changes.push({ type: 'item', item_id: id, text: `Dietary tags of "${v.name}" changed to: ${tagNames(v.dietary_tags)}` });
      if (item.ingredients.join('|') !== v.ingredients.join('|')) changes.push({ type: 'item', item_id: id, text: `Updated ingredients of "${v.name}"` });
      if (item.allergens.join('|') !== v.allergens.join('|')) changes.push({ type: 'item', item_id: id, text: `Updated allergens of "${v.name}"` });
      if ((item.image || '') !== v.image) changes.push({ type: 'item', item_id: id, text: `Changed image of "${v.name}"` });
      if (!!item.daily_special !== v.daily_special) changes.push({ type: 'item', item_id: id, text: `"${v.name}" ${v.daily_special ? 'added to' : 'removed from'} daily specials` });
      if (!changes.length) { UI.closeModal(); UI.toast('No changes to save.', 'info'); return; }
      if (item.status !== v.status) item.auto_status = false;     // a person chose this status
      Object.assign(item, v, { updated_at: Utils.nowIso() });
      Pricing.recalcOffersForItem(item.id);   // keep % and amount-off offers correct after a price change
    }
    Versions.commit(changes);
    UI.closeModal(); MenuItems.renderList(); UI.toast(id ? 'Menu item updated.' : 'Menu item added.');
  },

  /* ---------- Delete ---------- */
  remove(id) {
    const i = Utils.item(id);
    if (!i || !Auth.can('item.delete')) return;
    UI.confirm({
      title: 'Delete menu item', danger: true, confirmText: 'Delete item',
      message: `Delete <b>${Utils.esc(i.name)}</b>? Its offers and analytics are removed, and linked ingredients become "general stock".`,
      onConfirm: () => {
        const db = Store.db;
        db.items = db.items.filter(x => x.id !== id);
        db.pricing = db.pricing.filter(p => p.item_id !== id);
        db.analytics = db.analytics.filter(r => r.item_id !== id);
        db.inventory.forEach(g => { if (g.item_id === id) g.item_id = null; });
        Versions.commit([{ type: 'item', item_id: id, text: `Deleted menu item "${i.name}"` }]);
        UI.closeModal(); MenuItems.renderList(); UI.toast('Menu item deleted.');
      }
    });
  },

  /* ---------- Export the whole menu as a PDF (browser print dialog) ---------- */
  exportMenuPdf() {
    const s = Store.db.settings;
    let html = `<h1>${Utils.esc(s.restaurant_name)}</h1><div class="meta">${Utils.esc(s.tagline)} · Menu printed on ${Utils.fmtDate(Utils.today())}</div>`;
    Utils.sortedCategories().forEach(c => {
      const items = Store.db.items.filter(i => i.category_id === c.id && i.status !== 'out');
      if (!items.length) return;
      html += `<h2>${Utils.esc(c.icon)} ${Utils.esc(c.name)}</h2>` + items.map(i => {
        const p = Utils.effectivePrice(i);
        return `<div class="item"><div><b>${Utils.esc(i.name)}</b>${i.status === 'limited' ? ' (limited)' : ''}<small>${Utils.esc(i.description)}</small>
          <small>${i.dietary_tags.map(t => (Utils.tag(t) || {}).name).filter(Boolean).join(' · ')}${i.allergens.length ? ' — Allergens: ' + Utils.esc(i.allergens.join(', ')) : ''}</small></div>
          <div class="right"><b>${Utils.money(p.price)}</b>${p.discounted ? `<br><s>${Utils.money(p.original)}</s>` : ''}</div></div>`;
      }).join('');
    });
    UI.printHtml(s.restaurant_name + ' - Menu', html);
    UI.toast('In the print window, choose "Save as PDF".', 'info');
  }
};
