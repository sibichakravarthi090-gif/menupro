/* ==========================================================================
   menu.js  —  The customer-facing digital menu (menu.html)
   Reads the SAME data the admin dashboard edits, so changes show up here
   after a refresh. Guests can search, filter, see offers, open a dish, and
   place a DEMO order (which records real views/orders in the analytics and
   uses up inventory).
   ========================================================================== */

const DigitalMenu = {
  q: '', cat: '', tag: '', hideOut: false,
  cart: {},                    // { itemId: quantity }

  init() {
    Theme.init();
    Store.load();
    document.getElementById('m-lang').value = Lang.current();
    DigitalMenu.render();
    // If the admin changes data in another tab, refresh this menu
    window.addEventListener('storage', e => {
      if (e.key === Store.KEY) { Store.load(); DigitalMenu.render(); }
    });
  },
  setLang(l) { Lang.set(l); DigitalMenu.render(); },
  onSearch(v) { DigitalMenu.q = v; DigitalMenu.renderItems(); },
  onTag(v) { DigitalMenu.tag = v; DigitalMenu.renderItems(); },
  onHideOut(v) { DigitalMenu.hideOut = v; DigitalMenu.renderItems(); },
  onCat(id) {
    DigitalMenu.cat = id;
    DigitalMenu.renderCats(); DigitalMenu.renderItems();
    window.scrollTo({ top: document.querySelector('.m-bar').offsetTop - 4, behavior: 'smooth' });
  },

  render() {
    const s = Store.db.settings;
    document.getElementById('m-name').textContent = s.restaurant_name;
    document.getElementById('m-tagline').textContent = s.tagline;
    document.getElementById('m-foot-name').innerHTML = '<b>' + Utils.esc(s.restaurant_name) + '</b>';
    document.title = s.restaurant_name + ' · Menu';
    document.getElementById('m-tag').innerHTML = '<option value="">All diets</option>' + UI.options(Store.db.tags, DigitalMenu.tag);
    Lang.apply();
    document.querySelectorAll('[data-theme-icon]').forEach(el => { el.innerHTML = icon(Theme.current() === 'dark' ? 'sun' : 'moon'); });
    DigitalMenu.renderCats();
    DigitalMenu.renderItems();
    DigitalMenu.renderFab();
  },

  renderCats() {
    const cats = Utils.sortedCategories();
    document.getElementById('m-cats').innerHTML =
      `<button class="m-cat ${DigitalMenu.cat === '' ? 'active' : ''}" onclick="DigitalMenu.onCat('')">${Utils.esc(t('menu.all'))}</button>` +
      cats.map(c => `<button class="m-cat ${DigitalMenu.cat === c.id ? 'active' : ''}" onclick="DigitalMenu.onCat('${c.id}')">${Utils.esc(c.icon)} ${Utils.esc(c.name)}</button>`).join('');
  },

  /* Items matching the current search / filters */
  matches() {
    const q = DigitalMenu.q.trim().toLowerCase();
    return Store.db.items.filter(i => {
      if (DigitalMenu.cat && i.category_id !== DigitalMenu.cat) return false;
      if (DigitalMenu.tag && !i.dietary_tags.includes(DigitalMenu.tag)) return false;
      if (DigitalMenu.hideOut && i.status === 'out') return false;
      if (q && ![i.name, i.description, i.ingredients.join(' ')].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  },

  card(i, big) {
    const out = i.status === 'out';
    const chef = (Store.db.tags.find(x => x.name === "Chef's Special") || {}).id;
    const isChef = chef && i.dietary_tags.includes(chef);
    return `<article class="m-card ${out ? 'is-out' : ''} ${big ? 'big' : ''}" onclick="DigitalMenu.openItem('${i.id}')" tabindex="0" onkeydown="if(event.key==='Enter')DigitalMenu.openItem('${i.id}')">
      <div class="m-img">${Utils.imgTag(i)}
        ${isChef ? '<span class="m-chef">👨‍🍳 Chef\'s Special</span>' : ''}
        ${Utils.effectivePrice(i).discounted ? `<span class="m-off">${Utils.effectivePrice(i).percent}% OFF</span>` : ''}
        ${out ? `<span class="m-soldout">${Utils.esc(t('menu.sold_out'))}</span>` : ''}</div>
      <div class="m-body">
        <div class="m-title"><h3>${Utils.esc(i.name)}</h3>${Utils.priceHtml(i)}</div>
        <p>${Utils.esc(i.description)}</p>
        <div class="chips">${Utils.tagChips(i, true)}</div>
        <div class="m-foot-row">${Utils.statusBadge(i.status)}
          <button class="btn btn-sm btn-primary" type="button" ${out ? 'disabled' : ''} onclick="event.stopPropagation();DigitalMenu.add('${i.id}')">+ ${Utils.esc(t('menu.add'))}</button></div>
      </div></article>`;
  },

  renderItems() {
    const list = DigitalMenu.matches();
    const filtering = DigitalMenu.q.trim() || DigitalMenu.cat || DigitalMenu.tag || DigitalMenu.hideOut;
    let html = '';

    /* "Today's Specials" strip (only when not filtering) */
    if (!filtering) {
      const specials = Store.db.items.filter(i => i.daily_special && i.status !== 'out');
      if (specials.length) html += `<section class="m-section specials"><div class="m-sec-head"><h2>🌟 ${Utils.esc(t('menu.today'))}</h2><span class="muted">${Utils.fmtDate(Utils.today())}</span></div>
        <div class="m-grid">${specials.map(i => DigitalMenu.card(i, true)).join('')}</div></section>`;
    }
    if (!list.length) {
      html += UI.emptyState(Utils.esc(t('menu.empty')), 'search');
    } else {
      Utils.sortedCategories().forEach(c => {
        const mine = list.filter(i => i.category_id === c.id);
        if (!mine.length) return;
        html += `<section class="m-section" id="cat-${c.id}"><div class="m-sec-head"><h2>${Utils.esc(c.icon)} ${Utils.esc(c.name)}</h2><span class="muted">${Utils.esc(c.description || '')}</span></div>
          <div class="m-grid">${mine.map(i => DigitalMenu.card(i)).join('')}</div></section>`;
      });
    }
    document.getElementById('m-main').innerHTML = html;
  },

  /* ---------- Dish detail (counts as a "view" in analytics) ---------- */
  openItem(id) {
    const i = Utils.item(id);
    if (!i) return;
    Track.view(id);
    const recs = Utils.recommend(id, 3);
    const out = i.status === 'out';
    UI.modal({
      title: Utils.esc(i.name), size: 'lg',
      body: `<div class="detail-grid"><div class="detail-img">${Utils.imgTag(i)}</div>
        <div><div class="detail-price">${Utils.priceHtml(i)} ${Utils.statusBadge(i.status)}</div>
          <p>${Utils.esc(i.description)}</p><div class="chips">${Utils.tagChips(i)}</div>
          <h4>Ingredients</h4><p>${i.ingredients.map(Utils.esc).join(', ') || '—'}</p>
          <h4>Allergens</h4><p>${i.allergens.length ? i.allergens.map(a => `<span class="badge s-out">${Utils.esc(a)}</span>`).join(' ') : 'None listed'}</p>
          <button class="btn btn-primary" ${out ? 'disabled' : ''} onclick="DigitalMenu.add('${i.id}');UI.closeModal()">+ ${Utils.esc(t('menu.add'))}</button></div></div>
        ${recs.length ? `<h4>${Utils.esc(t('menu.like'))}</h4><div class="rec-row">${recs.map(r => `<button class="rec-card" onclick="DigitalMenu.openItem('${r.id}')">${Utils.imgTag(r)}<span>${Utils.esc(r.name)}</span><small>${Utils.priceHtml(r)}</small></button>`).join('')}</div>` : ''}`
    });
  },

  /* ---------- Cart / demo order ---------- */
  add(id) {
    const i = Utils.item(id);
    if (!i || i.status === 'out') return;
    DigitalMenu.cart[id] = Math.min(20, (DigitalMenu.cart[id] || 0) + 1);
    DigitalMenu.renderFab();
    UI.toast(`${i.name} added to your order.`);
  },
  cartLines() {
    return Object.entries(DigitalMenu.cart).map(([id, qty]) => ({ id, qty, item: Utils.item(id) })).filter(l => l.item && l.qty > 0);
  },
  cartTotal() { return Utils.round2(DigitalMenu.cartLines().reduce((s, l) => s + Utils.effectivePrice(l.item).price * l.qty, 0)); },
  renderFab() {
    const n = DigitalMenu.cartLines().reduce((s, l) => s + l.qty, 0);
    const fab = document.getElementById('cart-fab');
    fab.classList.toggle('hidden', n === 0);
    fab.innerHTML = `${icon('cart', 20)} <span>${Utils.esc(t('menu.order'))} · ${n}</span> <b>${Utils.money(DigitalMenu.cartTotal())}</b>`;
  },
  setQty(id, delta) {
    const q = (DigitalMenu.cart[id] || 0) + delta;
    if (q <= 0) delete DigitalMenu.cart[id]; else DigitalMenu.cart[id] = Math.min(20, q);
    DigitalMenu.renderFab(); DigitalMenu.openCart();
  },
  openCart() {
    const lines = DigitalMenu.cartLines();
    if (!lines.length) { UI.closeModal(); return; }
    UI.modal({
      title: Utils.esc(t('menu.order')), size: 'sm',
      body: `<ul class="list">${lines.map(l => `<li class="list-row"><div class="grow"><b>${Utils.esc(l.item.name)}</b><br><small class="muted">${Utils.money(Utils.effectivePrice(l.item).price)} each</small></div>
        <div class="qty"><button class="icon-btn" type="button" onclick="DigitalMenu.setQty('${l.id}',-1)">${icon('minus', 14)}</button><b>${l.qty}</b><button class="icon-btn" type="button" onclick="DigitalMenu.setQty('${l.id}',1)">${icon('plus', 14)}</button></div></li>`).join('')}</ul>
        <div class="cart-total"><span>Total</span><b>${Utils.money(DigitalMenu.cartTotal())}</b></div>
        <small class="muted">Demo order – it is recorded in the analytics and uses up ingredient stock, but nothing is charged or sent to a kitchen.</small>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="DigitalMenu.cart={};DigitalMenu.renderFab();UI.closeModal()">Clear</button>
               <button class="btn btn-primary" type="button" onclick="DigitalMenu.placeOrder()">${Utils.esc(t('menu.place'))}</button>`
    });
  },
  placeOrder() {
    const lines = DigitalMenu.cartLines().map(l => ({ id: l.id, qty: l.qty }));
    if (!lines.length) return;
    const total = Track.order(lines, 'guest');
    DigitalMenu.cart = {};
    UI.closeModal(); DigitalMenu.render();
    UI.toast(`Thank you! Demo order placed (${Utils.money(total)}).`);
  }
};

document.addEventListener('DOMContentLoaded', DigitalMenu.init);
