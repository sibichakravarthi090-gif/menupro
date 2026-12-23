/* ==========================================================================
   pricing.js  —  Prices, discounts and promotional offers

   How offers work
   - An offer belongs to one menu item and has a start date and end date.
   - Types:  "percent" (20% off)  |  "amount" (₹30 off)  |  "special" (fixed special price)
   - special_price is calculated and stored with the offer.
   - An offer is LIVE only when: it is active AND today is between start and end.
   - If several offers are live for the same item, the lowest price is used.
   ========================================================================== */

const Pricing = {
  offerFilter: { status: '', q: '' },
  priceQuery: '',

  render() {
    const canWrite = Auth.can('price.write');
    const offers = Store.db.pricing;
    const count = s => offers.filter(o => Utils.offerState(o) === s).length;
    const live = offers.filter(o => Utils.offerState(o) === 'active');
    const avgDisc = live.length ? Math.round(live.reduce((s, o) => s + (1 - o.special_price / o.price) * 100, 0) / live.length) : 0;
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Pricing &amp; Offers</h2><p class="muted">Edit item prices, create discounts and schedule promotional offers.</p></div>
        <div class="head-actions">${canWrite ? `<button class="btn btn-primary" onclick="Pricing.openOfferForm()">${icon('plus')} Create offer</button>` : ''}</div>
      </div>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-ico ok">${icon('check', 22)}</div><div><span class="stat-label">Live offers</span><b class="stat-num">${count('active')}</b></div></div>
        <div class="stat-card"><div class="stat-ico">${icon('history', 22)}</div><div><span class="stat-label">Scheduled</span><b class="stat-num">${count('scheduled')}</b></div></div>
        <div class="stat-card"><div class="stat-ico warn">${icon('alert', 22)}</div><div><span class="stat-label">Expired / inactive</span><b class="stat-num">${count('expired') + count('inactive')}</b></div></div>
        <div class="stat-card"><div class="stat-ico">${icon('pricing', 22)}</div><div><span class="stat-label">Average live discount</span><b class="stat-num">${avgDisc}%</b></div></div>
      </div>

      <h3 class="section-title">Promotional offers</h3>
      <div class="toolbar wrap">
        <div class="search-box">${icon('search')}<input class="input" type="search" placeholder="Search offers or items..." value="${Utils.esc(Pricing.offerFilter.q)}" oninput="Pricing.offerFilter.q=this.value;Pricing.renderOffers()"></div>
        <select class="input select-sm" onchange="Pricing.offerFilter.status=this.value;Pricing.renderOffers()">
          <option value="">All offers</option>
          ${['active', 'scheduled', 'expired', 'inactive'].map(s => `<option value="${s}" ${Pricing.offerFilter.status === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`).join('')}
        </select>
      </div>
      <div class="card" id="offer-table"></div>

      <h3 class="section-title">Item prices</h3>
      <div class="toolbar">
        <div class="search-box">${icon('search')}<input class="input" type="search" placeholder="Search items..." value="${Utils.esc(Pricing.priceQuery)}" oninput="Pricing.priceQuery=this.value;Pricing.renderPrices()"></div>
      </div>
      <div class="card" id="price-table"></div>`;
    Pricing.renderOffers(); Pricing.renderPrices();
  },

  stateBadge(state) {
    const map = { active: ['s-available', 'Live'], scheduled: ['s-new', 'Scheduled'], expired: ['s-out', 'Expired'], inactive: ['s-limited', 'Inactive'] };
    const [cls, label] = map[state];
    return `<span class="badge ${cls}">${label}</span>`;
  },

  renderOffers() {
    const f = Pricing.offerFilter, q = f.q.trim().toLowerCase();
    const canWrite = Auth.can('price.write');
    const list = Store.db.pricing.filter(o => {
      const item = Utils.item(o.item_id);
      if (f.status && Utils.offerState(o) !== f.status) return false;
      return !q || o.title.toLowerCase().includes(q) || (item && item.name.toLowerCase().includes(q));
    });
    const el = document.getElementById('offer-table');
    if (!list.length) { el.innerHTML = UI.emptyState('No offers found. Create one with the button above.', 'pricing'); return; }
    el.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>Offer</th><th>Item</th><th>Original</th><th>Offer price</th><th>Discount</th><th>Dates</th><th>Status</th>${canWrite ? '<th></th>' : ''}</tr></thead><tbody>
      ${list.map(o => {
        const item = Utils.item(o.item_id), st = Utils.offerState(o);
        const pct = Math.round((1 - o.special_price / o.price) * 100);
        return `<tr><td><b>${Utils.esc(o.title)}</b><br><small class="muted">${Utils.esc(o.id)} · ${{ percent: o.discount_value + '% off', amount: Utils.money(o.discount_value) + ' off', special: 'Special price' }[o.discount_type]}</small></td>
          <td>${item ? Utils.esc(item.name) : '—'}</td>
          <td><s class="price-old">${Utils.money(o.price)}</s></td><td><b class="price-now">${Utils.money(o.special_price)}</b></td>
          <td>${pct}% off</td><td><small>${Utils.fmtDate(o.start_date)}<br>to ${Utils.fmtDate(o.end_date)}</small></td>
          <td>${Pricing.stateBadge(st)}</td>
          ${canWrite ? `<td class="actions">
            <button class="btn btn-sm ${o.is_active ? 'btn-ghost' : 'btn-outline'}" onclick="Pricing.toggle('${o.id}')">${o.is_active ? 'Deactivate' : 'Activate'}</button>
            <button class="icon-btn" title="Edit" onclick="Pricing.openOfferForm('${o.id}')">${icon('edit')}</button>
            <button class="icon-btn danger" title="Delete" onclick="Pricing.removeOffer('${o.id}')">${icon('trash')}</button></td>` : ''}</tr>`;
      }).join('')}</tbody></table></div>`;
  },

  renderPrices() {
    const q = Pricing.priceQuery.trim().toLowerCase();
    const canWrite = Auth.can('price.write');
    const list = Store.db.items.filter(i => !q || i.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    const el = document.getElementById('price-table');
    if (!list.length) { el.innerHTML = UI.emptyState('No items match.'); return; }
    el.innerHTML = `<div class="table-wrap scroll-y"><table class="table">
      <thead><tr><th>Item</th><th>Category</th><th>Base price</th><th>Current price</th><th>Offer</th>${canWrite ? '<th></th>' : ''}</tr></thead><tbody>
      ${list.map(i => {
        const p = Utils.effectivePrice(i), cat = Utils.category(i.category_id);
        return `<tr><td><b>${Utils.esc(i.name)}</b></td><td>${cat ? Utils.esc(cat.name) : '—'}</td><td>${Utils.money(i.price)}</td>
          <td>${Utils.priceHtml(i)}</td><td>${p.discounted ? `<span class="badge s-available">${p.percent}% off</span>` : '<span class="muted">—</span>'}</td>
          ${canWrite ? `<td class="actions"><button class="btn btn-sm btn-outline" onclick="Pricing.openPriceForm('${i.id}')">${icon('edit', 15)} Edit price</button></td>` : ''}</tr>`;
      }).join('')}</tbody></table></div>`;
  },

  /* ---------- Edit the base price of an item ---------- */
  openPriceForm(id) {
    const i = Utils.item(id);
    if (!i) return;
    UI.modal({
      title: 'Edit price', size: 'sm',
      body: `<form id="price-form" onsubmit="Pricing.savePrice(event)" novalidate>
        <input type="hidden" name="id" value="${i.id}">
        <p><b>${Utils.esc(i.name)}</b><br><span class="muted">Current price: ${Utils.money(i.price)}</span></p>
        ${UI.field(`New price (${CURRENCY})`, 'price', `<input id="price" name="price" type="number" step="0.01" min="0.01" class="input" value="${i.price}">`, 'Percentage and amount offers on this item are recalculated automatically.')}
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button><button class="btn btn-primary" type="submit" form="price-form">Update price</button>`
    });
  },
  savePrice(e) {
    e.preventDefault();
    const f = e.target;
    const i = Utils.item(f.elements.id.value);
    const raw = f.elements.price.value, price = parseFloat(raw);
    const errors = {};
    if (!(price > 0) || price > 100000) errors.price = 'Enter a price greater than 0.';
    else if ((String(raw).split('.')[1] || '').length > 2) errors.price = 'Use at most 2 decimal places.';
    if (!UI.setErrors(f, errors)) return;
    const np = Utils.round2(price);
    if (np === i.price) { UI.closeModal(); UI.toast('Price is unchanged.', 'info'); return; }
    const old = i.price;
    i.price = np; i.updated_at = Utils.nowIso();
    Pricing.recalcOffersForItem(i.id);
    Versions.commit([{ type: 'price', item_id: i.id, item_name: i.name, from: old, to: np, text: `Price of "${i.name}" changed from ${Utils.money(old)} to ${Utils.money(np)}` }]);
    UI.closeModal(); Pricing.render(); UI.toast('Price updated.');
  },

  /* After a base price changes, recalculate offers that depend on it */
  recalcOffersForItem(itemId) {
    const item = Utils.item(itemId);
    if (!item) return;
    Store.db.pricing.filter(o => o.item_id === itemId).forEach(o => {
      o.price = item.price;
      if (o.discount_type === 'special') return;           // a fixed special price stays as typed
      o.special_price = Utils.calcSpecial(item.price, o.discount_type, o.discount_value);
      if (o.special_price <= 0) { o.special_price = item.price; o.is_active = false; }   // offer no longer makes sense
    });
  },

  /* ---------- Create / edit an offer ---------- */
  openOfferForm(id) {
    const o = id ? Store.db.pricing.find(x => x.id === id) : null;
    const items = [...Store.db.items].sort((a, b) => a.name.localeCompare(b.name));
    if (!items.length) { UI.toast('Add a menu item first.', 'error'); return; }
    const today = Utils.today();
    UI.modal({
      title: o ? 'Edit offer' : 'Create promotional offer',
      body: `<form id="offer-form" onsubmit="Pricing.saveOffer(event)" novalidate class="form-grid two-col">
        <input type="hidden" name="id" value="${o ? o.id : ''}">
        <div class="span-2">${UI.field('Offer title *', 'title', `<input id="title" name="title" class="input" maxlength="50" value="${Utils.esc(o ? o.title : '')}" placeholder="e.g. Weekend Special">`)}</div>
        ${o ? '' : UI.field('Apply to', 'scope', `<select id="scope" name="scope" class="input" onchange="Pricing.onScope()"><option value="item">One menu item</option><option value="category">Whole category</option></select>`)}
        <div id="scope-item">${UI.field('Menu item', 'item_id', `<select id="item_id" name="item_id" class="input" onchange="Pricing.updatePreview()">${UI.options(items, o ? o.item_id : items[0].id)}</select>`)}</div>
        <div id="scope-cat" class="hidden">${UI.field('Category', 'category_id', `<select id="category_id" name="category_id" class="input" onchange="Pricing.updatePreview()">${UI.options(Utils.sortedCategories(), '')}</select>`)}</div>
        ${UI.field('Discount type', 'discount_type', `<select id="discount_type" name="discount_type" class="input" onchange="Pricing.updatePreview()">
          <option value="percent" ${o && o.discount_type === 'percent' ? 'selected' : ''}>Percentage off (%)</option>
          <option value="amount" ${o && o.discount_type === 'amount' ? 'selected' : ''}>Amount off (${CURRENCY})</option>
          <option value="special" ${o && o.discount_type === 'special' ? 'selected' : ''}>Fixed special price (${CURRENCY})</option></select>`)}
        ${UI.field('Value *', 'discount_value', `<input id="discount_value" name="discount_value" type="number" step="0.01" min="0.01" class="input" value="${o ? o.discount_value : ''}" oninput="Pricing.updatePreview()">`)}
        ${UI.field('Start date *', 'start_date', `<input id="start_date" name="start_date" type="date" class="input" value="${o ? o.start_date : today}">`)}
        ${UI.field('End date *', 'end_date', `<input id="end_date" name="end_date" type="date" class="input" value="${o ? o.end_date : Utils.addDays(today, 7)}">`)}
        <div class="span-2"><div class="preview-box" id="offer-preview"></div></div>
        <div class="span-2"><label class="check"><input type="checkbox" name="is_active" ${!o || o.is_active ? 'checked' : ''}> Offer is active (can be switched off any time)</label></div>
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button>
               <button class="btn btn-primary" type="submit" form="offer-form">${o ? 'Save offer' : 'Create offer'}</button>`
    });
    Pricing.onScope();
  },
  onScope() {
    const f = document.getElementById('offer-form');
    if (!f) return;
    const cat = f.elements.scope && f.elements.scope.value === 'category';
    document.getElementById('scope-item').classList.toggle('hidden', !!cat);
    document.getElementById('scope-cat').classList.toggle('hidden', !cat);
    const special = f.elements.discount_type.querySelector('option[value="special"]');
    special.disabled = !!cat;
    if (cat && f.elements.discount_type.value === 'special') f.elements.discount_type.value = 'percent';
    Pricing.updatePreview();
  },
  /* Items an offer form currently targets */
  targets(f) {
    if (f.elements.scope && f.elements.scope.value === 'category') return Store.db.items.filter(i => i.category_id === f.elements.category_id.value);
    const it = Utils.item(f.elements.item_id.value);
    return it ? [it] : [];
  },
  updatePreview() {
    const f = document.getElementById('offer-form');
    const box = document.getElementById('offer-preview');
    if (!f || !box) return;
    const type = f.elements.discount_type.value, val = parseFloat(f.elements.discount_value.value);
    const targets = Pricing.targets(f);
    if (!targets.length) { box.innerHTML = 'No items to apply to.'; return; }
    if (!(val > 0)) { box.innerHTML = 'Enter a discount value to see the new price.'; return; }
    const t = targets[0], sp = Utils.calcSpecial(t.price, type, val);
    const extra = targets.length > 1 ? ` · applies to ${targets.length} items` : '';
    box.innerHTML = sp > 0 && sp < t.price
      ? `<b>${Utils.esc(t.name)}</b>: <s>${Utils.money(t.price)}</s> → <b class="price-now">${Utils.money(sp)}</b> (${Math.round((1 - sp / t.price) * 100)}% off)${extra}`
      : `<span class="text-danger">The offer price must be above ${CURRENCY}0 and below the normal price (${Utils.money(t.price)}).</span>`;
  },
  saveOffer(e) {
    e.preventDefault();
    const f = e.target, el = f.elements;
    const id = el.id.value;
    const v = {
      title: el.title.value.trim(), type: el.discount_type.value, value: parseFloat(el.discount_value.value),
      start: el.start_date.value, end: el.end_date.value, active: el.is_active.checked
    };
    const targets = Pricing.targets(f);
    const errors = {};
    if (v.title.length < 3) errors.title = 'Title must be at least 3 characters.';
    if (!targets.length) errors[(el.scope && el.scope.value === 'category') ? 'category_id' : 'item_id'] = 'Choose something to apply the offer to.';
    if (!(v.value > 0)) errors.discount_value = 'Enter a value greater than 0.';
    else if (v.type === 'percent' && v.value >= 100) errors.discount_value = 'Percentage must be less than 100.';
    else if (targets.length && targets.some(t => { const sp = Utils.calcSpecial(t.price, v.type, v.value); return !(sp > 0 && sp < t.price); })) {
      errors.discount_value = v.type === 'special' ? 'Special price must be below the normal price.' : 'Discount is too large for at least one item.';
    }
    if (!v.start) errors.start_date = 'Choose a start date.';
    if (!v.end) errors.end_date = 'Choose an end date.';
    else if (v.start && v.end < v.start) errors.end_date = 'End date cannot be before the start date.';
    if (!UI.setErrors(f, errors)) return;

    const changes = [];
    const label = { percent: v.value + '% off', amount: Utils.money(v.value) + ' off', special: 'special price ' + Utils.money(v.value) };
    if (id) {
      const o = Store.db.pricing.find(x => x.id === id), item = targets[0];
      Object.assign(o, { item_id: item.id, title: v.title, price: item.price, discount_type: v.type, discount_value: v.value,
        special_price: Utils.calcSpecial(item.price, v.type, v.value), start_date: v.start, end_date: v.end, is_active: v.active });
      changes.push({ type: 'offer', item_id: item.id, text: `Updated offer "${v.title}" on "${item.name}" (${label[v.type]})` });
    } else {
      targets.forEach(t => {
        Store.db.pricing.push({
          id: Store.nextId('PRC'), item_id: t.id, title: v.title, price: t.price, special_price: Utils.calcSpecial(t.price, v.type, v.value),
          discount_type: v.type, discount_value: v.value, start_date: v.start, end_date: v.end, is_active: v.active
        });
      });
      changes.push({ type: 'offer', text: targets.length === 1
        ? `Created offer "${v.title}" on "${targets[0].name}" (${label[v.type]}, ${v.start} to ${v.end})`
        : `Created offer "${v.title}" on ${targets.length} items (${label[v.type]}, ${v.start} to ${v.end})` });
    }
    Versions.commit(changes);
    UI.closeModal(); Pricing.render(); UI.toast(id ? 'Offer updated.' : 'Offer created.');
  },

  toggle(id) {
    const o = Store.db.pricing.find(x => x.id === id);
    if (!o || !Auth.can('price.write')) return;
    o.is_active = !o.is_active;
    const item = Utils.item(o.item_id);
    Versions.commit([{ type: 'offer', item_id: o.item_id, text: `${o.is_active ? 'Activated' : 'Deactivated'} offer "${o.title}"${item ? ' on "' + item.name + '"' : ''}` }]);
    Pricing.render(); UI.toast(`Offer ${o.is_active ? 'activated' : 'deactivated'}.`);
  },
  removeOffer(id) {
    const o = Store.db.pricing.find(x => x.id === id);
    if (!o) return;
    UI.confirm({
      title: 'Delete offer', danger: true, confirmText: 'Delete offer',
      message: `Delete the offer <b>${Utils.esc(o.title)}</b>?`,
      onConfirm: () => {
        Store.db.pricing = Store.db.pricing.filter(x => x.id !== id);
        Versions.commit([{ type: 'offer', item_id: o.item_id, text: `Deleted offer "${o.title}"` }]);
        UI.closeModal(); Pricing.render(); UI.toast('Offer deleted.');
      }
    });
  }
};
