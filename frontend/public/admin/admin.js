const API = '/api';
const TOKEN_KEY = 'token';
let csrf = null;
let serverList = [];

async function api(path, opts = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { Authorization: token ? `Bearer ${token}` : '', ...opts.headers };
  if (csrf && (opts.method === 'POST' || opts.method === 'PUT')) headers['X-CSRF-Token'] = csrf;
  const r = await fetch(API + path, { ...opts, headers });
  if (r.status === 401) {
    document.getElementById('status').textContent = 'Non connecté. Connectez-vous sur /login';
    return null;
  }
  if (r.status === 403) {
    document.getElementById('status').textContent = 'Accès refusé';
    return null;
  }
  return r.json().catch(() => null);
}

async function loadCsrf() {
  if (!localStorage.getItem(TOKEN_KEY)) return;
  const d = await api('/admin/csrf');
  if (d?.csrf) csrf = d.csrf;
}

function serverSelectHtml(name, id) {
  const opts = serverList.map((s) => `<option value="${s.id}" ${s.id === id ? 'selected' : ''}>${s.name}</option>`).join('');
  return `<select id="${name}" name="${name}">${opts}</select>`;
}

function escapeHtml(s) {
  if (s == null) return '';
  const div = document.createElement('div');
  div.textContent = String(s);
  return div.innerHTML;
}

async function dashboard() {
  const d = await api('/admin');
  if (!d) return;
  serverList = d.servers || [];
  document.getElementById('content').innerHTML = `
    <h2>Dashboard</h2>
    <table>
      <tr><th>Serveur</th><th>Status</th><th>Users</th><th>Total €</th></tr>
      ${serverList.map((s) => `
        <tr>
          <td>${s.name}</td>
          <td>${s.status}</td>
          <td>${s.usersCount ?? '-'}</td>
          <td>${((s.totalEuros ?? 0) / 100).toFixed(2)} €</td>
        </tr>
      `).join('')}
    </table>
  `;
}

async function servers() {
  if (serverList.length === 0) await dashboard();
  const sel = serverSelectHtml('serverSelect', 's1');
  document.getElementById('content').innerHTML = `
    <h2>Serveurs</h2>
    <div class="form-group">Serveur: ${sel} <button class="btn btn-primary" onclick="loadServerSettings(getServerId())">Charger</button></div>
    <div id="settings"></div>

    <div class="card" style="margin-top: 2rem;">
      <h3>Créer un nouveau serveur</h3>
      <p class="meta">Le server_id (ex. s2, s3) est généré automatiquement. Host, User et Password sont identiques à s1.</p>
      <div class="form-group">
        <label>Nom affiché <span class="meta">— Affiché sur les pages Login et Inscription (choix du serveur), et dans l’admin</span></label>
        <input id="newServerName" type="text" placeholder="ex. Serveur 2" style="min-width: 200px;">
      </div>
      <div class="form-group">
        <label>Nom de la base MySQL <span class="meta">— ex. holding_s2 (s1 : goodholding)</span></label>
        <input id="newDbName" type="text" placeholder="ex. holding_s2" style="min-width: 200px;">
      </div>
      <div class="form-group">
        <button class="btn btn-primary" id="btnCreateServer" onclick="createServer()">Créer le serveur</button>
        <span id="createServerStatus"></span>
      </div>
    </div>
  `;
}

async function createServer() {
  const name = document.getElementById('newServerName')?.value?.trim();
  const db_name = document.getElementById('newDbName')?.value?.trim();
  const btn = document.getElementById('btnCreateServer');
  const status = document.getElementById('createServerStatus');
  if (!name || !db_name) {
    status.textContent = 'Remplissez le nom affiché et le nom de la base MySQL';
    status.className = 'error';
    return;
  }
  btn.disabled = true;
  status.textContent = 'Création en cours...';
  status.className = '';
  const res = await api('/admin/servers/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, db_name, _csrf: csrf }),
  });
  btn.disabled = false;
  if (res?.ok) {
    status.textContent = 'Serveur créé: ' + res.serverId;
    status.className = 'success';
    await dashboard();
    servers();
  } else {
    status.textContent = 'Erreur: ' + (res?.error || res?.message || 'inconnue');
    status.className = 'error';
  }
}

function getServerId() {
  return document.getElementById('serverSelect')?.value || 's1';
}

async function loadServerSettings(id) {
  const d = await api(`/admin/servers?serverId=${encodeURIComponent(id)}`);
  if (!d) return;
  const rows = (d.settings || []).map((s) => `
    <tr>
      <td>${escapeHtml(s.key)}</td>
      <td><input id="val-${escapeHtml(s.key)}" value="${escapeHtml(s.value)}" style="min-width:200px"></td>
      <td><button class="btn btn-sm btn-primary" onclick="saveSetting('${escapeHtml(id)}','${escapeHtml(s.key)}')">Sauver</button></td>
    </tr>
  `).join('');
  document.getElementById('settings').innerHTML = `
    <h3>Settings ${escapeHtml(id)}</h3>
    <table><tr><th>Key</th><th>Value</th><th></th></tr>${rows || '<tr><td colspan="3">Aucun</td></tr>'}</table>
  `;
}

async function saveSetting(serverId, key) {
  const val = document.getElementById(`val-${key}`)?.value;
  const res = await api(`/admin/servers/${serverId}/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value: val, _csrf: csrf }),
  });
  if (res?.ok) loadServerSettings(serverId);
}

async function users() {
  if (serverList.length === 0) await dashboard();
  const sel = serverSelectHtml('userServerSelect', 's1');
  document.getElementById('content').innerHTML = `
    <h2>Utilisateurs</h2>
    <div class="form-group">
      <label>Serveur</label>
      ${sel}
    </div>
    <div class="form-group">
      <input id="userQuery" placeholder="Recherche (pseudo/email, min 2 car.)" />
      <button class="btn btn-primary" onclick="searchUsers()">Rechercher</button>
    </div>
    <div id="userList" class="users-list"></div>
  `;
}

async function searchUsers() {
  const q = document.getElementById('userQuery')?.value || '';
  const serverId = document.getElementById('userServerSelect')?.value || 's1';
  const d = await api(`/admin/users?serverId=${encodeURIComponent(serverId)}&q=${encodeURIComponent(q)}`);
  if (!d) return;
  const rows = (d.users || []).map((u) => `
    <tr class="user-row" data-id="${u.id}">
      <td>${u.id}</td>
      <td>${escapeHtml(u.pseudo)}</td>
      <td>${escapeHtml(u.email)}</td>
      <td><span class="badge ${u.banned_at ? 'badge-danger' : 'badge-ok'}">${u.banned_at ? 'Banni' : 'Actif'}</span></td>
      <td>${u.is_admin ? 'Oui' : 'Non'}</td>
      <td>
        <button class="btn btn-sm" onclick="event.stopPropagation(); showUserDetail('${serverId}', ${u.id})">Détails</button>
      </td>
    </tr>
  `).join('');
  document.getElementById('userList').innerHTML = `
    <table class="users-table">
      <thead><tr><th>ID</th><th>Pseudo</th><th>Email</th><th>Statut</th><th>Admin</th><th>Actions</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6">Aucun résultat</td></tr>'}</tbody>
    </table>
  `;
  document.querySelectorAll('.user-row').forEach((row) => {
    row.addEventListener('click', () => showUserDetail(serverId, parseInt(row.dataset.id, 10)));
  });
}

let currentDetailServerId = null;
let currentDetailUserId = null;

async function showUserDetail(serverId, userId) {
  currentDetailServerId = serverId;
  currentDetailUserId = userId;
  const d = await api(`/admin/users/${userId}/detail?serverId=${encodeURIComponent(serverId)}`);
  if (!d) return;
  const u = d.user;
  const r = d.resources;
  const holding = d.holdingName;
  const emps = d.employees || {};
  const empRows = Object.entries(emps).map(([k, v]) => `<tr><td>${escapeHtml(v.name)}</td><td>${v.qty}</td></tr>`).join('') || '<tr><td colspan="2">Aucun employé</td></tr>';
  const resourcesHtml = r ? `
    <div class="detail-section">
      <h4>Ressources</h4>
      <table class="detail-table">
        <tr><td>€ Euros</td><td>${(r.euros ?? 0).toLocaleString('fr-FR')} €</td></tr>
        <tr><td>🧠 Compétences</td><td>${(r.skill ?? 0).toLocaleString('fr-FR')}</td></tr>
        <tr><td>⭐ Réputation</td><td>${(r.reputation ?? 0).toLocaleString('fr-FR')}</td></tr>
        <tr><td>🎫 Tickets</td><td>${r.tickets ?? 0}</td></tr>
      </table>
    </div>
  ` : '<div class="detail-section"><p>Aucun compte entreprise</p></div>';
  const holdingHtml = holding ? `<p><strong>Holding:</strong> ${escapeHtml(holding)}</p>` : '<p>Aucune holding</p>';
  document.getElementById('userList').innerHTML = `
    <div class="user-detail">
      <button type="button" class="btn btn-sm" onclick="searchUsers()">← Retour à la liste</button>
      <div class="detail-card">
        <h3>${escapeHtml(u.pseudo)} (ID: ${u.id})</h3>
        <p>${escapeHtml(u.email)} | Créé le ${escapeHtml(u.created_at || '-')}</p>
        <p><span class="badge ${u.banned_at ? 'badge-danger' : 'badge-ok'}">${u.banned_at ? 'Banni' : 'Actif'}</span> ${u.is_admin ? '| Admin' : ''}</p>
        ${holdingHtml}
        ${resourcesHtml}
        <div class="detail-section">
          <h4>Employés</h4>
          <table class="detail-table"><thead><tr><th>Type</th><th>Qté</th></tr></thead><tbody>${empRows}</tbody></table>
        </div>
        <div class="detail-section actions-section">
          <h4>Actions</h4>
          <div class="actions-grid">
            ${u.banned_at
    ? `<button class="btn btn-sm" onclick="userAction('${serverId}',${userId},'unban')">Unban</button>`
    : `<button class="btn btn-sm btn-danger" onclick="userAction('${serverId}',${userId},'ban')">Ban</button>`}
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'add_tickets','Tickets')">+Tickets</button>
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'remove_tickets','Tickets')">−Tickets</button>
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'add_euros','Euros')">+€</button>
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'remove_euros','Euros')">−€</button>
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'add_skill','Compétences')">+Compétences</button>
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'remove_skill','Compétences')">−Compétences</button>
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'add_reputation','Réputation')">+Réputation</button>
            <button class="btn btn-sm" onclick="promptUserAction('${serverId}',${userId},'remove_reputation','Réputation')">−Réputation</button>
            <button class="btn btn-sm" onclick="userAction('${serverId}',${userId},'set_admin',${u.is_admin ? 0 : 1})">${u.is_admin ? 'Retirer admin' : 'Définir admin'}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function userAction(serverId, userId, action, value) {
  const res = await api(`/admin/users/${serverId}/${userId}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, value: value ?? null, _csrf: csrf }),
  });
  if (res?.ok) {
    if (currentDetailServerId === serverId && currentDetailUserId === userId) {
      showUserDetail(serverId, userId);
    } else {
      searchUsers();
    }
  }
}

function promptUserAction(serverId, userId, action, label) {
  const v = prompt(`${action.startsWith('add') ? 'Ajouter' : 'Retirer'} ${label || action} (nombre):`);
  if (v != null && v !== '') {
    const n = parseInt(v, 10);
    if (!isNaN(n) && n > 0) userAction(serverId, userId, action, n);
  }
}

async function migrations() {
  const d = await api('/admin/migrations');
  if (!d) return;
  let html = '<h2>Migrations</h2>';
  for (const [serverId, data] of Object.entries(d)) {
    if (data.error) {
      html += `<div class="card"><h3>${serverId}</h3><p class="error">${escapeHtml(data.error)}</p></div>`;
      continue;
    }
    const rows = (data.migrations || []).map((m) => `
      <tr class="${m.mismatch ? 'error' : ''}">
        <td>${m.id}</td>
        <td>${m.applied ? '✓' : '-'}</td>
        <td>${m.mismatch ? '⚠ Checksum mismatch' : '-'}</td>
        <td>${m.executed_at || '-'}</td>
      </tr>
    `).join('');
    html += `<div class="card"><h3>${serverId}</h3><table><tr><th>Migration</th><th>Appliquée</th><th>Mismatch</th><th>Date</th></tr>${rows}</table></div>`;
  }
  html += `
    <div class="card">
      <h3>Exécuter</h3>
      <p><label><input type="checkbox" id="migDryRun" checked> Dry-run (safe)</label></p>
      <p><label><input type="checkbox" id="migDestructive"> Allow destructive</label></p>
      <p id="migDestConfirm" style="display:none">
        <input type="text" id="migConfirmText" placeholder="I UNDERSTAND THE RISK" style="width:250px">
      </p>
      <button class="btn btn-primary" onclick="runMigrations()">Lancer</button>
    </div>
  `;
  document.getElementById('content').innerHTML = html;
  document.getElementById('migDestructive')?.addEventListener('change', (e) => {
    document.getElementById('migDestConfirm').style.display = e.target.checked ? 'block' : 'none';
  });
}

async function runMigrations() {
  const dryRun = document.getElementById('migDryRun')?.checked ?? true;
  const allowDestructive = document.getElementById('migDestructive')?.checked ?? false;
  const confirmDestructive = document.getElementById('migConfirmText')?.value?.trim() || '';
  const res = await api('/admin/migrations/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dryRun,
      allowDestructive,
      confirmDestructive: allowDestructive ? confirmDestructive : undefined,
      _csrf: csrf,
    }),
  });
  if (res?.ok) {
    alert('Migrations terminées. ' + (res.stdout || ''));
    migrations();
  } else {
    alert('Erreur: ' + (res?.error || '') + '\n' + (res?.stderr || res?.message || ''));
  }
}

async function logs() {
  const d = await api('/admin/logs?limit=100');
  if (!d) return;
  const rows = (d.logs || []).map((l) => `
    <tr>
      <td>${l.id}</td>
      <td>${escapeHtml(l.action)}</td>
      <td>${l.admin_user_id ?? '-'}</td>
      <td>${l.server_id_target ?? '-'}</td>
      <td>${l.target_id ?? '-'}</td>
      <td>${l.created_at}</td>
    </tr>
  `).join('');
  document.getElementById('content').innerHTML = `
    <h2>Logs</h2>
    <table><tr><th>ID</th><th>Action</th><th>Admin</th><th>Server</th><th>Target</th><th>Date</th></tr>${rows || '<tr><td colspan="6">Aucun</td></tr>'}</table>
  `;
}

document.querySelectorAll('nav a').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('nav a').forEach((x) => x.classList.remove('active'));
    a.classList.add('active');
    const page = a.dataset.page;
    if (page === 'dashboard') dashboard();
    else if (page === 'servers') servers();
    else if (page === 'users') users();
    else if (page === 'migrations') migrations();
    else if (page === 'logs') logs();
  });
});

loadCsrf().then(async () => {
  if (localStorage.getItem(TOKEN_KEY)) {
    document.getElementById('status').textContent = 'Connecté';
    await dashboard();
    document.querySelector('nav a[data-page="dashboard"]')?.classList.add('active');
  } else {
    document.getElementById('status').textContent = 'Connectez-vous sur /login puis accédez à /admin';
  }
});
