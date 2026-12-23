// End-to-end tests for MenuPro, run in real Chrome via puppeteer-core.
// Usage (from the tests folder):  npm install   then   node e2e.js .. ./output
// Set CHROME_PATH if Chrome is not at /usr/bin/google-chrome.
// Passes the project folder (..) and a folder for screenshots + results.json
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(process.argv[2]);
const URL = 'file://' + ROOT + '/index.html';
const MENU = 'file://' + ROOT + '/menu.html';
const SHOTS = process.argv[3] || './output';
require('fs').mkdirSync(SHOTS, { recursive: true });

const results = [];
const ok = (group, name, cond, detail = '') => { results.push({ group, name, pass: !!cond, detail: String(detail) }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });
  // block external network (fonts / photos) so tests are fast and the image-fallback path is exercised
  await page.setRequestInterception(true);
  page.on('request', r => r.url().startsWith('file://') ? r.continue() : r.abort());
  await page.setViewport({ width: 1366, height: 850 });

  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const go = async (hash) => { await ev(h => { location.hash = h; }, hash); await sleep(250); };
  const submit = async (formSel) => { await ev(s => { const f = document.querySelector(s); f.requestSubmit(); }, formSel); await sleep(200); };
  const setVal = (sel, v) => ev((s, v) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, sel, v);
  const login = async (u, p) => { await ev(() => { Auth.logout(); }); await setVal('#login-username', u); await setVal('#login-password', p); await submit('#login-form'); await sleep(300); };
  const confirmOk = async () => { await ev(() => document.getElementById('confirm-ok').click()); await sleep(200); };

  await page.goto(URL); await sleep(500);

  /* ---------- 1. Login / logout ---------- */
  ok('1 Login', 'login screen shown when logged out', await ev(() => !document.getElementById('auth-screen').classList.contains('hidden')));
  await setVal('#login-username', 'admin'); await setVal('#login-password', 'wrong'); await submit('#login-form');
  ok('1 Login', 'wrong password rejected with message', await ev(() => document.getElementById('login-msg').textContent.includes('Incorrect')));
  ok('1 Login', 'app stays hidden after wrong password', await ev(() => document.getElementById('app').classList.contains('hidden')));
  await setVal('#login-password', 'Admin@123'); await submit('#login-form'); await sleep(400);
  ok('1 Login', 'admin login succeeds, app visible', await ev(() => !document.getElementById('app').classList.contains('hidden') && Auth.user.role === 'admin'));
  ok('1 Login', 'admin sees all 10 nav pages', await ev(() => document.querySelectorAll('#nav .nav-link:not(.nav-external)').length === 10), await ev(() => document.querySelectorAll('#nav .nav-link').length));
  await page.reload(); await sleep(500);
  ok('1 Login', 'session survives page refresh', await ev(() => Auth.user && Auth.user.username === 'admin'));
  await ev(() => Auth.logout()); await sleep(200);
  ok('1 Login', 'logout shows login screen + clears session', await ev(() => !document.getElementById('auth-screen').classList.contains('hidden') && !localStorage.getItem('menupro_session')));
  // registration
  await ev(() => Auth.switchTab('register'));
  await setVal('#reg-name', 'Test Person'); await setVal('#reg-username', 'admin'); await setVal('#reg-password', 'abc'); await setVal('#reg-confirm', 'x'); await setVal('#reg-role', 'staff');
  await submit('#register-form');
  const regErrs = await ev(() => [...document.querySelectorAll('#register-form [data-err]')].map(e => e.textContent).filter(Boolean));
  ok('1 Login', 'registration validation catches taken username / weak password / mismatch', regErrs.length >= 3, regErrs.join(' | '));
  await setVal('#reg-username', 'newstaff1'); await setVal('#reg-password', 'Passw0rd99'); await setVal('#reg-confirm', 'Passw0rd99'); await submit('#register-form');
  ok('1 Login', 'valid registration creates a user', await ev(() => Store.db.users.some(u => u.username === 'newstaff1' && u.role === 'staff')));
  await login('newstaff1', 'Passw0rd99');
  ok('1 Login', 'newly registered user can log in', await ev(() => Auth.user && Auth.user.username === 'newstaff1'));
  await ev(() => { document.getElementById('register-form'); });
  // admin role cannot be self-registered
  await ev(() => Auth.logout()); await ev(() => Auth.switchTab('register'));
  await ev(() => { const s = document.getElementById('reg-role'); s.innerHTML += '<option value="admin">Admin</option>'; });
  await setVal('#reg-name', 'Sneaky'); await setVal('#reg-username', 'sneaky'); await setVal('#reg-password', 'Passw0rd99'); await setVal('#reg-confirm', 'Passw0rd99'); await setVal('#reg-role', 'admin'); await submit('#register-form');
  ok('1 Login', 'self-registration as admin is blocked', await ev(() => !Store.db.users.some(u => u.username === 'sneaky')));

  /* ---------- Role permissions ---------- */
  await login('staff', 'Staff@123');
  const staffNav = await ev(() => [...document.querySelectorAll('#nav .nav-link:not(.nav-external)')].map(a => a.id.replace('nav-', '')));
  ok('Roles', 'staff nav = dashboard, items, inventory only', JSON.stringify(staffNav.sort()) === JSON.stringify(['dashboard', 'inventory', 'items']), staffNav.join(','));
  await go('settings');
  ok('Roles', 'staff blocked from #settings via URL', await ev(() => App.page === 'dashboard'));
  await go('items');
  ok('Roles', 'staff has no Add/Delete item buttons but can change status', await ev(() => !document.querySelector('.head-actions .btn-primary') && !document.querySelector('.icon-btn.danger') && !!document.querySelector('.status-select')));
  await login('manager', 'Manager@123');
  const mgrNav = await ev(() => [...document.querySelectorAll('#nav .nav-link:not(.nav-external)')].map(a => a.id.replace('nav-', '')));
  ok('Roles', 'manager nav has 9 pages (no settings)', mgrNav.length === 9 && !mgrNav.includes('settings'), mgrNav.join(','));
  await login('admin', 'Admin@123');

  /* ---------- 2-4 Categories ---------- */
  await go('categories');
  ok('2 Categories', '8 default categories rendered as cards', await ev(() => document.querySelectorAll('.cat-card').length === 8));
  await ev(() => Categories.openForm());
  await setVal('#cat-form [name=name]', 'Sandwiches'); await setVal('#cat-form [name=description]', 'Toasted and grilled sandwiches.'); await setVal('#cat-form [name=icon]', '🥪'); await setVal('#cat-form [name=display_order]', '3');
  await submit('#cat-form');
  const sand = await ev(() => Store.db.categories.find(c => c.name === 'Sandwiches'));
  ok('2 Categories', 'add category works with unique ID', sand && /^CAT-\d{3}$/.test(sand.id), sand && sand.id);
  ok('2 Categories', 'new category placed at display order 3 and orders renumbered 1..9', await ev(() => { const o = Utils.sortedCategories().map(c => c.display_order); return Utils.sortedCategories()[2].name === 'Sandwiches' && o.join() === '1,2,3,4,5,6,7,8,9'; }));
  await ev(() => Categories.openForm());
  await setVal('#cat-form [name=name]', 'appetizers'); await submit('#cat-form');
  ok('2 Categories', 'duplicate category name rejected (case-insensitive)', await ev(() => document.querySelector('#cat-form [data-err=name]').textContent.length > 0));
  await ev(() => UI.closeModal());
  await ev((id) => Categories.openForm(id), sand.id);
  await setVal('#cat-form [name=name]', 'Sandwiches & Wraps'); await submit('#cat-form');
  ok('3 Categories', 'edit category renames it', await ev(() => Store.db.categories.some(c => c.name === 'Sandwiches & Wraps')));
  await setVal('#cat-search', 'wraps').catch(() => { });
  await ev(() => Categories.onSearch('wraps'));
  ok('2 Categories', 'search filters category list', await ev(() => document.querySelectorAll('.cat-card').length === 1));
  await ev(() => Categories.onSearch(''));
  await ev((id) => Categories.view(id), sand.id);
  ok('2 Categories', 'view details modal shows category', await ev(() => document.querySelector('.modal-head h3').textContent.includes('Sandwiches')));
  await ev(() => UI.closeModal());
  await ev((id) => Categories.move(id, -1), sand.id);
  ok('2 Categories', 'move up changes display order', await ev(() => Utils.sortedCategories()[1].name === 'Sandwiches & Wraps'));
  // delete category with items -> items moved
  const burgersId = await ev(() => Store.db.categories.find(c => c.name === 'Burgers').id);
  const burgerCount = await ev(id => Store.db.items.filter(i => i.category_id === id).length, burgersId);
  await ev(id => Categories.remove(id), burgersId);
  await ev(() => { document.getElementById('move-to').value = Store.db.categories.find(c => c.name === 'Specials').id; });
  await confirmOk();
  ok('4 Categories', 'delete category moves its items to chosen category (no orphans)', await ev((n) => {
    const ids = new Set(Store.db.categories.map(c => c.id));
    const sp = Store.db.categories.find(c => c.name === 'Specials').id;
    return !Store.db.categories.some(c => c.name === 'Burgers') && Store.db.items.every(i => ids.has(i.category_id)) && Store.db.items.filter(i => i.category_id === sp).length >= n;
  }, burgerCount));
  ok('4 Categories', 'display orders renumbered after delete', await ev(() => Utils.sortedCategories().map(c => c.display_order).join() === '1,2,3,4,5,6,7,8'));
  // delete empty category
  await ev(id => Categories.remove(id), sand.id); await confirmOk();
  ok('4 Categories', 'delete empty category works', await ev(() => !Store.db.categories.some(c => c.name.startsWith('Sandwiches'))));

  /* ---------- 5-8 Menu items ---------- */
  await go('items');
  const startCount = await ev(() => Store.db.items.length);
  ok('5 Items', 'item cards rendered (35 sample items)', await ev(() => document.querySelectorAll('.food-card').length === Store.db.items.length) && startCount === 35, startCount);
  await ev(() => MenuItems.openForm());
  await setVal('#item-form [name=name]', 'Test Dosa'); await setVal('#item-form [name=price]', '129.5'); await setVal('#item-form [name=description]', 'A crispy test dosa with chutney.');
  await ev(() => { const c = document.querySelector('#item-form [name=tags][value="TAG-001"]'); c.click(); const d = document.querySelector('#item-form [name=tags][value="TAG-005"]'); d.click(); });
  await setVal('#item-form [name=ingredients]', 'Rice, Lentils, Oil, Rice'); await setVal('#item-form [name=allergens]', 'None, Gluten');
  await submit('#item-form');
  const dosa = await ev(() => Store.db.items.find(i => i.name === 'Test Dosa'));
  ok('5 Items', 'add item saved with unique ID', dosa && /^ITM-\d{3}$/.test(dosa.id), dosa && dosa.id);
  ok('5 Items', 'ingredients de-duplicated + tags saved + price 129.5', dosa && dosa.ingredients.length === 3 && dosa.dietary_tags.length === 2 && dosa.price === 129.5, JSON.stringify(dosa && [dosa.ingredients, dosa.dietary_tags, dosa.price]));
  ok('5 Items', 'item with no image still gets an <img> placeholder', await ev(() => { const i = Store.db.items.find(x => x.name === 'Test Dosa'); return Utils.imgTag(i).includes('data:image/svg+xml'); }));
  await ev(() => MenuItems.openForm());
  await setVal('#item-form [name=name]', 'Bad'); await setVal('#item-form [name=price]', '-5'); await setVal('#item-form [name=description]', 'short'); await setVal('#item-form [name=image]', 'javascript:alert(1)');
  await submit('#item-form');
  const errCount = await ev(() => [...document.querySelectorAll('#item-form [data-err]')].filter(e => e.textContent).length);
  ok('5 Items', 'validation rejects bad price / short description / unsafe image URL', errCount >= 3, errCount);
  await ev(() => UI.closeModal());
  const verBefore = await ev(() => Store.db.versions.length);
  await ev(id => MenuItems.openForm(id), dosa.id);
  await setVal('#item-form [name=price]', '149'); await setVal('#item-form [name=name]', 'Masala Dosa Test'); await submit('#item-form');
  ok('6 Items', 'edit item updates name + price', await ev(id => { const i = Utils.item(id); return i.name === 'Masala Dosa Test' && i.price === 149; }, dosa.id));
  ok('6 Items', 'edit created a new version with a price-change record', await ev((b) => Store.db.versions.length === b + 1 && Store.db.versions.at(-1).changes.some(c => c.type === 'price' && c.from === 129.5 && c.to === 149), verBefore));
  await ev(id => MenuItems.view(id), dosa.id);
  ok('6 Items', 'view details modal works', await ev(() => !!document.querySelector('.detail-grid')));
  await ev(() => UI.closeModal());
  // 8 search/filter
  await ev(() => MenuItems.clearFilters());
  await ev(() => MenuItems.onFilter('q', 'paneer'));
  const paneerN = await ev(() => document.querySelectorAll('.food-card').length);
  ok('8 Search/filter', 'search "paneer" matches name/description/ingredients', paneerN >= 4, paneerN);
  await ev(() => MenuItems.clearFilters());
  await ev(() => MenuItems.onFilter('category', Store.db.categories.find(c => c.name === 'Pizzas').id));
  ok('8 Search/filter', 'category filter shows only pizzas (4)', await ev(() => document.querySelectorAll('.food-card').length === 4));
  await ev(() => MenuItems.clearFilters()); await ev(() => MenuItems.onFilter('tag', 'TAG-003'));
  ok('8 Search/filter', 'dietary tag filter (Vegan) shows only vegan items', await ev(() => { const n = document.querySelectorAll('.food-card').length; return n > 0 && n === Store.db.items.filter(i => i.dietary_tags.includes('TAG-003')).length; }));
  await ev(() => MenuItems.clearFilters()); await ev(() => MenuItems.onFilter('status', 'out'));
  ok('8 Search/filter', 'availability filter (Out of Stock)', await ev(() => document.querySelectorAll('.food-card').length === Store.db.items.filter(i => i.status === 'out').length && document.querySelectorAll('.food-card').length > 0));
  await ev(() => MenuItems.clearFilters()); await ev(() => MenuItems.onFilter('q', 'zzzzqqq'));
  ok('8 Search/filter', 'no-match shows empty state', await ev(() => !!document.querySelector('.empty')));
  await ev(() => MenuItems.clearFilters()); await ev(() => MenuItems.setView('table'));
  ok('8 Search/filter', 'table view renders rows', await ev(() => document.querySelectorAll('#item-list tbody tr').length === Store.db.items.length));
  await ev(() => MenuItems.setView('grid'));
  // image fallback
  const fb = await ev(() => { const img = document.querySelector('.food-card img'); return img.complete && img.src.startsWith('data:image/svg') ; });
  await ev(() => document.querySelectorAll('.food-card img').forEach(i => { i.loading = 'eager'; }));
  await sleep(1200);
  const fb2 = await ev(() => { const imgs = [...document.querySelectorAll('.food-card img')]; return imgs.length > 30 && imgs.every(i => i.naturalWidth > 0 && i.src.startsWith('data:image/svg')); });
  ok('5 Items', 'blocked/unreachable photos fall back to placeholder (all images render)', fb2);
  // 7 delete
  await ev(id => MenuItems.remove(id), dosa.id); await confirmOk();
  ok('7 Items', 'delete item removes it', await ev(() => !Store.db.items.some(i => i.name === 'Masala Dosa Test')));
  ok('7 Items', 'delete item records a version', await ev(() => Store.db.versions.at(-1).changes[0].text.startsWith('Deleted menu item')));

  /* ---------- Dashboard ---------- */
  await go('dashboard');
  const dashNums = await ev(() => [...document.querySelectorAll('.stat-grid .stat-num')].map(e => e.textContent));
  ok('Dashboard', 'dashboard stat cards match data', await ev(() => {
    const n = [...document.querySelectorAll('.stat-grid.six .stat-num')].map(e => +e.textContent);
    const c = s => Store.db.items.filter(i => i.status === s).length;
    return n[0] === Store.db.items.length && n[1] === Store.db.categories.length && n[3] === c('limited') && n[4] === c('out');
  }), dashNums.join(','));
  ok('Dashboard', 'dashboard charts drawn (2 canvases with Chart instances)', await ev(() => Object.keys(Charts.inst).length === 2 && Object.values(Charts.inst).every(c => c.data.datasets[0].data.length > 0)));
  const before = await ev(() => Store.db.items.filter(i => i.status === 'out').length);
  await ev(() => { const i = Store.db.items.find(x => x.status === 'available'); MenuItems.setStatus(i.id, 'out'); });
  await ev(() => App.route());
  ok('Dashboard', 'stats update after changing an item to Out of Stock', await ev((b) => +document.querySelectorAll('.stat-grid.six .stat-num')[4].textContent === b + 1, before));

  /* ---------- 9 Digital menu ---------- */
  await page.goto(MENU); await sleep(600);
  ok('9 Digital menu', 'menu page renders restaurant name + items by category', await ev(() => document.getElementById('m-name').textContent === 'Rosewood Kitchen' && document.querySelectorAll('.m-section').length >= 8 && document.querySelectorAll('.m-card').length > 30));
  ok('9 Digital menu', "Today's Specials section + chef's special badges shown", await ev(() => !!document.querySelector('.specials') && document.querySelectorAll('.m-chef').length > 0));
  ok('9 Digital menu', 'discount shows original + offer price + % OFF', await ev(() => !!document.querySelector('.m-off') && !!document.querySelector('.m-card .price-old')));
  ok('9 Digital menu', 'sold-out dish is dimmed and cannot be added', await ev(() => { const c = document.querySelector('.m-card.is-out'); return !!c && c.querySelector('button.btn-primary').disabled; }));
  await ev(() => DigitalMenu.onSearch('biryani'));
  ok('9 Digital menu', 'menu search works', await ev(() => document.querySelectorAll('.m-card').length === 1));
  await ev(() => { DigitalMenu.onSearch(''); DigitalMenu.onCat(Store.db.categories.find(c => c.name === 'Desserts').id); });
  ok('9 Digital menu', 'category filter works', await ev(() => document.querySelectorAll('.m-card').length === 4));
  await ev(() => { DigitalMenu.onCat(''); DigitalMenu.onTag('TAG-003'); });
  ok('9 Digital menu', 'dietary filter works', await ev(() => document.querySelectorAll('.m-card').length === Store.db.items.filter(i => i.dietary_tags.includes('TAG-003')).length));
  await ev(() => DigitalMenu.onTag(''));
  const viewsBefore = await ev(() => Utils.sumStats().views);
  await ev(() => DigitalMenu.openItem('ITM-002'));
  ok('9 Digital menu', 'opening a dish shows details + recommendations and records a view', await ev((vb) => !!document.querySelector('.rec-row') && Utils.sumStats().views === vb + 1, viewsBefore));
  await ev(() => UI.closeModal());
  // order -> analytics + inventory
  const orderBefore = await ev(() => ({ o: Utils.sumStats().orders, q: Store.db.inventory.find(g => g.item_id === 'ITM-002').quantity }));
  await ev(() => { DigitalMenu.add('ITM-002'); DigitalMenu.add('ITM-002'); });
  ok('9 Digital menu', 'cart button appears with count', await ev(() => !document.getElementById('cart-fab').classList.contains('hidden') && document.getElementById('cart-fab').textContent.includes('2')));
  await ev(() => { DigitalMenu.openCart(); DigitalMenu.placeOrder(); }); await sleep(200);
  const orderAfter = await ev(() => ({ o: Utils.sumStats().orders, q: Store.db.inventory.find(g => g.item_id === 'ITM-002').quantity }));
  ok('9 Digital menu', 'demo order adds to analytics orders (+2)', orderAfter.o === orderBefore.o + 2, JSON.stringify([orderBefore, orderAfter]));
  ok('9 Digital menu', 'demo order reduces ingredient stock (0.15kg x 2 = 0.3kg)', Math.abs((orderBefore.q - orderAfter.q) - 0.3) < 1e-9, orderBefore.q + '→' + orderAfter.q);
  await page.screenshot({ path: SHOTS + '/menu-desktop.png' });

  /* ---------- Back to admin ---------- */
  await page.goto(URL); await sleep(500);
  ok('Session', 'admin still logged in after navigating between pages', await ev(() => !!Auth.user));
  // reset admin item I flipped to 'out' not needed.

  /* ---------- 10 Tags ---------- */
  await go('tags');
  ok('10 Tags', '7 default tags shown', await ev(() => document.querySelectorAll('.tag-card').length === 7));
  await ev(() => Tags.openForm());
  await setVal('#tag-form [name=name]', 'Nut-Free'); await setVal('#tag-form [name=icon]', '🥜'); await setVal('#tag-form [name=color]', '#7c3aed'); await submit('#tag-form');
  const nf = await ev(() => Store.db.tags.find(t => t.name === 'Nut-Free'));
  ok('10 Tags', 'add tag works', !!nf && /^TAG-\d{3}$/.test(nf.id), nf && nf.id);
  await ev((id) => Tags.openForm(id), nf.id); await setVal('#tag-form [name=name]', 'Nut Free'); await submit('#tag-form');
  ok('10 Tags', 'edit tag works', await ev(() => Store.db.tags.some(t => t.name === 'Nut Free')));
  // assign multiple tags to an item
  await ev(() => { const i = Store.db.items[0]; MenuItems.openForm(i.id); });
  await ev((id) => { document.querySelector(`#item-form [name=tags][value="${id}"]`).click(); }, nf.id);
  await submit('#item-form');
  const first = await ev(() => Store.db.items[0]);
  ok('10 Tags', 'assign multiple tags (new tag added alongside existing)', first.dietary_tags.length >= 4 && first.dietary_tags.includes(nf.id), first.dietary_tags.join());
  await ev((id) => Tags.remove(id), nf.id); await confirmOk();
  ok('10 Tags', 'delete tag removes it from items too (no dangling refs)', await ev((id) => !Store.db.tags.some(t => t.id === id) && !Store.db.items.some(i => i.dietary_tags.includes(id)), nf.id));

  /* ---------- 11 Pricing ---------- */
  await go('pricing');
  ok('11 Pricing', 'offers table + price table render', await ev(() => document.querySelectorAll('#offer-table tbody tr').length >= 5 && document.querySelectorAll('#price-table tbody tr').length === Store.db.items.length));
  const marg = await ev(() => Store.db.items.find(i => i.name === 'Margherita Classic'));
  ok('11 Pricing', 'seeded 20% offer on ₹349 = ₹279.2 (correct math)', await ev(() => { const o = Store.db.pricing.find(p => p.title === 'Weekend Pizza Offer'); return o.special_price === 279.2; }));
  ok('11 Pricing', 'effectivePrice uses live offer', await ev(() => { const p = Utils.effectivePrice(Utils.item(Store.db.items.find(i => i.name === 'Margherita Classic').id)); return p.discounted && p.price === 279.2 && p.original === 349 && p.percent === 20; }));
  ok('11 Pricing', 'expired offer (Festival Sweet) does not discount', await ev(() => !Utils.effectivePrice(Store.db.items.find(i => i.name === 'Gulab Jamun (2 pcs)')).discounted));
  ok('11 Pricing', 'inactive offer (Caesar) does not discount', await ev(() => !Utils.effectivePrice(Store.db.items.find(i => i.name === 'Classic Caesar Salad')).discounted));
  ok('11 Pricing', 'scheduled (future) offer does not discount yet', await ev(() => !Utils.effectivePrice(Store.db.items.find(i => i.name === 'Cold Coffee Frappe')).discounted));
  // edit base price -> % offer recalculates
  await ev(id => Pricing.openPriceForm(id), marg.id); await setVal('#price-form [name=price]', '400'); await submit('#price-form');
  ok('11 Pricing', 'changing base price recalculates % offer (400 → 320)', await ev(() => { const o = Store.db.pricing.find(p => p.title === 'Weekend Pizza Offer'); return o.special_price === 320 && o.price === 400; }));
  ok('11 Pricing', 'price change logged in versions', await ev(() => Versions.priceLog().some(x => x.change.to === 400 && x.change.from === 349)));
  // create offer
  const today = await ev(() => Utils.today());
  const dal = await ev(() => Store.db.items.find(i => i.name === 'Dal Makhani'));
  await ev(() => Pricing.openOfferForm());
  await setVal('#offer-form [name=title]', 'Dal Deal'); await setVal('#offer-form [name=item_id]', dal.id); await setVal('#offer-form [name=discount_type]', 'amount'); await setVal('#offer-form [name=discount_value]', '39');
  const prev = await ev(() => document.getElementById('offer-preview').textContent);
  await submit('#offer-form');
  const dealOffer = await ev(() => Store.db.pricing.find(p => p.title === 'Dal Deal'));
  ok('11 Pricing', 'create ₹39-off offer: ₹289 → ₹250, live today', dealOffer && dealOffer.special_price === 250, prev);
  ok('11 Pricing', 'new offer is live and shown as discounted', await ev(() => Utils.effectivePrice(Store.db.items.find(i => i.name === 'Dal Makhani')).discounted));
  // validation: end before start; discount too large; percent>=100
  await ev(() => Pricing.openOfferForm());
  await setVal('#offer-form [name=title]', 'Bad offer'); await setVal('#offer-form [name=discount_value]', '99999'); await setVal('#offer-form [name=discount_type]', 'amount');
  await setVal('#offer-form [name=start_date]', '2026-12-30'); await setVal('#offer-form [name=end_date]', '2026-12-01'); await submit('#offer-form');
  const oErr = await ev(() => [...document.querySelectorAll('#offer-form [data-err]')].filter(e => e.textContent).length);
  ok('11 Pricing', 'offer validation: too-big discount + end-before-start rejected', oErr >= 2, oErr);
  await ev(() => UI.closeModal());
  // category-wide offer
  const cntBefore = await ev(() => Store.db.pricing.length);
  await ev(() => Pricing.openOfferForm()); await setVal('#offer-form [name=title]', 'Dessert Week'); await setVal('#offer-form [name=scope]', 'category');
  await setVal('#offer-form [name=category_id]', await ev(() => Store.db.categories.find(c => c.name === 'Desserts').id)); await setVal('#offer-form [name=discount_type]', 'percent'); await setVal('#offer-form [name=discount_value]', '10'); await submit('#offer-form');
  ok('11 Pricing', 'category-wide offer creates one offer per item (4 desserts)', await ev((b) => Store.db.pricing.length === b + 4, cntBefore));
  // toggle
  await ev(id => Pricing.toggle(id), dealOffer.id);
  ok('11 Pricing', 'deactivate offer removes discount', await ev(() => !Utils.effectivePrice(Store.db.items.find(i => i.name === 'Dal Makhani')).discounted));
  await ev(id => Pricing.toggle(id), dealOffer.id);
  ok('11 Pricing', 'reactivate offer restores discount', await ev(() => Utils.effectivePrice(Store.db.items.find(i => i.name === 'Dal Makhani')).discounted));
  await ev(id => Pricing.removeOffer(id), dealOffer.id); await confirmOk();
  ok('11 Pricing', 'delete offer', await ev(() => !Store.db.pricing.some(p => p.title === 'Dal Deal')));

  /* ---------- 12-13 Inventory ---------- */
  await go('inventory');
  ok('12 Inventory', 'inventory table + stats render', await ev(() => document.querySelectorAll('#inv-table tbody tr').length === Store.db.inventory.length));
  const c0 = await ev(() => Inventory.counts());
  ok('13 Low stock', 'seed data has low and out-of-stock ingredients', c0.low >= 3 && c0.out >= 1, JSON.stringify(c0));
  // restock out-of-stock chicken for BBQ pizza
  const chick = await ev(() => Store.db.inventory.find(g => g.ingredient_name === 'Chicken (pizza topping)'));
  const bbq = await ev(() => Store.db.items.find(i => i.name === 'BBQ Chicken Pizza'));
  ok('13 Low stock', 'BBQ pizza is Out of Stock because ingredient is 0', bbq.status === 'out');
  await ev(id => Inventory.openAdjust(id), chick.id); await setVal('#adj-form [name=mode]', 'restock'); await setVal('#adj-form [name=amount]', '10'); await submit('#adj-form');
  ok('12 Inventory', 'restock +10kg updates quantity', await ev(id => Store.db.inventory.find(g => g.id === id).quantity === 10, chick.id));
  ok('13 Low stock', 'item auto-returns to Available when ingredient restocked', await ev(id => Utils.item(id).status === 'available', bbq.id));
  ok('13 Low stock', 'alerts count dropped (out → ok)', await ev((o) => Inventory.counts().out === o - 1, c0.out));
  // usage
  await ev(id => Inventory.openAdjust(id), chick.id); await setVal('#adj-form [name=mode]', 'usage'); await setVal('#adj-form [name=amount]', '8.5'); await submit('#adj-form');
  ok('12 Inventory', 'record usage -8.5 → 1.5 and now below reorder(2) = low', await ev(id => { const g = Store.db.inventory.find(x => x.id === id); return g.quantity === 1.5 && Stock.state(g) === 'low'; }, chick.id));
  ok('13 Low stock', 'item becomes Limited Stock automatically', await ev(id => Utils.item(id).status === 'limited', bbq.id));
  await ev(id => Inventory.openAdjust(id), chick.id); await setVal('#adj-form [name=mode]', 'usage'); await setVal('#adj-form [name=amount]', '99'); await submit('#adj-form');
  ok('12 Inventory', 'cannot use more than in stock (validation)', await ev(() => document.querySelector('#adj-form [data-err=amount]').textContent.length > 0));
  await setVal('#adj-form [name=amount]', '1.5'); await submit('#adj-form');
  ok('13 Low stock', 'using all stock → Out of Stock item + usage logged', await ev(id => Utils.item(id).status === 'out' && Store.db.inventory_log.filter(l => l.inventory_id === Store.db.inventory.find(g => g.ingredient_name === 'Chicken (pizza topping)').id && l.type === 'usage').length >= 2, bbq.id));
  ok('13 Low stock', 'notification panel lists the out-of-stock ingredient', await ev(() => App.notifications().some(n => n.text.includes('Chicken (pizza topping) is out of stock'))));
  ok('13 Low stock', 'nav badge shows inventory alert count', await ev(() => { const b = document.getElementById('nav-badge-inventory'); return !b.classList.contains('hidden') && +b.textContent === Store.db.inventory.filter(g => Stock.state(g) !== 'ok').length; }));
  // add ingredient
  await ev(() => Inventory.openForm());
  await setVal('#inv-form [name=ingredient_name]', 'Test Flour'); await setVal('#inv-form [name=quantity]', '5'); await setVal('#inv-form [name=reorder_level]', '8'); await setVal('#inv-form [name=item_id]', await ev(() => Store.db.items.find(i => i.name === 'Margherita Classic').id)); await submit('#inv-form');
  const flour = await ev(() => Store.db.inventory.find(g => g.ingredient_name === 'Test Flour'));
  ok('12 Inventory', 'add ingredient (unique ID, linked item)', flour && /^ING-\d{3}$/.test(flour.id) && flour.item_id, flour && flour.id);
  ok('13 Low stock', 'new low ingredient flags linked item Limited Stock', await ev(() => Store.db.items.find(i => i.name === 'Margherita Classic').status === 'limited'));
  await ev(id => Inventory.openForm(id), flour.id); await setVal('#inv-form [name=reorder_level]', '2'); await submit('#inv-form');
  ok('12 Inventory', 'edit reorder level → item back to Available', await ev(() => Store.db.inventory.find(g => g.ingredient_name === 'Test Flour').reorder_level === 2 && Store.db.items.find(i => i.name === 'Margherita Classic').status === 'available'));
  await ev(() => { Inventory.filters.q = 'flour'; Inventory.renderList(); });
  ok('12 Inventory', 'search inventory', await ev(() => document.querySelectorAll('#inv-table tbody tr').length === 1));
  await ev(() => { Inventory.filters.q = ''; Inventory.filters.status = 'alert'; Inventory.renderList(); });
  ok('12 Inventory', 'filter inventory by alerts', await ev(() => document.querySelectorAll('#inv-table tbody tr').length === Store.db.inventory.filter(g => Stock.state(g) !== 'ok').length));
  await ev(() => { Inventory.filters.status = ''; });
  await ev(id => Inventory.remove(id), flour.id); await confirmOk();
  ok('12 Inventory', 'delete ingredient', await ev(() => !Store.db.inventory.some(g => g.ingredient_name === 'Test Flour')));
  // staff may update stock but not add
  await login('staff', 'Staff@123'); await go('inventory');
  ok('Roles', 'staff can update stock but cannot add/edit/delete ingredients', await ev(() => !!document.querySelector('#inv-table .btn-outline') && !document.querySelector('.head-actions .btn-primary') && !document.querySelector('#inv-table .icon-btn.danger')));
  await login('admin', 'Admin@123');

  /* ---------- 14 Versions ---------- */
  await go('versions');
  const vInfo = await ev(() => ({ n: Store.db.versions.length, cur: Versions.current().version_number, rendered: document.querySelectorAll('.tl-item').length }));
  ok('14 Versions', 'timeline lists every version, numbers increase by 1', vInfo.rendered === vInfo.n && vInfo.cur === vInfo.n && await ev(() => Store.db.versions.every((v, i) => v.version_number === i + 1)), JSON.stringify(vInfo));
  ok('14 Versions', 'each version has date + author', await ev(() => Store.db.versions.every(v => v.created_date && v.created_by)));
  ok('14 Versions', 'inventory auto-status changes recorded as versions', await ev(() => Store.db.versions.some(v => v.changes.some(c => c.text.includes('automatically (inventory)')))));
  await ev(() => Versions.setTab('prices'));
  ok('14 Versions', 'price change log tab lists price changes', await ev(() => document.querySelectorAll('#versions-body tbody tr').length >= 2));
  await ev(() => Versions.setTab('history'));
  // manual snapshot + restore
  await ev(() => Versions.saveManual()); await setVal('#ver-form [name=note]', 'Before restore test'); await submit('#ver-form');
  const snapV = await ev(() => Versions.current());
  ok('14 Versions', 'manual snapshot saved with note', snapV.note === 'Before restore test' && !!snapV.snapshot);
  // modify, then restore
  const itemsBeforeRestore = await ev(() => Store.db.items.length);
  await ev(() => { MenuItems.openForm(); });
  await setVal('#item-form [name=name]', 'Temp Item X'); await setVal('#item-form [name=price]', '99'); await setVal('#item-form [name=description]', 'Temporary item for restore test.'); await submit('#item-form');
  const tempId = await ev(() => Store.db.items.find(i => i.name === 'Temp Item X').id);
  await ev(id => Versions.view(id), snapV.id);
  ok('14 Versions', 'view previous version shows diff vs current', await ev(() => document.querySelector('.modal-body').textContent.includes('Temp Item X')));
  await ev(() => UI.closeModal());
  await ev(id => Versions.doRestore(id), snapV.id);
  ok('14 Versions', 'restore previous version removes later changes', await ev((n) => Store.db.items.length === n && !Store.db.items.some(i => i.name === 'Temp Item X'), itemsBeforeRestore));
  ok('14 Versions', 'restore is itself recorded as new version', await ev(() => Versions.current().changes[0].text.startsWith('Menu restored to version')));
  ok('14 Versions', 'IDs are never reused after restore (counter kept)', await ev((tid) => { Store.nextId('ITM'); const n = Store.db.counters.ITM; return n > parseInt(tid.split('-')[1], 10); }, tempId));

  /* ---------- 15 Analytics ---------- */
  await go('analytics');
  ok('15 Analytics', 'simulated-data banner is shown', await ev(() => document.querySelector('.notice').textContent.includes('Simulated')));
  ok('15 Analytics', '4 charts created with data', await ev(() => ['ch-trend', 'ch-cat', 'ch-top', 'ch-conv'].every(id => Charts.inst[id] && Charts.inst[id].data.datasets[0].data.length > 0)));
  const a1 = await ev(() => Analytics.data(14).total);
  await ev(() => Analytics.days = 7); await go('analytics');
  const a2 = await ev(() => Analytics.data(7).total);
  ok('15 Analytics', 'date range changes totals (14d > 7d)', a1.orders > a2.orders, `${a1.orders} vs ${a2.orders}`);
  ok('15 Analytics', 'revenue = Σ orders×price consistency (sim rows)', await ev(() => Store.db.analytics.filter(r => r.simulated).slice(0, 200).every(r => Math.abs(r.revenue - Utils.round2(r.orders * Utils.item(r.item_id).price)) < 0.02)));
  const topBefore = await ev(() => Analytics.data(30).ranked[0].orders);
  await ev(() => { Track.add(Analytics.data(30).ranked[5].item.id, 0, 5000, 100); Store.save(); });
  ok('15 Analytics', 'charts/rankings update when data changes (5000 orders pushes item to #1)', await ev((tb) => Analytics.data(30).ranked[0].orders > tb, topBefore));
  await ev(() => { Analytics.days = 14; });
  ok('15 Analytics', 'least popular table renders', await ev(() => document.querySelectorAll('.two-col-grid .card')[1].querySelectorAll('tbody tr').length === 5));

  /* ---------- 16-17 Reports + export ---------- */
  await page.evaluateOnNewDocument(() => { });
  await go('reports');
  for (const type of ['items', 'categories', 'inventory', 'pricing', 'popular', 'alerts']) {
    await ev(t => Reports.setType(t), type);
    const r = await ev(() => ({ cards: document.querySelectorAll('#rep-body .stat-card').length, hasTable: !!document.querySelector('#rep-body table') || !!document.querySelector('#rep-body .empty'), rows: document.querySelectorAll('#rep-body tbody tr').length }));
    ok('16 Reports', `${type} report renders cards + table`, r.cards >= 4 && r.hasTable, JSON.stringify(r));
  }
  await ev(() => Reports.setType('items'));
  ok('16 Reports', 'item report rows = number of items', await ev(() => document.querySelectorAll('#rep-body tbody tr').length === Store.db.items.length));
  await ev(() => Reports.setType('popular'));
  const p30 = await ev(() => +document.querySelectorAll('#rep-body .stat-card .stat-num')[2].textContent);
  await ev(() => Reports.quick(7));
  const p7 = await ev(() => +document.querySelectorAll('#rep-body .stat-card .stat-num')[2].textContent);
  ok('16 Reports', 'date filter changes popular-items totals (7d < 30d)', p7 < p30, `${p7} vs ${p30}`);
  ok('16 Reports', 'stock alert report lists only non-OK ingredients', await ev(() => { Reports.setType('alerts'); return document.querySelectorAll('#rep-body tbody tr').length === Store.db.inventory.filter(g => Stock.state(g) !== 'ok').length; }));
  // CSV: capture via overriding download
  await ev(() => { window.__dl = null; UI.download = (n, c, m) => { window.__dl = { n, c, m }; }; });
  await ev(() => { Reports.setType('items'); Reports.exportCsv(); });
  const csv = await ev(() => window.__dl);
  const lines = csv.c.replace('\ufeff', '').split('\r\n');
  ok('17 Export', 'CSV export: file name, header row and one line per item', /^menupro-items-report-\d{4}-\d\d-\d\d\.csv$/.test(csv.n) && lines.length === (await ev(() => Store.db.items.length)) + 1 && lines[0].startsWith('ID,Item,Category'), csv.n + ' / ' + lines.length);
  ok('17 Export', 'CSV has UTF-8 BOM and quotes commas', csv.c.startsWith('\ufeff') && /"[^"]*,[^"]*"/.test(csv.c));
  ok('17 Export', 'CSV protects against formula injection', await ev(() => UI.csv([['a'], ['=HYPERLINK("x")'], ['+1']]).includes("'=HYPERLINK") ));
  // PDF: intercept print
  await ev(() => { window.__html = null; UI.printHtml = (t, h) => { window.__html = { t, h }; }; });
  await ev(() => { Reports.setType('pricing'); Reports.exportPdf(); });
  const pdf = await ev(() => window.__html);
  ok('17 Export', 'PDF export builds printable report HTML (title, table, note)', pdf && pdf.h.includes('<table>') && pdf.h.includes('Pricing report') && pdf.h.includes('simulated'));
  await ev(() => { MenuItems.exportMenuPdf(); });
  const mpdf = await ev(() => window.__html);
  ok('17 Export', 'menu PDF export lists categories + items, hides sold-out', mpdf && mpdf.h.includes('Rosewood Kitchen') && mpdf.h.includes('Appetizers') && !mpdf.h.includes('BBQ Chicken Pizza</b>'));
  // real printing path: confirm printHtml creates an iframe (fresh page)
  await page.reload(); await sleep(500);
  const iframeMade = await ev(() => { window.print = () => { }; UI.printHtml('t', '<h1>x</h1>'); return !!document.querySelector('iframe'); });
  ok('17 Export', 'real printHtml creates hidden print frame (browser print dialog opens in a normal browser)', iframeMade);

  /* ---------- 18 Persistence ---------- */
  const snap = await ev(() => ({ items: Store.db.items.length, cats: Store.db.categories.length, vers: Store.db.versions.length, inv: Store.db.inventory.map(g => g.quantity).join(), prices: Store.db.pricing.length, tags: Store.db.tags.length }));
  await page.reload(); await sleep(500);
  const snap2 = await ev(() => ({ items: Store.db.items.length, cats: Store.db.categories.length, vers: Store.db.versions.length, inv: Store.db.inventory.map(g => g.quantity).join(), prices: Store.db.pricing.length, tags: Store.db.tags.length }));
  ok('18 Persistence', 'all data identical after browser refresh', JSON.stringify(snap) === JSON.stringify(snap2), JSON.stringify(snap));
  ok('18 Persistence', 'data stored under localStorage key', await ev(() => !!localStorage.getItem('menupro_db_v1') && JSON.parse(localStorage.getItem('menupro_db_v1')).items.length === Store.db.items.length));
  // corrupted storage handled gracefully
  await ev(() => { localStorage.setItem('menupro_db_v1', '{broken json'); });
  await page.reload(); await sleep(500);
  ok('18 Persistence', 'corrupted localStorage → graceful fallback to sample data (no crash)', await ev(() => Store.db.items.length === 35));
  // backup/restore round trip
  await login('admin', 'Admin@123'); await go('settings');
  ok('Settings', 'settings page shows users + demo-auth warning', await ev(() => document.querySelectorAll('#users-table tbody tr').length >= 3 && document.body.textContent.includes('NOT secure')));
  await ev(() => { window.__dl = null; UI.download = (n, c) => { window.__dl = { n, c }; }; Settings.exportBackup(); });
  const bk = await ev(() => JSON.parse(window.__dl.c));
  ok('Settings', 'backup JSON contains every table', ['categories', 'items', 'inventory', 'pricing', 'versions', 'analytics', 'users', 'tags'].every(k => Array.isArray(bk[k])));
  await ev(() => { Settings.save({ preventDefault() { }, target: document.getElementById('settings-form') }); });
  await setVal('#restaurant_name', 'Test Bistro'); await submit('#settings-form');
  ok('Settings', 'restaurant name change saved', await ev(() => Store.db.settings.restaurant_name === 'Test Bistro'));
  await ev(() => Settings.confirmReset()); await confirmOk(); await sleep(300);
  ok('Settings', 'reset to sample data restores original name and logs out', await ev(() => Store.db.settings.restaurant_name === 'Rosewood Kitchen' && !Auth.user));
  await login('admin', 'Admin@123');
  // users management
  await go('settings');
  await ev(() => Users.openForm()); await setVal('#user-form [name=name]', 'Pat Chef'); await setVal('#user-form [name=username]', 'patchef'); await setVal('#user-form [name=password]', 'Secret123'); await setVal('#user-form [name=role]', 'manager'); await submit('#user-form');
  ok('Settings', 'admin can add a user with a role', await ev(() => Store.db.users.some(u => u.username === 'patchef' && u.role === 'manager')));
  ok('Settings', 'cannot delete or demote the last admin', await ev(() => { Users.changeRole('USR-001', 'staff'); return Store.db.users.find(u => u.id === 'USR-001').role === 'admin'; }));

  /* ---------- 19 Dark mode ---------- */
  await go('dashboard');
  const light = await ev(() => getComputedStyle(document.body).backgroundColor);
  await ev(() => document.getElementById('theme-btn').click()); await sleep(450);
  const dark = await ev(() => ({ bg: getComputedStyle(document.body).backgroundColor, theme: document.documentElement.dataset.theme, stored: localStorage.getItem('menupro_theme') }));
  ok('19 Dark mode', 'toggle switches theme and background colour', dark.theme === 'dark' && dark.bg !== light && dark.stored === 'dark', `${light} → ${dark.bg}`);
  ok('19 Dark mode', 'charts re-render with theme (still present)', await ev(() => Object.keys(Charts.inst).length === 2));
  await page.screenshot({ path: SHOTS + '/dashboard-dark.png' });
  await page.reload(); await sleep(500);
  ok('19 Dark mode', 'dark mode remembered after refresh', await ev(() => document.documentElement.dataset.theme === 'dark'));
  await ev(() => document.getElementById('theme-btn').click());

  /* ---------- Language + notifications + QR ---------- */
  await ev(() => App.setLang('hi')); await sleep(200);
  ok('Bonus', 'Hindi language switch translates navigation', await ev(() => document.querySelector('#nav-categories span').textContent === 'श्रेणियाँ'));
  await ev(() => App.setLang('en'));
  await ev(() => document.getElementById('notif-btn').click());
  ok('Bonus', 'notification panel opens with items', await ev(() => !document.getElementById('notif-panel').classList.contains('hidden') && document.querySelectorAll('#notif-list .notif').length > 0));
  await ev(() => App.markNotifsRead());
  ok('Bonus', 'mark all read clears badge', await ev(() => document.getElementById('notif-badge').classList.contains('hidden')));
  await ev(() => App.openQr()); await sleep(200);
  const qr = await ev(() => ({ svg: !!document.querySelector('#qr-box svg'), rects: document.querySelectorAll('#qr-box svg path, #qr-box svg rect').length, url: document.getElementById('qr-url').value }));
  ok('Bonus', 'QR code is generated for menu URL', qr.svg && qr.rects > 0 && qr.url.endsWith('menu.html'), qr.url);
  await ev(() => UI.closeModal());

  /* ---------- 20 Responsive ---------- */
  await go('dashboard');
  for (const [name, w, h] of [['tablet', 820, 1100], ['mobile', 390, 844]]) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: name === 'mobile', hasTouch: name === 'mobile' });
    await sleep(300);
    for (const pg of ['dashboard', 'items', 'inventory', 'pricing', 'analytics', 'reports']) {
      await go(pg);
      const ov = await ev(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      ok('20 Responsive', `${name} (${w}px): no horizontal page overflow on #${pg}`, ov.sw <= ov.cw + 1, `${ov.sw}>${ov.cw}`);
    }
    const sbHidden = await ev(() => document.getElementById('sidebar').getBoundingClientRect().right <= 0);
    ok('20 Responsive', `${name}: sidebar collapses off-screen with hamburger shown`, sbHidden && await ev(() => getComputedStyle(document.querySelector('.menu-toggle')).display !== 'none'));
    await ev(() => App.toggleSidebar(true)); await sleep(350);
    ok('20 Responsive', `${name}: hamburger opens sidebar`, await ev(() => document.getElementById('sidebar').getBoundingClientRect().left >= 0));
    await page.screenshot({ path: SHOTS + `/${name}-sidebar.png` });
    await ev(() => App.toggleSidebar(false));
    await go('items'); await page.screenshot({ path: SHOTS + `/${name}-items.png` });
    await page.goto(MENU); await sleep(500);
    const ovm = await ev(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    ok('20 Responsive', `${name}: digital menu has no horizontal overflow`, ovm.sw <= ovm.cw + 1, `${ovm.sw}>${ovm.cw}`);
    await page.screenshot({ path: SHOTS + `/${name}-menu.png` });
    await page.goto(URL); await sleep(500);
  }
  await page.setViewport({ width: 1366, height: 850 });
  await go('items'); await page.screenshot({ path: SHOTS + '/items-desktop.png' });
  await go('analytics'); await sleep(700); await page.screenshot({ path: SHOTS + '/analytics-desktop.png' });
  await go('dashboard'); await sleep(700); await page.screenshot({ path: SHOTS + '/dashboard-desktop.png' });

  ok('Errors', 'no uncaught JS errors / console errors during whole run', errors.length === 0, errors.slice(0, 5).join(' || '));
  await browser.close();

  const fail = results.filter(r => !r.pass);
  fs.writeFileSync(SHOTS + '/results.json', JSON.stringify(results, null, 2));
  console.log(`PASSED ${results.length - fail.length} / ${results.length}`);
  fail.forEach(f => console.log('FAIL [' + f.group + '] ' + f.name + ' :: ' + f.detail));
})().catch(e => { console.error('TEST RUNNER CRASHED', e); process.exit(1); });
