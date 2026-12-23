/* ==========================================================================
   categories.js  —  Category management (add, edit, delete, search, view, order)
   ========================================================================== */

const Categories = {
  query: '',
  EMOJIS: ['🍤', '🥗', '🍛', '🍕', '🍔', '🍰', '🥤', '⭐', '🍝', '🍜', '🍣', '🥘', '🌮', '🥪', '🍟', '🍗', '🥩', '🍦', '☕', '🍹', '🥞', '🍳', '🥟', '🍱'],

  render() {
    const canWrite = Auth.can('category.write');
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Categories</h2><p class="muted">Organise your menu into sections. The display order controls how they appear on the digital menu.</p></div>
        <div class="head-actions">${canWrite ? `<button class="btn btn-primary" onclick="Categories.openForm()">${icon('plus')} Add category</button>` : ''}</div>
      </div>
      <div class="toolbar">
        <div class="search-box">${icon('search')}<input id="cat-search" class="input" type="search" placeholder="Search categories..." value="${Utils.esc(Categories.query)}" oninput="Categories.onSearch(this.value)"></div>
        <span class="muted" id="cat-count"></span>
      </div>
      <div id="cat-list"></div>`;
    Categories.renderList();
  },
  onSearch(v) { Categories.query = v; Categories.renderList(); },

  renderList() {
    const q = Categories.query.trim().toLowerCase();
    const all = Utils.sortedCategories();
    const list = all.filter(c => !q || c.name.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q));
    document.getElementById('cat-count').textContent = `Showing ${list.length} of ${all.length}`;
    const el = document.getElementById('cat-list');
    if (!list.length) { el.innerHTML = UI.emptyState('No categories match your search.'); return; }
    const canWrite = Auth.can('category.write'), canDelete = Auth.can('category.delete');
    el.innerHTML = `<div class="card-grid cat-grid">${list.map(c => {
      const count = Store.db.items.filter(i => i.category_id === c.id).length;
      const pos = all.findIndex(x => x.id === c.id);
      return `<div class="card cat-card">
        <div class="cat-top"><span class="cat-icon">${Utils.esc(c.icon)}</span><span class="order-pill" title="Display order">#${c.display_order}</span></div>
        <h3>${Utils.esc(c.name)}</h3>
        <p class="muted clamp-2">${Utils.esc(c.description || 'No description')}</p>
        <div class="cat-meta"><span class="badge s-new">${count} item${count === 1 ? '' : 's'}</span><small class="muted">${Utils.esc(c.id)}</small></div>
        <div class="card-actions">
          <button class="icon-btn" title="View details" onclick="Categories.view('${c.id}')">${icon('eye')}</button>
          ${canWrite ? `<button class="icon-btn" title="Move up" ${pos === 0 ? 'disabled' : ''} onclick="Categories.move('${c.id}',-1)">${icon('up')}</button>
          <button class="icon-btn" title="Move down" ${pos === all.length - 1 ? 'disabled' : ''} onclick="Categories.move('${c.id}',1)">${icon('down')}</button>
          <button class="icon-btn" title="Edit" onclick="Categories.openForm('${c.id}')">${icon('edit')}</button>` : ''}
          ${canDelete ? `<button class="icon-btn danger" title="Delete" onclick="Categories.remove('${c.id}')">${icon('trash')}</button>` : ''}
        </div></div>`;
    }).join('')}</div>`;
  },

  /* ---------- View details ---------- */
  view(id) {
    const c = Utils.category(id);
    if (!c) return;
    const items = Store.db.items.filter(i => i.category_id === id);
    const stats = Utils.statsByItem(Utils.addDays(Utils.today(), -29), Utils.today());
    const orders = items.reduce((s, i) => s + stats[i.id].orders, 0);
    const revenue = items.reduce((s, i) => s + stats[i.id].revenue, 0);
    UI.modal({
      title: `${Utils.esc(c.icon)} ${Utils.esc(c.name)}`, size: 'lg',
      body: `<p>${Utils.esc(c.description || 'No description.')}</p>
        <div class="mini-stats">
          <span>ID <b>${Utils.esc(c.id)}</b></span><span>Display order <b>#${c.display_order}</b></span>
          <span>Items <b>${items.length}</b></span><span>Orders (30d, sample) <b>${Utils.num(orders)}</b></span><span>Revenue (30d, sample) <b>${Utils.money(revenue)}</b></span>
        </div>
        <h4>Items in this category</h4>
        ${items.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Item</th><th>Price</th><th>Status</th></tr></thead><tbody>
          ${items.map(i => `<tr><td>${Utils.esc(i.name)}</td><td>${Utils.priceHtml(i)}</td><td>${Utils.statusBadge(i.status)}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">No items in this category yet.</p>'}`
    });
  },

  /* ---------- Add / edit form ---------- */
  openForm(id) {
    const c = id ? Utils.category(id) : null;
    const nextOrder = Store.db.categories.length + 1;
    const icon0 = c ? c.icon : '🍽️';
    UI.modal({
      title: c ? 'Edit category' : 'Add category',
      body: `<form id="cat-form" onsubmit="Categories.save(event)" novalidate class="form-grid">
        <input type="hidden" name="id" value="${c ? c.id : ''}">
        ${UI.field('Category name *', 'name', `<input id="name" name="name" class="input" maxlength="40" value="${Utils.esc(c ? c.name : '')}" placeholder="e.g. Sandwiches">`)}
        ${UI.field('Description', 'description', `<textarea id="description" name="description" class="input" rows="3" maxlength="200" placeholder="Short description shown on the menu">${Utils.esc(c ? c.description : '')}</textarea>`)}
        ${UI.field('Icon (emoji)', 'icon', `<input id="icon" name="icon" class="input icon-input" maxlength="4" value="${Utils.esc(icon0)}">
          <div class="emoji-row">${Categories.EMOJIS.map(e => `<button type="button" class="emoji-btn" onclick="document.getElementById('icon').value='${e}'">${e}</button>`).join('')}</div>`, 'Type your own emoji or pick one below.')}
        ${UI.field('Display order', 'display_order', `<input id="display_order" name="display_order" type="number" min="1" max="${Store.db.categories.length + (c ? 0 : 1)}" class="input" value="${c ? c.display_order : nextOrder}">`, '1 = shown first.')}
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button>
               <button class="btn btn-primary" type="submit" form="cat-form">${c ? 'Save changes' : 'Add category'}</button>`
    });
  },
  save(e) {
    e.preventDefault();
    const f = e.target;
    const id = f.elements.id.value;
    const name = f.elements.name.value.trim(), description = f.elements.description.value.trim();
    const iconVal = f.elements.icon.value.trim() || '🍽️';
    const order = parseInt(f.elements.display_order.value, 10);
    const errors = {};
    if (name.length < 2) errors.name = 'Name must be at least 2 characters.';
    else if (Store.db.categories.some(c => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) errors.name = 'A category with this name already exists.';
    if (!Number.isInteger(order) || order < 1) errors.display_order = 'Enter a whole number, 1 or higher.';
    if (!UI.setErrors(f, errors)) return;

    const changes = [];
    let cat;
    if (id) {
      cat = Utils.category(id);
      if (cat.name !== name) changes.push({ type: 'category', text: `Renamed category "${cat.name}" to "${name}"` });
      if ((cat.description || '') !== description) changes.push({ type: 'category', text: `Updated description of category "${name}"` });
      if (cat.icon !== iconVal) changes.push({ type: 'category', text: `Changed icon of category "${name}"` });
      Object.assign(cat, { name, description, icon: iconVal });
    } else {
      cat = { id: Store.nextId('CAT'), name, description, icon: iconVal, display_order: 0 };
      Store.db.categories.push(cat);
      changes.push({ type: 'category', text: `Added category "${name}"` });
    }
    const oldOrder = id ? cat.display_order : null;
    Categories.placeAt(cat, order);
    if (id && oldOrder !== cat.display_order) changes.push({ type: 'category', text: `Moved category "${name}" to position ${cat.display_order}` });

    if (!changes.length) { UI.closeModal(); UI.toast('No changes to save.', 'info'); return; }
    Versions.commit(changes);
    UI.closeModal(); Categories.renderList(); App.refreshAlerts();
    UI.toast(id ? 'Category updated.' : 'Category added.');
  },
  /* Put a category at position n and renumber everything 1..N */
  placeAt(cat, n) {
    const others = Utils.sortedCategories().filter(c => c.id !== cat.id);
    others.splice(Math.min(Math.max(n - 1, 0), others.length), 0, cat);
    others.forEach((c, i) => { c.display_order = i + 1; });
  },
  move(id, dir) {
    if (!Auth.can('category.write')) return;
    const list = Utils.sortedCategories();
    const i = list.findIndex(c => c.id === id), j = i + dir;
    if (j < 0 || j >= list.length) return;
    const cat = list[i];
    Categories.placeAt(cat, j + 1);
    Versions.commit([{ type: 'category', text: `Moved category "${cat.name}" to position ${cat.display_order}` }]);
    Categories.renderList();
  },

  /* ---------- Delete ---------- */
  remove(id) {
    const c = Utils.category(id);
    if (!c) return;
    const items = Store.db.items.filter(i => i.category_id === id);
    const others = Store.db.categories.filter(x => x.id !== id);
    if (items.length && !others.length) { UI.toast('Create another category first - this one still has items.', 'error'); return; }
    const extra = items.length ? `<div class="field"><label for="move-to">Move its ${items.length} item(s) to:</label>
      <select id="move-to" class="input">${UI.options(Utils.sortedCategories().filter(x => x.id !== id), '')}</select></div>` : '';
    UI.confirm({
      title: 'Delete category', danger: true, confirmText: 'Delete category', extra,
      message: items.length
        ? `<b>${Utils.esc(c.name)}</b> contains ${items.length} menu item(s). Choose where they should go before deleting.`
        : `Delete the category <b>${Utils.esc(c.name)}</b>? This cannot be undone.`,
      onConfirm: () => {
        const target = items.length ? document.getElementById('move-to').value : null;
        const changes = [];
        if (target) {
          const tcat = Utils.category(target);
          items.forEach(i => { i.category_id = target; i.updated_at = Utils.nowIso(); });
          changes.push({ type: 'category', text: `Moved ${items.length} item(s) from "${c.name}" to "${tcat.name}"` });
        }
        Store.db.categories = Store.db.categories.filter(x => x.id !== id);
        Utils.sortedCategories().forEach((x, i) => { x.display_order = i + 1; });
        changes.push({ type: 'category', text: `Deleted category "${c.name}"` });
        Versions.commit(changes);
        UI.closeModal(); Categories.renderList(); UI.toast('Category deleted.');
      }
    });
  }
};
