/* ==========================================================================
   ui.js  —  Reusable interface helpers: toast messages, modals, confirm
   dialogs, form errors, file download, printing (PDF) and Chart.js helper.
   ========================================================================== */

const UI = {
  /* ---------- Toast (small pop-up message) ---------- */
  toast(message, type = 'success') {
    let root = document.getElementById('toast-root');
    if (!root) { root = document.createElement('div'); root.id = 'toast-root'; document.body.appendChild(root); }
    const el = document.createElement('div');
    el.className = 'toast toast-' + type;
    const ic = type === 'error' ? 'alert' : type === 'info' ? 'bell' : 'check';
    el.innerHTML = `${icon(ic)}<span>${Utils.esc(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => { el.classList.add('hide'); setTimeout(() => el.remove(), 300); }, 3200);
  },

  /* ---------- Modal ---------- */
  modal({ title, body, footer = '', size = '' }) {
    UI.closeModal();
    let root = document.getElementById('modal-root');
    if (!root) { root = document.createElement('div'); root.id = 'modal-root'; document.body.appendChild(root); }
    root.innerHTML = `
      <div class="modal-overlay" onmousedown="if(event.target===this)UI.closeModal()">
        <div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${Utils.esc(title)}">
          <div class="modal-head"><h3>${title}</h3>
            <button class="icon-btn" type="button" onclick="UI.closeModal()" aria-label="Close">${icon('x')}</button></div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
        </div>
      </div>`;
    document.body.classList.add('modal-open');
    const first = root.querySelector('input:not([type=hidden]),select,textarea');
    if (first && size !== 'lg-view') setTimeout(() => first.focus(), 50);
  },
  closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    document.body.classList.remove('modal-open');
    UI._confirmCb = null;
  },
  isModalOpen() { const r = document.getElementById('modal-root'); return !!(r && r.innerHTML.trim()); },

  /* ---------- Confirm dialog ---------- */
  _confirmCb: null,
  confirm({ title, message, confirmText = 'Confirm', danger = false, extra = '', onConfirm }) {
    UI.modal({
      title, size: 'sm',
      body: `<p class="confirm-msg">${message}</p>${extra}`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button>
               <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" id="confirm-ok" onclick="UI._doConfirm()">${Utils.esc(confirmText)}</button>`
    });
    UI._confirmCb = onConfirm;
  },
  _doConfirm() {
    const cb = UI._confirmCb;
    UI._confirmCb = null;
    if (cb) cb();
  },

  /* ---------- Form helpers ---------- */
  /* errors = { fieldName: 'message' }.  Shows messages under the matching inputs. */
  setErrors(form, errors) {
    form.querySelectorAll('[data-err]').forEach(el => { el.textContent = ''; });
    form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
    let first = null;
    Object.keys(errors).forEach(name => {
      const holder = form.querySelector(`[data-err="${name}"]`);
      if (holder) holder.textContent = errors[name];
      const input = form.elements[name];
      if (input && input.classList) { input.classList.add('invalid'); if (!first) first = input; }
    });
    if (first && first.focus) first.focus();
    return Object.keys(errors).length === 0;
  },
  field(label, name, control, hint = '') {
    return `<div class="field"><label for="${name}">${label}</label>${control}
      ${hint ? `<small class="hint">${hint}</small>` : ''}<small class="err" data-err="${name}"></small></div>`;
  },
  options(list, selected, valueKey = 'id', labelKey = 'name') {
    return list.map(o => `<option value="${Utils.esc(o[valueKey])}" ${o[valueKey] === selected ? 'selected' : ''}>${Utils.esc(o[labelKey])}</option>`).join('');
  },

  /* ---------- Files ---------- */
  download(filename, content, mime = 'text/plain') {
    const blob = new Blob([content], { type: mime + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
  /* CSV text from an array of rows (first row = headings). Adds a BOM so Excel reads ₹ correctly. */
  csv(rows) {
    const cell = v => {
      v = String(v ?? '');
      if (/^[=+\-@]/.test(v)) v = "'" + v;     // stops spreadsheet formula injection
      return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    return '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
  },
  /* "PDF export": opens the browser print dialog for a clean page - choose "Save as PDF". */
  printHtml(title, bodyHtml) {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${Utils.esc(title)}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#1f1720;margin:28px;font-size:13px}
        h1{color:#E11D48;margin:0 0 4px;font-size:24px} h2{border-bottom:2px solid #FCE7F3;padding-bottom:4px;margin:22px 0 8px;color:#BE123C;font-size:16px}
        .meta{color:#6b5b66;margin-bottom:14px}
        table{border-collapse:collapse;width:100%;margin-top:8px} th,td{border:1px solid #e9d5df;padding:6px 8px;text-align:left;vertical-align:top}
        th{background:#FCE7F3;color:#9F1239} .cards{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
        .card{border:1px solid #e9d5df;border-radius:8px;padding:8px 14px;min-width:120px} .card b{display:block;font-size:18px;color:#E11D48}
        .item{display:flex;justify-content:space-between;gap:16px;padding:6px 0;border-bottom:1px dotted #d9c3cd} .item small{color:#6b5b66;display:block}
        s{color:#999} .right{text-align:right}
      </style></head><body>${bodyHtml}</body></html>`);
    doc.close();
    setTimeout(() => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch (e) { UI.toast('Printing is not available in this browser.', 'error'); }
      setTimeout(() => frame.remove(), 2000);
    }, 300);
  },

  /* ---------- Misc ---------- */
  emptyState(text, iconName = 'search') {
    return `<div class="empty">${icon(iconName, 36)}<p>${text}</p></div>`;
  },
  debounce(fn, ms = 200) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  }
};

document.addEventListener('keydown', e => { if (e.key === 'Escape' && UI.isModalOpen()) UI.closeModal(); });

/* ==========================================================================
   Charts — thin helper around Chart.js (keeps one chart per canvas)
   ========================================================================== */
const Charts = {
  inst: {},
  palette: ['#E11D48', '#F59E0B', '#0D9488', '#6366F1', '#10B981', '#EC4899', '#F97316', '#64748B', '#0EA5E9', '#A855F7'],
  css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); },
  render(canvasId, config) {
    const el = document.getElementById(canvasId);
    if (!el) return null;
    if (typeof Chart === 'undefined') {
      el.parentElement.innerHTML = '<p class="muted">Chart library (js/vendor/chart.umd.min.js) could not be loaded.</p>';
      return null;
    }
    if (Charts.inst[canvasId]) Charts.inst[canvasId].destroy();
    Chart.defaults.color = Charts.css('--text-muted') || '#6B5B66';
    Chart.defaults.borderColor = Charts.css('--border') || '#eee';
    Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
    config.options = Object.assign({ responsive: true, maintainAspectRatio: false }, config.options || {});
    Charts.inst[canvasId] = new Chart(el, config);
    return Charts.inst[canvasId];
  },
  destroyAll() {
    Object.values(Charts.inst).forEach(c => { try { c.destroy(); } catch (e) { /* ignore */ } });
    Charts.inst = {};
  }
};
