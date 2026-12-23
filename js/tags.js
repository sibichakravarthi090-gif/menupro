/* ==========================================================================
   tags.js  —  Dietary tag management (add, edit, delete, usage)
   Tags are assigned to menu items in the Menu Item form (multi-select).
   ========================================================================== */

const Tags = {
  SWATCHES: ['#16A34A', '#15803D', '#CA8A04', '#B45309', '#DC2626', '#E11D48', '#2563EB', '#7C3AED', '#0D9488', '#64748B'],

  render() {
    const canWrite = Auth.can('tag.write');
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Dietary Tags</h2><p class="muted">Tags help guests find dishes that suit their diet. Assign tags when you add or edit a menu item.</p></div>
        <div class="head-actions">${canWrite ? `<button class="btn btn-primary" onclick="Tags.openForm()">${icon('plus')} Add tag</button>` : ''}</div>
      </div>
      <div id="tag-list"></div>`;
    Tags.renderList();
  },
  renderList() {
    const el = document.getElementById('tag-list');
    if (!el) return;
    const canWrite = Auth.can('tag.write');
    if (!Store.db.tags.length) { el.innerHTML = UI.emptyState('No tags yet. Add your first dietary tag.', 'tags'); return; }
    el.innerHTML = `<div class="card-grid tag-grid">${Store.db.tags.map(tg => {
      const count = Store.db.items.filter(i => i.dietary_tags.includes(tg.id)).length;
      return `<div class="card tag-card" style="--chip:${Utils.esc(tg.color)}">
        <div class="tag-top"><span class="tag-icon">${Utils.esc(tg.icon)}</span><div><h3>${Utils.esc(tg.name)}</h3><small class="muted">${Utils.esc(tg.id)}</small></div></div>
        <p class="tag-preview">${Utils.tagChip(tg)}</p>
        <div class="cat-meta"><span class="badge s-new">${count} item${count === 1 ? '' : 's'}</span>
          <button class="link-btn" onclick="App.go('items',{tag:'${tg.id}'})">View items →</button></div>
        ${canWrite ? `<div class="card-actions">
          <button class="icon-btn" title="Edit" onclick="Tags.openForm('${tg.id}')">${icon('edit')}</button>
          <button class="icon-btn danger" title="Delete" onclick="Tags.remove('${tg.id}')">${icon('trash')}</button></div>` : ''}
      </div>`;
    }).join('')}</div>`;
  },

  openForm(id) {
    const tg = id ? Utils.tag(id) : null;
    UI.modal({
      title: tg ? 'Edit tag' : 'Add tag', size: 'sm',
      body: `<form id="tag-form" onsubmit="Tags.save(event)" novalidate class="form-grid">
        <input type="hidden" name="id" value="${tg ? tg.id : ''}">
        ${UI.field('Tag name *', 'name', `<input id="name" name="name" class="input" maxlength="30" value="${Utils.esc(tg ? tg.name : '')}" placeholder="e.g. Nut-Free">`)}
        ${UI.field('Icon (emoji)', 'icon', `<input id="icon" name="icon" class="input icon-input" maxlength="4" value="${Utils.esc(tg ? tg.icon : '🍴')}">`)}
        ${UI.field('Colour', 'color', `<input id="color" name="color" type="color" class="input color-input" value="${Utils.esc(tg ? tg.color : '#16A34A')}">
          <div class="emoji-row">${Tags.SWATCHES.map(c => `<button type="button" class="swatch" style="background:${c}" title="${c}" onclick="document.getElementById('color').value='${c}'"></button>`).join('')}</div>`)}
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button>
               <button class="btn btn-primary" type="submit" form="tag-form">${tg ? 'Save changes' : 'Add tag'}</button>`
    });
  },
  save(e) {
    e.preventDefault();
    const f = e.target;
    const id = f.elements.id.value, name = f.elements.name.value.trim();
    const iconVal = f.elements.icon.value.trim() || '🍴', color = f.elements.color.value || '#16A34A';
    const errors = {};
    if (name.length < 2) errors.name = 'Name must be at least 2 characters.';
    else if (Store.db.tags.some(t => t.id !== id && t.name.toLowerCase() === name.toLowerCase())) errors.name = 'A tag with this name already exists.';
    if (!/^#[0-9a-f]{6}$/i.test(color)) errors.color = 'Choose a valid colour.';
    if (!UI.setErrors(f, errors)) return;
    let change;
    if (id) {
      const tg = Utils.tag(id);
      change = { type: 'tag', text: `Edited tag "${tg.name}"` + (tg.name !== name ? ` (renamed to "${name}")` : '') };
      Object.assign(tg, { name, icon: iconVal, color });
    } else {
      Store.db.tags.push({ id: Store.nextId('TAG'), name, icon: iconVal, color });
      change = { type: 'tag', text: `Added dietary tag "${name}"` };
    }
    Versions.commit([change]);
    UI.closeModal(); Tags.renderList(); UI.toast(id ? 'Tag updated.' : 'Tag added.');
  },

  remove(id) {
    const tg = Utils.tag(id);
    if (!tg) return;
    const count = Store.db.items.filter(i => i.dietary_tags.includes(id)).length;
    UI.confirm({
      title: 'Delete tag', danger: true, confirmText: 'Delete tag',
      message: count
        ? `<b>${Utils.esc(tg.name)}</b> is used by ${count} menu item(s). Deleting it removes the tag from those items.`
        : `Delete the tag <b>${Utils.esc(tg.name)}</b>?`,
      onConfirm: () => {
        Store.db.items.forEach(i => {
          if (i.dietary_tags.includes(id)) { i.dietary_tags = i.dietary_tags.filter(x => x !== id); i.updated_at = Utils.nowIso(); }
        });
        Store.db.tags = Store.db.tags.filter(t => t.id !== id);
        Versions.commit([{ type: 'tag', text: `Deleted dietary tag "${tg.name}"` + (count ? ` (removed from ${count} item(s))` : '') }]);
        UI.closeModal(); Tags.renderList(); UI.toast('Tag deleted.');
      }
    });
  }
};
