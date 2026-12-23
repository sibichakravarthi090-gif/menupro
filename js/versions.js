/* ==========================================================================
   versions.js  —  Menu version history
   Every significant change (item, category, tag, price, offer) calls
   Versions.commit([...changes]).  That:
     1. saves all data to localStorage
     2. adds a new version with a full snapshot of the menu
   A snapshot lets you view or RESTORE an older version of the menu.
   ========================================================================== */

const Versions = {
  MAX_SNAPSHOTS: 30,          // keep full snapshots for the newest 30 versions (saves browser storage)
  tab: 'history',

  /* changes = [{type:'item'|'price'|'category'|'tag'|'offer'|'system', text:'...', item_id?, from?, to?}] */
  commit(changes, note = '') {
    const db = Store.db;
    if (!changes || !changes.length) { Store.save(); return null; }
    const last = db.versions[db.versions.length - 1];
    const ver = {
      id: Store.nextId('VER'),
      version_number: (last ? last.version_number : 0) + 1,
      changes, created_date: Utils.nowIso(), created_by: Auth.who(), note,
      snapshot: JSON.parse(JSON.stringify({ categories: db.categories, items: db.items, pricing: db.pricing, tags: db.tags }))
    };
    db.versions.push(ver);
    // free up space: older versions keep their change list but lose the heavy snapshot
    db.versions.slice(0, -Versions.MAX_SNAPSHOTS).forEach(v => { v.snapshot = null; });
    Store.save();
    if (window.App && App.refreshAlerts) App.refreshAlerts();
    return ver;
  },
  current() { return Store.db.versions[Store.db.versions.length - 1]; },

  /* ---------- Page ---------- */
  render() {
    const vs = Store.db.versions;
    const priceChanges = Versions.priceLog();
    const cur = Versions.current();
    const canSave = Auth.can('version.restore');
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Menu Versions</h2><p class="muted">Every menu change is recorded here, with who made it and when.</p></div>
        <div class="head-actions">${canSave ? `<button class="btn btn-primary" onclick="Versions.saveManual()">${icon('save')} Save version snapshot</button>` : ''}</div>
      </div>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-ico">${icon('versions', 22)}</div><div><span class="stat-label">Current version</span><b class="stat-num">v${cur.version_number}</b></div></div>
        <div class="stat-card"><div class="stat-ico">${icon('history', 22)}</div><div><span class="stat-label">Total versions</span><b class="stat-num">${vs.length}</b></div></div>
        <div class="stat-card"><div class="stat-ico">${icon('pricing', 22)}</div><div><span class="stat-label">Price changes logged</span><b class="stat-num">${priceChanges.length}</b></div></div>
        <div class="stat-card"><div class="stat-ico">${icon('edit', 22)}</div><div><span class="stat-label">Last modified</span><b class="stat-num sm">${Utils.fmtDateTime(cur.created_date)}</b><small class="muted">by ${Utils.esc(cur.created_by)}</small></div></div>
      </div>
      <div class="tabs">
        <button class="tab ${Versions.tab === 'history' ? 'active' : ''}" onclick="Versions.setTab('history')">Version history</button>
        <button class="tab ${Versions.tab === 'prices' ? 'active' : ''}" onclick="Versions.setTab('prices')">Price change log</button>
      </div>
      <div id="versions-body"></div>`;
    Versions.renderBody();
  },
  setTab(tab) { Versions.tab = tab; Versions.render(); },
  renderBody() {
    const el = document.getElementById('versions-body');
    if (!el) return;
    el.innerHTML = Versions.tab === 'history' ? Versions.historyHtml() : Versions.priceHtml();
  },

  historyHtml() {
    const vs = [...Store.db.versions].reverse();
    const cur = Versions.current();
    return `<div class="timeline">${vs.map(v => {
      const shown = v.changes.slice(0, 3).map(c => `<li>${Utils.esc(c.text)}</li>`).join('');
      const more = v.changes.length > 3 ? `<li class="muted">+ ${v.changes.length - 3} more change(s)</li>` : '';
      const isCur = v.id === cur.id;
      return `<div class="tl-item">
        <div class="tl-dot ${isCur ? 'current' : ''}"></div>
        <div class="card tl-card">
          <div class="tl-top">
            <div><b class="ver-no">Version ${v.version_number}</b> ${isCur ? '<span class="badge s-available">Current</span>' : ''}
              ${v.note ? `<span class="badge s-new">${Utils.esc(v.note)}</span>` : ''}</div>
            <small class="muted">${Utils.fmtDateTime(v.created_date)} · by <b>${Utils.esc(v.created_by)}</b></small>
          </div>
          <ul class="tl-changes">${shown}${more}</ul>
          <div class="tl-actions">
            <button class="btn btn-sm btn-ghost" onclick="Versions.view('${v.id}')">${icon('eye', 15)} View</button>
            ${!isCur && Auth.can('version.restore') ? `<button class="btn btn-sm btn-outline" ${v.snapshot ? '' : 'disabled title="Snapshot archived"'} onclick="Versions.restore('${v.id}')">${icon('restore', 15)} Restore</button>` : ''}
          </div>
        </div></div>`;
    }).join('')}</div>`;
  },

  /* All price changes ever recorded (newest first) */
  priceLog() {
    const out = [];
    Store.db.versions.forEach(v => v.changes.forEach(c => {
      if (c.type === 'price') out.push({ version: v, change: c });
    }));
    return out.reverse();
  },
  priceHtml() {
    const log = Versions.priceLog();
    if (!log.length) return UI.emptyState('No price changes have been recorded yet. Edit an item price on the Pricing page to see it here.', 'pricing');
    return `<div class="card"><div class="table-wrap"><table class="table">
      <thead><tr><th>Date</th><th>Item</th><th>Old price</th><th>New price</th><th>Change</th><th>By</th><th>Version</th></tr></thead><tbody>
      ${log.map(({ version: v, change: c }) => {
        const diff = Utils.round2(c.to - c.from);
        const pct = c.from ? Utils.round2(diff / c.from * 100) : 0;
        return `<tr><td>${Utils.fmtDateTime(v.created_date)}</td><td><b>${Utils.esc(c.item_name || c.item_id)}</b></td>
          <td>${Utils.money(c.from)}</td><td>${Utils.money(c.to)}</td>
          <td><span class="${diff > 0 ? 'text-danger' : 'text-success'}">${diff > 0 ? '+' : ''}${Utils.money(diff)} (${pct > 0 ? '+' : ''}${pct}%)</span></td>
          <td>${Utils.esc(v.created_by)}</td><td>v${v.version_number}</td></tr>`;
      }).join('')}</tbody></table></div></div>`;
  },

  /* ---------- View one version ---------- */
  view(id) {
    const v = Store.db.versions.find(x => x.id === id);
    if (!v) return;
    let snapHtml = '<p class="muted">The full snapshot of this older version was archived to save browser storage. The list of changes above is still available.</p>';
    if (v.snapshot) {
      const diff = Versions.diffAgainstCurrent(v.snapshot);
      const itemsRows = [...v.snapshot.items].sort((a, b) => a.name.localeCompare(b.name)).map(i => {
        const cat = v.snapshot.categories.find(c => c.id === i.category_id);
        return `<tr><td>${Utils.esc(i.name)}</td><td>${Utils.esc(cat ? cat.name : '—')}</td><td>${Utils.money(i.price)}</td><td>${Utils.statusBadge(i.status)}</td></tr>`;
      }).join('');
      snapHtml = `
        <div class="mini-stats">
          <span><b>${v.snapshot.items.length}</b> items</span><span><b>${v.snapshot.categories.length}</b> categories</span>
          <span><b>${v.snapshot.pricing.length}</b> offers</span><span><b>${v.snapshot.tags.length}</b> tags</span>
        </div>
        <h4>Compared with the current menu</h4>
        ${diff.length ? `<ul class="tl-changes">${diff.map(d => `<li>${Utils.esc(d)}</li>`).join('')}</ul>` : '<p class="muted">Identical to the current menu.</p>'}
        <h4>Menu in this version</h4>
        <div class="table-wrap scroll-y"><table class="table"><thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Status</th></tr></thead><tbody>${itemsRows}</tbody></table></div>`;
    }
    UI.modal({
      title: `Version ${v.version_number}`, size: 'lg',
      body: `<p class="muted">${Utils.fmtDateTime(v.created_date)} · by <b>${Utils.esc(v.created_by)}</b>${v.note ? ' · ' + Utils.esc(v.note) : ''}</p>
        <h4>Changes in this version</h4>
        <ul class="tl-changes">${v.changes.map(c => `<li>${Utils.esc(c.text)}</li>`).join('')}</ul>${snapHtml}`
    });
  },
  /* Describe how a snapshot differs from the live menu (what restoring would change) */
  diffAgainstCurrent(snap) {
    const out = [];
    const cur = Store.db;
    const snapItems = new Map(snap.items.map(i => [i.id, i]));
    const curItems = new Map(cur.items.map(i => [i.id, i]));
    cur.items.forEach(i => {
      const o = snapItems.get(i.id);
      if (!o) out.push(`"${i.name}" was added later (restoring removes it)`);
      else if (o.price !== i.price) out.push(`"${i.name}" price: ${Utils.money(o.price)} then → ${Utils.money(i.price)} now`);
      else if (o.status !== i.status) out.push(`"${i.name}" status: ${Utils.STATUS[o.status].label} then → ${Utils.STATUS[i.status].label} now`);
    });
    snap.items.forEach(o => { if (!curItems.has(o.id)) out.push(`"${o.name}" existed then but has been deleted since`); });
    if (snap.categories.length !== cur.categories.length) out.push(`Categories: ${snap.categories.length} then, ${cur.categories.length} now`);
    return out.slice(0, 40);
  },

  /* ---------- Save a manual snapshot ---------- */
  saveManual() {
    UI.modal({
      title: 'Save version snapshot', size: 'sm',
      body: `<form id="ver-form" onsubmit="Versions.doSaveManual(event)" novalidate>
        ${UI.field('Note (optional)', 'note', '<input id="note" name="note" class="input" maxlength="60" placeholder="e.g. Winter menu ready">', 'Saves the menu exactly as it is now so you can restore it later.')}</form>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Cancel</button><button class="btn btn-primary" type="submit" form="ver-form">Save snapshot</button>`
    });
  },
  doSaveManual(e) {
    e.preventDefault();
    const note = e.target.elements.note.value.trim();
    Versions.commit([{ type: 'system', text: 'Manual snapshot saved' + (note ? ': ' + note : '') }], note);
    UI.closeModal(); Versions.render(); UI.toast('Version snapshot saved.');
  },

  /* ---------- Restore ---------- */
  restore(id) {
    const v = Store.db.versions.find(x => x.id === id);
    if (!v || !v.snapshot) return;
    UI.confirm({
      title: 'Restore menu version', confirmText: 'Restore this version',
      message: `Restore the menu to <b>Version ${v.version_number}</b>? Items, categories, tags and offers will go back to how they were then. Your current menu is not lost - the restore is saved as a new version, so you can go back again.`,
      onConfirm: () => Versions.doRestore(id)
    });
  },
  doRestore(id) {
    const v = Store.db.versions.find(x => x.id === id);
    if (!v || !v.snapshot) return;
    const db = Store.db;
    const snap = JSON.parse(JSON.stringify(v.snapshot));
    db.categories = snap.categories; db.items = snap.items; db.pricing = snap.pricing; db.tags = snap.tags;
    // keep relationships valid: inventory/analytics must only point to items that exist
    const ids = new Set(db.items.map(i => i.id));
    db.inventory.forEach(i => { if (i.item_id && !ids.has(i.item_id)) i.item_id = null; });
    db.analytics = db.analytics.filter(r => ids.has(r.item_id));
    // make sure counters never go backwards
    ['CAT', 'ITM', 'TAG', 'PRC'].forEach(p => {
      const key = { CAT: 'categories', ITM: 'items', TAG: 'tags', PRC: 'pricing' }[p];
      const max = Math.max(0, ...db[key].map(r => parseInt(String(r.id).split('-')[1], 10) || 0));
      if ((db.counters[p] || 0) < max) db.counters[p] = max;
    });
    Stock.syncItemStatuses();
    Versions.commit([{ type: 'system', text: `Menu restored to version ${v.version_number}` }], 'Restore');
    UI.closeModal(); Versions.render();
    UI.toast(`Menu restored to version ${v.version_number}.`);
  }
};
