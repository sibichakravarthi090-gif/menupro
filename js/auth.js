/* ==========================================================================
   auth.js  —  Simulated login / registration and role permissions

   !!! IMPORTANT !!!
   This is FRONTEND-ONLY authentication, made for demonstration.
   Passwords are stored as plain text in the browser and anyone can open the
   developer tools and read or change them. A real product must verify
   passwords on a secure server (hashed + salted) and use secure sessions.
   ========================================================================== */

/* What each role is allowed to DO ('*' means everything) */
const PERMISSIONS = {
  admin: ['*'],
  manager: ['item.write', 'item.delete', 'item.status', 'category.write', 'category.delete', 'tag.write',
    'price.write', 'inventory.write', 'inventory.update', 'version.restore', 'analytics.manage'],
  staff: ['item.status', 'inventory.update']
};

/* Which roles can OPEN each page */
const PAGE_ACCESS = {
  dashboard: ['admin', 'manager', 'staff'],
  categories: ['admin', 'manager'],
  items: ['admin', 'manager', 'staff'],
  versions: ['admin', 'manager'],
  pricing: ['admin', 'manager'],
  inventory: ['admin', 'manager', 'staff'],
  tags: ['admin', 'manager'],
  analytics: ['admin', 'manager'],
  reports: ['admin', 'manager'],
  settings: ['admin']
};

const Auth = {
  SESSION_KEY: 'menupro_session',
  user: null,

  /* Restore a previous login after a page refresh */
  init() {
    try {
      const saved = JSON.parse(localStorage.getItem(Auth.SESSION_KEY) || 'null');
      if (saved) {
        const u = Store.db.users.find(x => x.id === saved.id);
        if (u) Auth.user = u;
      }
    } catch (e) { Auth.user = null; }
  },
  can(permission) {
    if (!Auth.user) return false;
    const list = PERMISSIONS[Auth.user.role] || [];
    return list.includes('*') || list.includes(permission);
  },
  canPage(page) {
    return !!Auth.user && (PAGE_ACCESS[page] || []).includes(Auth.user.role);
  },
  /* Short name used for "who made the change" in the version history */
  who() { return Auth.user ? Auth.user.username : 'system'; },
  roleLabel(r) { return r ? r.charAt(0).toUpperCase() + r.slice(1) : ''; },

  /* ---------- Screens ---------- */
  showLogin() {
    document.getElementById('app').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    Auth.switchTab('login');
  },
  switchTab(tab) {
    document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');
    document.getElementById('login-msg').textContent = '';
  },
  fillDemo(username, password) {
    document.getElementById('login-username').value = username;
    document.getElementById('login-password').value = password;
  },

  /* ---------- Login ---------- */
  login(e) {
    if (e) e.preventDefault();
    const username = document.getElementById('login-username').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;
    const msg = document.getElementById('login-msg');
    if (!username || !password) { msg.textContent = 'Please enter your username and password.'; return; }
    const user = Store.db.users.find(u => u.username.toLowerCase() === username && u.password === password);
    if (!user) { msg.textContent = 'Incorrect username or password.'; return; }
    Auth.user = user;
    localStorage.setItem(Auth.SESSION_KEY, JSON.stringify({ id: user.id }));
    document.getElementById('login-form').reset();
    msg.textContent = '';
    App.start();
    UI.toast('Welcome back, ' + (user.name || user.username) + '!');
  },
  logout() {
    Auth.user = null;
    localStorage.removeItem(Auth.SESSION_KEY);
    Charts.destroyAll();
    UI.closeModal();
    history.replaceState(null, '', location.pathname);
    Auth.showLogin();
  },

  /* ---------- Registration ---------- */
  /* Shared checks for registration and for the admin "Add user" form. */
  validateNewUser(v) {
    const errors = {};
    if (!v.name || v.name.trim().length < 2) errors.name = 'Enter your full name (at least 2 characters).';
    if (!/^[a-z0-9_]{3,20}$/i.test(v.username || '')) errors.username = 'Username: 3-20 letters, numbers or underscores.';
    else if (Store.db.users.some(u => u.username.toLowerCase() === v.username.toLowerCase())) errors.username = 'That username is already taken.';
    if (!v.password || v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) errors.password = 'Password: at least 8 characters with a letter and a number.';
    if (v.confirm !== undefined && v.confirm !== v.password) errors.confirm = 'Passwords do not match.';
    if (!['admin', 'manager', 'staff'].includes(v.role)) errors.role = 'Choose a role.';
    return errors;
  },
  register(e) {
    e.preventDefault();
    const f = e.target;
    const v = {
      name: f.elements.name.value, username: f.elements.username.value.trim(), password: f.elements.password.value,
      confirm: f.elements.confirm.value, role: f.elements.role.value
    };
    const errors = Auth.validateNewUser(v);
    if (v.role === 'admin') errors.role = 'Admin accounts can only be created by an existing Admin.';
    if (!UI.setErrors(f, errors)) return;
    Store.db.users.push({
      id: Store.nextId('USR'), username: v.username, password: v.password, role: v.role,
      name: v.name.trim(), created_date: Utils.nowIso()
    });
    Store.save();
    f.reset();
    Auth.switchTab('login');
    Auth.fillDemo(v.username, '');
    document.getElementById('login-msg').textContent = '';
    UI.toast('Account created! Please sign in.');
    document.getElementById('login-password').focus();
  }
};

/* ==========================================================================
   Users — user management table (shown on the Settings page, Admin only)
   ========================================================================== */
const Users = {
  html() {
    const rows = Store.db.users.map(u => {
      const isMe = Auth.user && u.id === Auth.user.id;
      return `<tr>
        <td>${Utils.esc(u.id)}</td>
        <td><b>${Utils.esc(u.username)}</b>${isMe ? ' <span class="badge s-new">You</span>' : ''}<br><small class="muted">${Utils.esc(u.name || '')}</small></td>
        <td><select class="select-sm" ${isMe ? 'disabled' : ''} onchange="Users.changeRole('${u.id}', this.value)">
          ${['admin', 'manager', 'staff'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${Auth.roleLabel(r)}</option>`).join('')}
        </select></td>
        <td>${Utils.fmtDate(u.created_date)}</td>
        <td class="actions">${isMe ? '' : `<button class="icon-btn danger" title="Delete user" onclick="Users.remove('${u.id}')">${icon('trash')}</button>`}</td>
      </tr>`;
    }).join('');
    return `<div class="table-wrap"><table class="table">
      <thead><tr><th>ID</th><th>User</th><th>Role</th><th>Created</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  },
  refresh() { const el = document.getElementById('users-table'); if (el) el.innerHTML = Users.html(); },
  changeRole(id, role) {
    const u = Store.db.users.find(x => x.id === id);
    if (!u || !Auth.can('users.manage')) return;
    if (u.role === 'admin' && role !== 'admin' && Store.db.users.filter(x => x.role === 'admin').length <= 1) {
      UI.toast('There must be at least one Admin.', 'error'); Users.refresh(); return;
    }
    u.role = role; Store.save(); UI.toast(u.username + ' is now ' + Auth.roleLabel(role) + '.');
  },
  remove(id) {
    const u = Store.db.users.find(x => x.id === id);
    if (!u) return;
    if (u.role === 'admin' && Store.db.users.filter(x => x.role === 'admin').length <= 1) {
      UI.toast('You cannot delete the last Admin.', 'error'); return;
    }
    UI.confirm({
      title: 'Delete user', danger: true, confirmText: 'Delete',
      message: `Delete the account <b>${Utils.esc(u.username)}</b>? This cannot be undone.`,
      onConfirm: () => {
        Store.db.users = Store.db.users.filter(x => x.id !== id);
        Store.save(); UI.closeModal(); Users.refresh(); UI.toast('User deleted.');
      }
    });
  },
  openForm() {
    UI.modal({
      title: 'Add user',
      body: `<form id="user-form" onsubmit="Users.save(event)" novalidate class="form-grid">
        ${UI.field('Full name', 'name', '<input id="name" name="name" class="input" maxlength="40">')}
        ${UI.field('Username', 'username', '<input id="username" name="username" class="input" maxlength="20" autocomplete="off">')}
        ${UI.field('Password', 'password', '<input id="password" name="password" type="text" class="input" autocomplete="off">', 'Min 8 characters, with a letter and a number')}
        ${UI.field('Role', 'role', '<select id="role" name="role" class="input"><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Admin</option></select>')}
      </form>`,
      footer: `<button class="btn btn-ghost" type="button" onclick="UI.closeModal()">Cancel</button>
               <button class="btn btn-primary" type="submit" form="user-form">Create user</button>`
    });
  },
  save(e) {
    e.preventDefault();
    const f = e.target;
    const v = { name: f.elements.name.value, username: f.elements.username.value.trim(), password: f.elements.password.value, role: f.elements.role.value };
    if (!UI.setErrors(f, Auth.validateNewUser(v))) return;
    Store.db.users.push({ id: Store.nextId('USR'), username: v.username, password: v.password, role: v.role, name: v.name.trim(), created_date: Utils.nowIso() });
    Store.save(); UI.closeModal(); Users.refresh(); UI.toast('User created.');
  }
};
