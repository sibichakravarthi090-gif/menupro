/* ==========================================================================
   script.js  —  The application shell
   - App:        start-up, sidebar, page routing (#dashboard, #items ...), notifications, QR code
   - Dashboard:  the home page with statistics and charts
   - Settings:   restaurant details, users, backup/restore, reset
   This file is loaded LAST, after every module it uses.
   ========================================================================== */

/* The sidebar menu. `page` must match a key in App.pages below. */
const NAV = [
  { page: 'dashboard', icon: 'dashboard', key: 'nav.dashboard' },
  { page: 'categories', icon: 'categories', key: 'nav.categories' },
  { page: 'items', icon: 'items', key: 'nav.items' },
  { page: 'pricing', icon: 'pricing', key: 'nav.pricing' },
  { page: 'inventory', icon: 'inventory', key: 'nav.inventory', badge: true },
  { page: 'tags', icon: 'tags', key: 'nav.tags' },
  { page: 'versions', icon: 'versions', key: 'nav.versions' },
  { page: 'analytics', icon: 'analytics', key: 'nav.analytics' },
  { page: 'reports', icon: 'reports', key: 'nav.reports' },
  { page: 'settings', icon: 'settings', key: 'nav.settings' }
];

const App = {
  preset: null,           // filters passed from one page to another
  page: 'dashboard',
  pages: {},

  /* ---------- Start-up ---------- */
  init() {
    App.pages = {
      dashboard: Dashboard, categories: Categories, items: MenuItems, pricing: Pricing, inventory: Inventory,
      tags: Tags, versions: Versions, analytics: Analytics, reports: Reports, settings: Settings
    };
    Theme.init();
    Store.load();
    Lang.apply();
    Auth.init();
    document.getElementById('lang-select').value = Lang.current();
    window.addEventListener('hashchange', App.route);
    document.addEventListener('click', e => {              // close the notification panel when clicking elsewhere
      const panel = document.getElementById('notif-panel');
      if (panel && !panel.classList.contains('hidden') && !e.target.closest('#notif-wrap')) panel.classList.add('hidden');
    });
    if (Auth.user) App.start(); else Auth.showLogin();
  },

  start() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    Theme.set(Theme.current());
    App.buildChrome();
    App.route();
  },

  /* Sidebar, user chip... (rebuilt after login or language change) */
  buildChrome() {
    const u = Auth.user;
    document.getElementById('nav').innerHTML = NAV.filter(n => Auth.canPage(n.page)).map(n => `
      <a class="nav-link" id="nav-${n.page}" href="#${n.page}">${icon(n.icon, 20)}<span data-i18n="${n.key}"></span>
        ${n.badge ? '<em class="nav-badge hidden" id="nav-badge-' + n.page + '"></em>' : ''}</a>`).join('') + `
      <a class="nav-link nav-external" href="menu.html" target="_blank" rel="noopener">${icon('menu', 20)}<span data-i18n="nav.menu"></span>${icon('external', 14)}</a>`;
    document.getElementById('user-chip').innerHTML = `
      <div class="avatar">${Utils.esc((u.name || u.username).charAt(0).toUpperCase())}</div>
      <div class="user-meta"><b>${Utils.esc(u.name || u.username)}</b><small>${Auth.roleLabel(u.role)}</small></div>`;
    document.querySelectorAll('[data-theme-icon]').forEach(el => { el.innerHTML = icon(Theme.current() === 'dark' ? 'sun' : 'moon'); });
    Lang.apply();
    App.refreshAlerts();
  },

  /* ---------- Routing ---------- */
  route() {
    if (!Auth.user) return;
    let page = (location.hash || '').replace('#', '') || 'dashboard';
    if (!App.pages[page]) page = 'dashboard';
    if (!Auth.canPage(page)) { UI.toast('Your role does not have access to that page.', 'error'); page = 'dashboard'; history.replaceState(null, '', '#dashboard'); }
    App.page = page;
    Charts.destroyAll();
    UI.closeModal();
    document.querySelectorAll('.nav-link').forEach(a => a.classList.toggle('active', a.id === 'nav-' + page));
    const navItem = NAV.find(n => n.page === page);
    document.getElementById('page-title').textContent = Lang.t(navItem.key);
    document.title = Lang.t(navItem.key) + ' · MenuPro';
    try { App.pages[page].render(); }
    catch (err) {
      console.error(err);
      document.getElementById('page-content').innerHTML = UI.emptyState('Something went wrong while showing this page. Try refreshing. (' + Utils.esc(err.message) + ')', 'alert');
    }
    document.getElementById('main-scroll').scrollTop = 0;
    App.toggleSidebar(false);
    App.refreshAlerts();
  },
  /* Go to a page, optionally with preset filters */
  go(page, preset) {
    App.preset = preset || null;
    if (location.hash === '#' + page) App.route(); else location.hash = page;
  },
  toggleSidebar(open) {
    const sb = document.getElementById('sidebar');
    const show = open === undefined ? !sb.classList.contains('open') : open;
    sb.classList.toggle('open', show);
    document.getElementById('sidebar-backdrop').classList.toggle('show', show);
  },

  setLang(l) { Lang.set(l); App.buildChrome(); App.route(); },
  toggleTheme() { Theme.toggle(); if (Auth.user) App.route(); },

  /* ---------- Notifications ---------- */
  notifications() {
    const db = Store.db, list = [], today = Utils.today();
    db.inventory.forEach(g => {
      const st = Stock.state(g);
      if (st === 'out') list.push({ key: `ing-out-${g.id}-${g.quantity}`, type: 'danger', text: `${g.ingredient_name} is out of stock`, page: 'inventory' });
      else if (st === 'low') list.push({ key: `ing-low-${g.id}-${g.quantity}`, type: 'warn', text: `${g.ingredient_name} is low (${Utils.qty(g.quantity)} ${g.unit} left, reorder at ${Utils.qty(g.reorder_level)})`, page: 'inventory' });
    });
    db.items.filter(i => i.status === 'out').forEach(i => list.push({ key: `item-out-${i.id}`, type: 'danger', text: `"${i.name}" is marked Out of Stock`, page: 'items' }));
    db.pricing.forEach(o => {
      const st = Utils.offerState(o);
      if (st === 'active' && o.end_date <= Utils.addDays(today, 3)) list.push({ key: `off-soon-${o.id}-${o.end_date}`, type: 'info', text: `Offer "${o.title}" ends on ${Utils.fmtDate(o.end_date)}`, page: 'pricing' });
      if (st === 'expired') list.push({ key: `off-end-${o.id}-${o.end_date}`, type: 'warn', text: `Offer "${o.title}" has expired - deactivate or extend it`, page: 'pricing' });
    });
    return list;
  },
  seenKeys() { try { return JSON.parse(localStorage.getItem('menupro_seen_notifs') || '[]'); } catch (e) { return []; } },
  refreshAlerts() {
    if (!Auth.user) return;
    const list = App.notifications(), seen = App.seenKeys();
    const unseen = list.filter(n => !seen.includes(n.key)).length;
    const badge = document.getElementById('notif-badge');
    if (badge) { badge.textContent = unseen; badge.classList.toggle('hidden', unseen === 0); }
    const nb = document.getElementById('nav-badge-inventory');
    const invAlerts = Store.db.inventory.filter(g => Stock.state(g) !== 'ok').length;
    if (nb) { nb.textContent = invAlerts; nb.classList.toggle('hidden', invAlerts === 0); }
    const panel = document.getElementById('notif-list');
    if (panel) {
      panel.innerHTML = list.length ? list.map(n => `
        <a class="notif ${n.type} ${seen.includes(n.key) ? '' : 'unseen'}" href="#${n.page}" onclick="document.getElementById('notif-panel').classList.add('hidden')">
          ${icon(n.type === 'info' ? 'bell' : 'alert', 16)}<span>${Utils.esc(n.text)}</span></a>`).join('') : '<p class="muted pad">You are all caught up 🎉</p>';
    }
  },
  toggleNotifs() {
    document.getElementById('notif-panel').classList.toggle('hidden');
    App.refreshAlerts();
  },
  markNotifsRead() {
    localStorage.setItem('menupro_seen_notifs', JSON.stringify(App.notifications().map(n => n.key)));
    App.refreshAlerts();
  },

  /* ---------- QR code for the digital menu ---------- */
  menuUrl() { return new URL('menu.html', location.href.split('#')[0]).href; },
  openQr() {
    const url = App.menuUrl();
    UI.modal({
      title: 'QR code for the digital menu', size: 'sm',
      body: `<div class="qr-box" id="qr-box"></div>
        ${location.protocol === 'file:' ? `<div class="notice">${icon('alert')}<div>This page is opened from a local file, so a phone cannot open this link. Deploy the project (see README → GitHub Pages) and paste the public web address below.</div></div>` : ''}
        ${UI.field('Menu web address', 'qr-url', `<input id="qr-url" class="input" value="${Utils.esc(url)}" oninput="App.drawQr()">`, 'Guests scan the code to open this address.')}
        <div class="qr-actions"><button class="btn btn-outline btn-sm" onclick="App.downloadQr()">${icon('download', 15)} Download SVG</button>
        <button class="btn btn-outline btn-sm" onclick="App.printQr()">${icon('printer', 15)} Print table card</button>
        <a class="btn btn-ghost btn-sm" id="qr-open" href="${Utils.esc(url)}" target="_blank" rel="noopener">${icon('external', 15)} Open menu</a></div>`
    });
    App.drawQr();
  },
  qrSvg(url) {
    if (typeof qrcode === 'undefined') throw new Error('QR library (js/vendor/qrcode.js) not loaded');
    const qr = qrcode(0, 'M');
    qr.addData(url); qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  },
  drawQr() {
    const box = document.getElementById('qr-box'), input = document.getElementById('qr-url');
    if (!box || !input) return;
    const url = input.value.trim();
    document.getElementById('qr-open').href = url || '#';
    try { box.innerHTML = url ? App.qrSvg(url) : '<p class="muted">Enter an address.</p>'; }
    catch (e) { box.innerHTML = `<p class="text-danger">Could not create the QR code: ${Utils.esc(e.message)}</p>`; }
  },
  downloadQr() {
    try { UI.download('menupro-menu-qr.svg', App.qrSvg(document.getElementById('qr-url').value.trim()), 'image/svg+xml'); }
    catch (e) { UI.toast('Could not create the QR code.', 'error'); }
  },
  printQr() {
    try {
      const s = Store.db.settings;
      UI.printHtml('Menu QR code', `<div style="text-align:center;padding-top:40px"><h1>${Utils.esc(s.restaurant_name)}</h1>
        <p class="meta">Scan to view our menu</p><div style="width:320px;margin:0 auto">${App.qrSvg(document.getElementById('qr-url').value.trim())}</div></div>`);
    } catch (e) { UI.toast('Could not create the QR code.', 'error'); }
  }
};

/* ==========================================================================
   Dashboard
   ========================================================================== */
const Dashboard = {
  render() {
    const db = Store.db;
    const count = s => db.items.filter(i => i.status === s).length;
    const liveOffers = db.pricing.filter(o => Utils.offerState(o) === 'active').length;
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const a30 = Analytics.data(30), a14 = Analytics.data(14);
    const alerts = db.inventory.filter(g => Stock.state(g) !== 'ok').sort((a, b) => Stock.state(a) === 'out' ? -1 : 1);
    const recent = [...db.versions].reverse().slice(0, 6);
    const card = (cls, ico, label, num, onclick) => `<button class="stat-card clickable" ${onclick ? `onclick="${onclick}"` : ''}><div class="stat-ico ${cls}">${icon(ico, 22)}</div><div><span class="stat-label">${label}</span><b class="stat-num">${num}</b></div></button>`;

    document.getElementById('page-content').innerHTML = `
      <div class="welcome">
        <div><h2>${greet}, ${Utils.esc((Auth.user.name || Auth.user.username).split(' ')[0])} 👋</h2>
          <p>Here is what is happening at <b>${Utils.esc(db.settings.restaurant_name)}</b> today.</p></div>
        <div class="head-actions">
          ${Auth.can('item.write') ? `<button class="btn btn-light" onclick="App.go('items');setTimeout(()=>MenuItems.openForm(),50)">${icon('plus')} Add item</button>` : ''}
          <a class="btn btn-light" href="menu.html" target="_blank" rel="noopener">${icon('external')} View digital menu</a>
        </div>
      </div>
      <div class="stat-grid six">
        ${card('', 'items', t('dash.total_items'), db.items.length, "App.go('items',{})")}
        ${card('', 'categories', t('dash.total_categories'), db.categories.length, "App.go('categories')")}
        ${card('ok', 'check', t('dash.available'), db.items.filter(i => i.status === 'available' || i.status === 'new').length, "App.go('items',{status:'available'})")}
        ${card('warn', 'alert', t('dash.limited'), count('limited'), "App.go('items',{status:'limited'})")}
        ${card('bad', 'x', t('dash.out'), count('out'), "App.go('items',{status:'out'})")}
        ${card('', 'pricing', t('dash.offers'), liveOffers, Auth.canPage('pricing') ? "App.go('pricing')" : '')}
      </div>
      <div class="chart-grid">
        <div class="card"><div class="card-head"><h3>Revenue – last 14 days</h3><span class="badge s-limited">Simulated + real</span></div><div class="chart-box"><canvas id="d-trend"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Menu items per category</h3></div><div class="chart-box"><canvas id="d-cat"></canvas></div></div>
      </div>
      <div class="two-col-grid">
        <div class="card"><div class="card-head"><h3>${t('dash.popular')}</h3><small class="muted">last 30 days · sample data</small></div>
          <ul class="list">${a30.ranked.slice(0, 5).map((x, i) => `<li class="list-row"><b class="rank">${i + 1}</b>${Utils.imgTag(x.item, 'thumb')}
            <div class="grow"><b>${Utils.esc(x.item.name)}</b><br><small class="muted">${Utils.num(x.orders)} orders · ${Utils.money(x.revenue)}</small></div>${Utils.priceHtml(x.item)}</li>`).join('')}</ul></div>
        <div class="card"><div class="card-head"><h3>${t('dash.alerts')}</h3><button class="link-btn" onclick="App.go('inventory')">Open inventory →</button></div>
          ${alerts.length ? `<ul class="list">${alerts.slice(0, 6).map(g => `<li class="list-row"><span class="dot ${Stock.state(g)}"></span>
            <div class="grow"><b>${Utils.esc(g.ingredient_name)}</b><br><small class="muted">${Utils.qty(g.quantity)} ${Utils.esc(g.unit)} left · reorder at ${Utils.qty(g.reorder_level)}${g.item_id ? ' · ' + Utils.esc((Utils.item(g.item_id) || {}).name || '') : ''}</small></div>${Stock.stateBadge(g)}</li>`).join('')}</ul>`
          : '<p class="muted pad">All ingredients are well stocked. ✅</p>'}</div>
      </div>
      <div class="two-col-grid">
        <div class="card"><div class="card-head"><h3>${t('dash.recent')}</h3>${Auth.canPage('versions') ? `<button class="link-btn" onclick="App.go('versions')">All versions →</button>` : ''}</div>
          <ul class="list">${recent.map(v => `<li class="list-row"><span class="ver-pill">v${v.version_number}</span>
            <div class="grow"><b>${Utils.esc(v.changes[0].text)}</b>${v.changes.length > 1 ? ` <small class="muted">+${v.changes.length - 1} more</small>` : ''}<br><small class="muted">${Utils.fmtDateTime(v.created_date)} · ${Utils.esc(v.created_by)}</small></div></li>`).join('')}</ul></div>
        <div class="card"><div class="card-head"><h3>${t('dash.catstats')}</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Category</th><th>Items</th><th>Available</th><th>Orders (30d)</th></tr></thead><tbody>
          ${a30.cats.map(c => { const av = db.items.filter(i => i.category_id === c.cat.id && (i.status === 'available' || i.status === 'new')).length;
            return `<tr><td>${Utils.esc(c.cat.icon)} ${Utils.esc(c.cat.name)}</td><td>${c.items}</td><td>${av}/${c.items}</td><td>${Utils.num(c.orders)}</td></tr>`; }).join('')}</tbody></table></div></div>
      </div>`;

    Charts.render('d-trend', {
      type: 'line',
      data: { labels: a14.labels, datasets: [{ label: `Revenue (${CURRENCY})`, data: a14.revenueByDay, borderColor: Charts.palette[0], backgroundColor: 'rgba(225,29,72,.12)', fill: true, tension: .35 }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
    Charts.render('d-cat', {
      type: 'bar',
      data: { labels: a30.cats.map(c => c.cat.name), datasets: [{ label: 'Items', data: a30.cats.map(c => c.items), backgroundColor: Charts.palette[0], borderRadius: 6 }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
  }
};

/* ==========================================================================
   Settings (Admin only): restaurant details, users, backup/restore, reset
   ========================================================================== */
const Settings = {
  render() {
    const s = Store.db.settings;
    document.getElementById('page-content').innerHTML = `
      <div class="page-head"><div><h2>Settings &amp; Users</h2><p class="muted">Restaurant details, user accounts and data tools.</p></div></div>
      <div class="two-col-grid">
        <div class="card pad-card"><h3>Restaurant details</h3>
          <form id="settings-form" onsubmit="Settings.save(event)" novalidate>
            ${UI.field('Restaurant name', 'restaurant_name', `<input id="restaurant_name" name="restaurant_name" class="input" maxlength="40" value="${Utils.esc(s.restaurant_name)}">`)}
            ${UI.field('Tagline', 'tagline', `<input id="tagline" name="tagline" class="input" maxlength="80" value="${Utils.esc(s.tagline)}">`, 'Shown on the digital menu and in printed menus.')}
            <button class="btn btn-primary" type="submit">Save details</button></form></div>
        <div class="card pad-card"><h3>Data tools</h3>
          <p class="muted">All MenuPro data is stored in this browser (localStorage). Download a backup to keep it safe or move it to another computer.</p>
          <div class="btn-stack">
            <button class="btn btn-outline" onclick="Settings.exportBackup()">${icon('download')} Download backup (JSON)</button>
            <label class="btn btn-outline">${icon('upload')} Restore from backup<input type="file" accept=".json,application/json" hidden onchange="Settings.importBackup(this)"></label>
            <button class="btn btn-danger" onclick="Settings.confirmReset()">${icon('trash')} Reset to sample data</button></div></div>
      </div>
      <div class="card pad-card"><div class="card-head"><h3>User accounts</h3><button class="btn btn-primary btn-sm" onclick="Users.openForm()">${icon('plus', 15)} Add user</button></div>
        <div id="users-table">${Users.html()}</div>
        <div class="notice">${icon('alert')}<div><b>Demo authentication only.</b> Logins are checked in the browser and passwords are stored as plain text in localStorage. This is NOT secure and must never be used for real accounts. A production system needs a server, hashed passwords and secure sessions.</div></div></div>`;
  },
  save(e) {
    e.preventDefault();
    const f = e.target, name = f.elements.restaurant_name.value.trim(), tagline = f.elements.tagline.value.trim();
    if (!UI.setErrors(f, name.length < 2 ? { restaurant_name: 'Enter the restaurant name.' } : {})) return;
    Store.db.settings.restaurant_name = name; Store.db.settings.tagline = tagline;
    Store.save(); UI.toast('Restaurant details saved.');
  },
  exportBackup() {
    UI.download(`menupro-backup-${Utils.today()}.json`, JSON.stringify(Store.db, null, 2), 'application/json');
    UI.toast('Backup downloaded.');
  },
  importBackup(input) {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        const need = ['categories', 'items', 'inventory', 'pricing', 'versions', 'analytics', 'users', 'tags', 'settings', 'counters'];
        if (!d || need.some(k => !(k in d)) || !Array.isArray(d.items) || !Array.isArray(d.users) || !d.users.some(u => u.role === 'admin')) throw new Error('This file is not a valid MenuPro backup.');
        if (!Array.isArray(d.inventory_log)) d.inventory_log = [];
        UI.confirm({
          title: 'Restore backup', danger: true, confirmText: 'Replace my data',
          message: `Replace ALL current data with the backup? It contains ${d.items.length} items and ${d.users.length} users.`,
          onConfirm: () => {
            Store.db = d; Store.save();
            const me = d.users.find(u => u.id === Auth.user.id);
            if (!me) { Auth.logout(); return; }
            Auth.user = me; UI.closeModal(); App.buildChrome(); App.route(); UI.toast('Backup restored.');
          }
        });
      } catch (err) { UI.toast(err.message || 'Could not read that file.', 'error'); }
      input.value = '';
    };
    reader.readAsText(file);
  },
  confirmReset() {
    UI.confirm({
      title: 'Reset to sample data', danger: true, confirmText: 'Reset everything',
      message: 'This deletes all your changes (menu, inventory, offers, versions, users) and restores the original sample data. You will be signed out.',
      onConfirm: () => { Store.reset(); localStorage.removeItem('menupro_seen_notifs'); UI.closeModal(); Auth.logout(); UI.toast('Sample data restored.', 'info'); }
    });
  }
};

document.addEventListener('DOMContentLoaded', App.init);
