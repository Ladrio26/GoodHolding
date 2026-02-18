<template>
  <div class="page">
    <h1>Admin Holding</h1>

    <p v-if="holdingStore.error" class="error">{{ holdingStore.error }}</p>

    <template v-if="!holdingStore.holding || !holdingStore.can_access_admin">
      <p class="meta">Accès réservé aux membres autorisés (propriétaire ou rôles avec droits admin).</p>
      <router-link to="/holding" class="btn">Retour à la Holding</router-link>
    </template>

    <template v-else>
      <p class="meta">{{ holdingStore.holding?.name }} — Gestion des rôles et des membres</p>

      <!-- Rôles -->
      <section class="card">
        <h2>Rôles</h2>
        <p class="meta">Le rôle « Bras droit » ne peut pas être supprimé. Si le propriétaire quitte, le Bras droit devient propriétaire.</p>
        <div v-if="holdingStore.canCreateRoles" class="section-actions">
          <button
            type="button"
            class="btn btn-sm"
            :disabled="showRoleForm"
            @click="openCreateRole"
          >
            Créer un rôle
          </button>
        </div>

        <!-- Formulaire créer / éditer rôle -->
        <div v-if="showRoleForm" class="role-form card-inner">
          <h3>{{ editingRoleId ? 'Modifier le rôle' : 'Nouveau rôle' }}</h3>
          <div class="form-row">
            <label>Nom du rôle</label>
            <input
              v-model="roleForm.name"
              type="text"
              class="input"
              placeholder="ex. Modérateur"
              maxlength="100"
            />
          </div>
          <div class="perms-grid">
            <label class="perm-check">
              <input v-model="roleForm.can_manage_join_requests" type="checkbox" />
              Accepter / Refuser les demandes pour rejoindre
            </label>
            <label class="perm-check">
              <input v-model="roleForm.can_buy_upgrades" type="checkbox" />
              Acheter des upgrades
            </label>
            <label class="perm-check">
              <input v-model="roleForm.can_exclude_member" type="checkbox" />
              Exclure un membre
            </label>
            <label class="perm-check">
              <input v-model="roleForm.can_change_roles" type="checkbox" />
              Changer les rôles des membres
            </label>
            <label class="perm-check">
              <input v-model="roleForm.can_create_roles" type="checkbox" />
              Créer un nouveau rôle
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-sm" @click="cancelRoleForm">Annuler</button>
            <button
              type="button"
              class="btn btn-sm btn-primary"
              :disabled="savingRole || !roleForm.name.trim()"
              @click="saveRole"
            >
              {{ savingRole ? '...' : (editingRoleId ? 'Enregistrer' : 'Créer') }}
            </button>
          </div>
        </div>

        <ul class="role-list">
          <li
            v-for="r in holdingStore.roles"
            :key="r.id"
            class="role-row"
          >
            <span class="role-name">
              {{ r.name }}
              <span v-if="r.is_bras_droit" class="badge">Bras droit</span>
            </span>
            <span class="role-perms">
              <template v-if="r.can_manage_join_requests">Demandes · </template>
              <template v-if="r.can_buy_upgrades">Upgrades · </template>
              <template v-if="r.can_exclude_member">Exclure · </template>
              <template v-if="r.can_change_roles">Rôles · </template>
              <template v-if="r.can_create_roles">Créer rôle</template>
              <span v-if="!r.can_manage_join_requests && !r.can_buy_upgrades && !r.can_exclude_member && !r.can_change_roles && !r.can_create_roles">—</span>
            </span>
            <span class="role-actions">
              <button
                v-if="holdingStore.canChangeRoles || holdingStore.canCreateRoles"
                type="button"
                class="btn btn-sm outline"
                :disabled="savingRole"
                @click="editRole(r)"
              >
                Modifier
              </button>
              <button
                v-if="holdingStore.canCreateRoles && !r.is_bras_droit"
                type="button"
                class="btn btn-sm outline danger"
                :disabled="savingRole"
                @click="confirmDeleteRole(r)"
              >
                Supprimer
              </button>
            </span>
          </li>
        </ul>
      </section>

      <!-- Membres -->
      <section class="card">
        <h2>Membres</h2>
        <ul class="member-list">
          <li
            v-for="m in holdingStore.members"
            :key="m.user_id"
            class="member-row"
          >
            <span class="member-name">{{ m.pseudo || 'User #' + m.user_id }}</span>
            <span class="member-role">
              <template v-if="m.role === 'owner'">Propriétaire</template>
              <template v-else-if="holdingStore.canChangeRoles && m.user_id !== authStore.userId">
                <select
                  :value="m.role_id ?? ''"
                  class="role-select"
                  @change="onChangeMemberRole(m.user_id, $event.target.value)"
                >
                  <option
                    v-for="r in holdingStore.roles"
                    :key="r.id"
                    :value="r.id"
                  >
                    {{ r.name }}
                  </option>
                </select>
              </template>
              <template v-else>{{ m.role_name || 'Membre' }}</template>
            </span>
            <span v-if="holdingStore.canExcludeMember && m.role !== 'owner' && m.user_id !== authStore.userId" class="member-actions">
              <button
                type="button"
                class="btn btn-sm outline danger"
                :disabled="excludingUserId === m.user_id"
                @click="excludeMember(m)"
              >
                {{ excludingUserId === m.user_id ? '...' : 'Exclure' }}
              </button>
            </span>
          </li>
        </ul>
      </section>

      <router-link to="/holding" class="btn back-link">Retour à la Holding</router-link>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useHoldingStore } from '../stores/holdingStore.js';
import { useAuthStore } from '../stores/authStore.js';

const router = useRouter();
const holdingStore = useHoldingStore();
const authStore = useAuthStore();

const showRoleForm = ref(false);
const editingRoleId = ref(null);
const savingRole = ref(false);
const excludingUserId = ref(null);

const roleForm = ref({
  name: '',
  can_manage_join_requests: false,
  can_buy_upgrades: false,
  can_exclude_member: false,
  can_change_roles: false,
  can_create_roles: false,
});

onMounted(async () => {
  await holdingStore.fetchMyHolding().catch(() => {});
  if (!holdingStore.holding || !holdingStore.can_access_admin) return;
  await holdingStore.fetchRoles().catch(() => {});
});

function openCreateRole() {
  editingRoleId.value = null;
  roleForm.value = {
    name: '',
    can_manage_join_requests: false,
    can_buy_upgrades: false,
    can_exclude_member: false,
    can_change_roles: false,
    can_create_roles: false,
  };
  showRoleForm.value = true;
}

function editRole(r) {
  editingRoleId.value = r.id;
  roleForm.value = {
    name: r.name ?? '',
    can_manage_join_requests: !!r.can_manage_join_requests,
    can_buy_upgrades: !!r.can_buy_upgrades,
    can_exclude_member: !!r.can_exclude_member,
    can_change_roles: !!r.can_change_roles,
    can_create_roles: !!r.can_create_roles,
  };
  showRoleForm.value = true;
}

function cancelRoleForm() {
  showRoleForm.value = false;
  editingRoleId.value = null;
}

async function saveRole() {
  const name = roleForm.value.name?.trim();
  if (!name) return;
  savingRole.value = true;
  holdingStore.error = null;
  try {
    if (editingRoleId.value) {
      await holdingStore.updateRole(editingRoleId.value, {
        name,
        can_manage_join_requests: roleForm.value.can_manage_join_requests,
        can_buy_upgrades: roleForm.value.can_buy_upgrades,
        can_exclude_member: roleForm.value.can_exclude_member,
        can_change_roles: roleForm.value.can_change_roles,
        can_create_roles: roleForm.value.can_create_roles,
      });
    } else {
      await holdingStore.createRole({
        name,
        can_manage_join_requests: roleForm.value.can_manage_join_requests,
        can_buy_upgrades: roleForm.value.can_buy_upgrades,
        can_exclude_member: roleForm.value.can_exclude_member,
        can_change_roles: roleForm.value.can_change_roles,
        can_create_roles: roleForm.value.can_create_roles,
      });
    }
    cancelRoleForm();
  } catch {
    holdingStore.error = holdingStore.error || 'Erreur lors de l\'enregistrement';
  } finally {
    savingRole.value = false;
  }
}

function confirmDeleteRole(r) {
  if (!window.confirm(`Supprimer le rôle « ${r.name } » ? Les membres auront le rôle Bras droit.`)) return;
  savingRole.value = true;
  holdingStore.error = null;
  holdingStore.deleteRole(r.id).catch(() => {
    holdingStore.error = holdingStore.error || 'Impossible de supprimer (Bras droit ?)';
  }).finally(() => {
    savingRole.value = false;
  });
}

async function onChangeMemberRole(userId, roleId) {
  const id = roleId ? Number(roleId) : null;
  try {
    await holdingStore.setMemberRoleId(userId, id);
  } catch {
    holdingStore.error = 'Impossible de modifier le rôle';
  }
}

async function excludeMember(m) {
  if (!window.confirm(`Exclure ${m.pseudo || 'ce membre'} de la holding ?`)) return;
  excludingUserId.value = m.user_id;
  try {
    await holdingStore.excludeMember(m.user_id);
  } catch {
    holdingStore.error = holdingStore.error || 'Impossible d\'exclure';
  } finally {
    excludingUserId.value = null;
  }
}
</script>

<style scoped>
.page {
  max-width: 720px;
  margin: 0 auto;
  padding: 1rem 0.5rem;
}

h1 {
  margin-bottom: 0.5rem;
}

.error {
  color: var(--danger, #ef4444);
  margin-bottom: 0.5rem;
}

.meta {
  color: var(--text-muted, #94a3b8);
  font-size: 0.9rem;
  margin-bottom: 1rem;
}

.section-actions {
  margin-bottom: 1rem;
}

.role-form {
  padding: 1rem;
  margin-bottom: 1rem;
  background: var(--bg-secondary, #1e293b);
  border-radius: 8px;
}

.role-form h3 {
  margin: 0 0 0.75rem 0;
  font-size: 1rem;
}

.form-row {
  margin-bottom: 0.75rem;
}

.form-row label {
  display: block;
  font-size: 0.85rem;
  margin-bottom: 0.25rem;
}

.input {
  width: 100%;
  max-width: 280px;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--border, #334155);
  border-radius: 4px;
  background: var(--bg, #0f172a);
  color: var(--text, #e2e8f0);
}

.perms-grid {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0.75rem 0;
}

.perm-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  cursor: pointer;
}

.form-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 1rem;
}

.role-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.role-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--border, #334155);
}

.role-row:last-child {
  border-bottom: none;
}

.role-name {
  font-weight: 500;
  min-width: 120px;
}

.badge {
  font-size: 0.75rem;
  padding: 0.1rem 0.35rem;
  background: var(--accent, #6366f1);
  border-radius: 4px;
  margin-left: 0.25rem;
}

.role-perms {
  flex: 1;
  font-size: 0.85rem;
  color: var(--text-muted, #94a3b8);
}

.role-actions {
  display: flex;
  gap: 0.35rem;
}

.member-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.member-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--border, #334155);
}

.member-row:last-child {
  border-bottom: none;
}

.member-name {
  min-width: 120px;
}

.member-role {
  flex: 1;
}

.role-select {
  padding: 0.25rem 0.5rem;
  font-size: 0.85rem;
  border: 1px solid var(--border, #334155);
  border-radius: 4px;
  background: var(--bg, #0f172a);
  color: var(--text, #e2e8f0);
}

.member-actions {
  margin-left: auto;
}

.back-link {
  display: inline-block;
  margin-top: 1rem;
}

.btn-primary {
  background: var(--accent, #6366f1);
  color: #fff;
  border-color: var(--accent, #6366f1);
}

.outline.danger {
  color: var(--danger, #ef4444);
  border-color: var(--danger, #ef4444);
}
</style>
