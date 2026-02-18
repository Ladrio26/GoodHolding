<template>
  <div class="page">
    <div class="page-header">
      <router-link
        v-if="holdingStore.holding && holdingStore.can_access_admin"
        to="/holding-admin"
        class="link-admin-holding"
      >
        Admin Holding
      </router-link>
      <h1>Holding</h1>
    </div>

    <p v-if="holdingStore.error" class="error">{{ holdingStore.error }}</p>

    <div class="holding-layout">
      <div class="holding-main">
        <!-- Pas de holding -->
        <template v-if="!holdingStore.loading && !holdingStore.holding">
          <div class="grid-two">
            <section class="card">
              <h2>Créer une holding</h2>
              <div class="form-row">
                <input
                  v-model="createName"
                  type="text"
                  placeholder="Nom de la holding"
                  class="input"
                />
                <button
                  type="button"
                  class="btn"
                  :disabled="creating || !createName.trim()"
                  @click="onCreate"
                >
                  {{ creating ? '...' : 'Créer' }}
                </button>
              </div>
            </section>
            <section class="card">
              <h2>Rejoindre une holding</h2>
              <div class="form-row">
                <input
                  v-model="joinName"
                  type="text"
                  placeholder="Nom de la holding"
                  class="input"
                />
                <button
                  type="button"
                  class="btn"
                  :disabled="joining || !joinName.trim()"
                  @click="onJoin"
                >
                  {{ joining ? '...' : 'Rejoindre' }}
                </button>
              </div>
            </section>
          </div>
          <section v-if="!holdingStore.holding" class="card my-requests-card">
            <h2>Vos demandes envoyées</h2>
            <p v-if="myRequestsLoading" class="meta">Chargement…</p>
            <ul v-else class="my-requests-list">
              <li
                v-for="req in holdingStore.myJoinRequests"
                :key="req.id"
                class="my-request-row"
              >
                <span class="my-request-name">{{ req.holding_name || 'Holding #' + req.holding_id }}</span>
              </li>
              <li v-if="!holdingStore.myJoinRequests.length" class="my-request-empty">
                Aucune demande en attente.
              </li>
            </ul>
          </section>
        </template>

        <!-- A une holding -->
        <template v-else-if="holdingStore.holding">
          <div class="grid-two">
            <div class="column">
              <section class="card">
                <h2>{{ holdingStore.holding.name }}</h2>
                <div v-if="isOwner" class="rename-holding">
                  <input
                    v-model="holdingNameEdit"
                    type="text"
                    class="rename-input"
                    placeholder="Nouveau nom de la holding"
                    maxlength="100"
                  />
                  <button
                    type="button"
                    class="btn btn-sm"
                    :disabled="renaming || !holdingNameEdit.trim() || holdingNameEdit.trim() === holdingStore.holding.name"
                    @click="onRenameHolding"
                  >
                    {{ renaming ? '...' : 'Changer le nom' }}
                  </button>
                  <p v-if="renameError" class="meta error">{{ renameError }}</p>
                </div>
                <p class="meta"><strong>Rôle</strong> : {{ roleLabel(holdingStore.holding.my_role) }}</p>
                <p class="meta">
                  <strong>Trésorerie</strong> : {{ formatEuros(holdingStore.holding.treasury_euros_cents) }} €
                  <template v-if="(holdingStore.holding.gains_euros_per_hour ?? 0) >= 0">
                    · <strong>Gains</strong> : {{ formatNumber(holdingStore.holding.gains_euros_per_hour ?? 0) }} €/h
                  </template>
                </p>
                <button type="button" class="btn btn-danger" :disabled="leaving" @click="onLeave">
                  {{ leaving ? '...' : 'Quitter la holding' }}
                </button>
              </section>

              <section class="card">
                <h2>Contribution (argent uniquement)</h2>
                <p class="contribution-text">
                  Vous cédez {{ contributionPercent }} % de votre production d'€ à la trésorerie de la holding.
                </p>
                <div class="slider-row">
                  <input
                    v-model.number="contributionPercent"
                    type="range"
                    min="0"
                    max="50"
                    class="slider"
                  />
                  <span>{{ contributionPercent }} %</span>
                </div>
                <button
                  type="button"
                  class="btn"
                  :disabled="savingContribution"
                  @click="onSaveContribution"
                >
                  {{ savingContribution ? '...' : 'Sauvegarder' }}
                </button>
              </section>

              <section
                v-if="holdingStore.holding && holdingStore.canManageJoinRequests"
                class="card"
              >
                <h2>Demandes pour rejoindre</h2>
                <p v-if="joinRequestsLoading" class="meta">Chargement des demandes…</p>
                <p v-else-if="joinRequestsError" class="meta error">{{ joinRequestsError }}</p>
                <ul v-else class="join-requests-list">
                  <li
                    v-for="req in joinRequests"
                    :key="req.id"
                    class="join-request-row"
                  >
                    <div class="jr-main">
                      <span class="jr-name">{{ req.pseudo || req.email || ('User #' + req.user_id) }}</span>
                      <span class="jr-date">{{ req.created_at }}</span>
                    </div>
                    <div class="jr-actions">
                      <button
                        type="button"
                        class="btn btn-sm"
                        @click="onApproveRequest(req)"
                      >
                        Accepter
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm outline"
                        @click="onRejectRequest(req)"
                      >
                        Refuser
                      </button>
                    </div>
                  </li>
                  <li v-if="!joinRequests.length" class="join-request-empty">
                    Aucune demande en attente.
                  </li>
                </ul>
              </section>

              <section class="card event-bonuses-card">
                <h2>Bonus d'évènements gagnés</h2>
                <ul v-if="eventBonusesList.length" class="event-bonuses-list">
                  <li
                    v-for="(label, i) in eventBonusesList"
                    :key="i"
                    class="event-bonus-row"
                  >
                    {{ label }}
                  </li>
                </ul>
                <p v-else class="event-bonuses-empty">
                  Aucun bonus pour l'instant. Réussissez des évènements de holding pour en débloquer.
                </p>
              </section>
            </div>

            <div class="column">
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
                      <template v-if="holdingStore.canChangeRoles && m.role !== 'owner' && m.user_id !== authStore.userId">
                        <select
                          :value="m.role_id ?? ''"
                          class="role-select"
                          @change="onChangeRoleId(m.user_id, $event.target.value)"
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
                      <template v-else>
                        {{ m.role === 'owner' ? 'Propriétaire' : (m.role_name || roleLabel(m.role)) }}
                      </template>
                    </span>
                    <span class="member-contrib">{{ m.contribution_percent ?? 0 }} %</span>
                  </li>
                </ul>
              </section>

          <section class="card">
            <h2>Upgrades</h2>
            <div class="upgrade-list">
              <div
                v-for="up in holdingStore.upgrades"
                :key="up.id"
                class="upgrade-row"
              >
                <h3 class="upgrade-title">{{ up.name }} ({{ up.level ?? 0 }})</h3>
                <div class="upgrade-cost-row">
                  <span class="upgrade-cost">{{ formatEuros(up.nextCost) }} €</span>
                  <template v-if="holdingStore.canBuyUpgrades">
                    <button
                      type="button"
                      class="btn btn-sm"
                      :class="{ 'btn-available': buyingUpgradeId !== up.id && (holdingStore.holding.treasury_euros_cents ?? 0) >= (up.nextCost ?? 0) }"
                      :disabled="
                        buyingUpgradeId === up.id ||
                        (holdingStore.holding.treasury_euros_cents ?? 0) < (up.nextCost ?? 0)
                      "
                      @click="onBuyUpgrade(up.id)"
                    >
                      {{ buyingUpgradeId === up.id ? '...' : 'Acheter' }}
                    </button>
                  </template>
                  <template v-else>
                    <span class="owner-only">Réservé aux rôles autorisés</span>
                  </template>
                  <span class="upgrade-description">{{ upgradeBonusLabel(up) }}</span>
                </div>
              </div>
            </div>
          </section>
            </div>
          </div>
        </template>

        <p v-else-if="holdingStore.loading" class="loading">Chargement…</p>
      </div>

      <aside class="holding-aside">
        <section class="card">
          <h2>Classement des holdings</h2>
          <p class="holding-subtitle">Total des points des membres</p>
          <ul class="holding-ranking-list">
            <li
              v-for="entry in holdingStore.ranking"
              :key="entry.holding_id"
              class="holding-ranking-row"
            >
              <span class="holding-rank">{{ entry.rank }}</span>
              <button
                type="button"
                class="holding-name-btn"
                :disabled="!!holdingStore.holding"
                @click="onRequestJoin(entry)"
              >
                {{ entry.name }}
              </button>
              <span class="holding-score">{{ formatScore(entry.score) }}</span>
            </li>
            <li v-if="!holdingStore.ranking.length" class="holding-ranking-empty">
              Aucune holding pour le moment.
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useHoldingStore } from '../stores/holdingStore.js';
import { useAuthStore } from '../stores/authStore.js';

const holdingStore = useHoldingStore();
const authStore = useAuthStore();
const createName = ref('');
const joinName = ref('');
const creating = ref(false);
const joining = ref(false);
const leaving = ref(false);
const savingContribution = ref(false);
const buyingUpgradeId = ref(null);
const contributionPercent = ref(0);
const joinRequests = ref([]);
const joinRequestsLoading = ref(false);
const joinRequestsError = ref('');
const myRequestsLoading = ref(false);
const holdingNameEdit = ref('');
const renaming = ref(false);
const renameError = ref('');

const isOwner = computed(() => {
  const r = (holdingStore.holding?.my_role ?? holdingStore.holding?.role ?? '').toString().toLowerCase();
  return r === 'owner';
});

const EVENT_BONUS_LABELS = {
  prod_global: (v) => `+${Math.round((Number(v) ?? 0) * 100)} % prod. globale`,
  project_cost: (v) => `-${Math.round((Number(v) ?? 0) * 100)} % coût projets`,
  employee_cap: (v) => `+${Math.round(Number(v) ?? 0)} cap employés`,
  reputation: (v) => `+${Math.round((Number(v) ?? 0) * 100)} % prod. réputation`,
  treasury_passive: (v) => {
    const centsPerSec = Number(v) ?? 0;
    const eurosPerHour = (centsPerSec * 3600 / 100).toLocaleString('fr-FR', { maximumFractionDigits: 0 });
    return `Trésorerie passive : ${eurosPerHour} €/h`;
  },
};

const eventBonusesList = computed(() => {
  const bonuses = holdingStore.holding?.event_bonuses ?? [];
  return bonuses.map((b) => {
    const fn = EVENT_BONUS_LABELS[b.bonus_type];
    return fn ? fn(b.value) : `${b.bonus_type} : ${b.value}`;
  });
});

onMounted(async () => {
  holdingStore.error = null;
  await holdingStore.fetchMyHolding().catch(() => {});
  await holdingStore.fetchHoldingRanking().catch(() => {});
  if (holdingStore.holding) {
    holdingNameEdit.value = holdingStore.holding.name ?? '';
    contributionPercent.value = holdingStore.holding.contribution_percent ?? 0;
    await holdingStore.fetchUpgrades().catch(() => {});
    if (holdingStore.canChangeRoles || holdingStore.can_access_admin) {
      await holdingStore.fetchRoles().catch(() => {});
    }
    await loadJoinRequests();
  } else {
    myRequestsLoading.value = true;
    await holdingStore.fetchMyJoinRequests().catch(() => {});
    myRequestsLoading.value = false;
  }
});

watch(
  () => holdingStore.holding?.contribution_percent,
  (val) => {
    if (val !== undefined && val !== null) contributionPercent.value = val;
  }
);

watch(
  () => holdingStore.holding?.name,
  (val) => {
    if (val !== undefined && val !== null) holdingNameEdit.value = val;
  }
);

async function onRenameHolding() {
  const name = holdingNameEdit.value?.trim();
  if (!name || name === holdingStore.holding?.name) return;
  renaming.value = true;
  renameError.value = '';
  try {
    await holdingStore.renameHolding(name);
  } catch (err) {
    renameError.value = err.response?.data?.error ?? 'Impossible de changer le nom';
  } finally {
    renaming.value = false;
  }
}

function roleLabel(role) {
  if (role === 'owner') return 'Propriétaire';
  if (role === 'admin') return 'Admin';
  return role || 'Membre';
}

function formatEuros(cents) {
  return Math.floor(Number(cents ?? 0) / 100).toLocaleString('fr-FR');
}

function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('fr-FR');
}

const UPGRADE_BONUS_LABELS = {
  production_global: (v) => `+${pct(v)}% prod. globale`,
  hire_cost_reduction: (v) => `-${pct(v)}% coût embauche`,
  project_duration_reduction: (v) => `-${pct(v)}% durée projets`,
  reputation_boost: (v) => `+${pct(v)}% réputation`,
  talent_gain: (v) => `+${pct(v)}% talent`,
  employee_cap: (v) => `+${Math.round(Number(v) || 0)} employé max`,
};

function pct(value) {
  return Math.round((Number(value) ?? 0) * 100);
}

function upgradeBonusLabel(up) {
  const fn = UPGRADE_BONUS_LABELS[up.bonus_type];
  if (fn) return fn(up.bonus_value);
  return `${up.bonus_type ?? ''} +${pct(up.bonus_value)}%`;
}

async function onChangeRoleId(userId, roleId) {
  const id = roleId ? Number(roleId) : null;
  try {
    await holdingStore.setMemberRoleId(userId, id);
  } catch {
    holdingStore.error = 'Impossible de modifier le rôle';
  }
}

async function onCreate() {
  holdingStore.error = null;
  creating.value = true;
  try {
    await holdingStore.createHolding(createName.value.trim());
    createName.value = '';
    await holdingStore.fetchUpgrades().catch(() => {});
    contributionPercent.value = holdingStore.holding?.contribution_percent ?? 0;
  } catch {
    // error in store
  } finally {
    creating.value = false;
  }
}

async function onJoin() {
  holdingStore.error = null;
  joining.value = true;
  try {
    const name = joinName.value.trim();
    if (!name) {
      holdingStore.error = 'Nom invalide';
      return;
    }
    await holdingStore.joinHolding(name);
    joinName.value = '';
    await holdingStore.fetchMyJoinRequests().catch(() => {});
    await holdingStore.fetchUpgrades().catch(() => {});
    contributionPercent.value = holdingStore.holding?.contribution_percent ?? 0;
  } catch {
    // error in store
  } finally {
    joining.value = false;
  }
}

async function onLeave() {
  if (!window.confirm('Quitter la holding ?')) return;
  holdingStore.error = null;
  leaving.value = true;
  try {
    await holdingStore.leaveHolding();
  } finally {
    leaving.value = false;
  }
}

async function onSaveContribution() {
  savingContribution.value = true;
  try {
    await holdingStore.setContribution(contributionPercent.value);
    window.location.reload();
  } catch {
    // error in store
  } finally {
    savingContribution.value = false;
  }
}

async function onBuyUpgrade(id) {
  holdingStore.error = null;
  buyingUpgradeId.value = id;
  try {
    await holdingStore.buyUpgrade(id);
  } catch {
    // error in store
  } finally {
    buyingUpgradeId.value = null;
  }
}

async function loadJoinRequests() {
  if (!holdingStore.holding || !holdingStore.canManageJoinRequests) {
    joinRequests.value = [];
    return;
  }
  joinRequestsLoading.value = true;
  joinRequestsError.value = '';
  try {
    joinRequests.value = await holdingStore.fetchJoinRequests();
  } catch (e) {
    joinRequestsError.value = 'Impossible de charger les demandes.';
  } finally {
    joinRequestsLoading.value = false;
  }
}

async function onApproveRequest(req) {
  try {
    const remaining = await holdingStore.handleJoinRequest(req.id, 'approve');
    joinRequests.value = remaining;
    // recharger la holding au cas où un nouveau membre a été ajouté
    await holdingStore.fetchMyHolding();
  } catch {
    joinRequestsError.value = 'Erreur lors de la validation de la demande.';
  }
}

async function onRejectRequest(req) {
  try {
    const remaining = await holdingStore.handleJoinRequest(req.id, 'reject');
    joinRequests.value = remaining;
  } catch {
    joinRequestsError.value = 'Erreur lors du refus de la demande.';
  }
}

function formatScore(score) {
  return Math.round(Number(score ?? 0)).toLocaleString('fr-FR');
}

async function onRequestJoin(entry) {
  if (holdingStore.holding) return;
  if (!window.confirm(`Demander à rejoindre la holding "${entry.name}" ?`)) return;
  try {
    await holdingStore.joinHolding(entry.holding_id);
  } catch {
    // erreur gérée dans le store
  }
}
</script>

<style scoped>
.page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 1rem 0.5rem;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.page-header h1 {
  flex: 1;
  margin: 0;
  text-align: center;
}

.link-admin-holding {
  flex-shrink: 0;
  font-size: 0.9rem;
  color: var(--accent);
  text-decoration: none;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  border: 1px solid var(--accent);
}

.link-admin-holding:hover {
  background: var(--accent-bg);
  color: var(--accent-hover);
}

.error {
  color: var(--danger);
  margin-bottom: 1rem;
}

.loading {
  text-align: center;
  color: var(--text-muted);
}

.holding-layout {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 1rem;
  align-items: flex-start;
}

.holding-main {
  min-width: 0;
}

.holding-aside {
  min-width: 0;
}

.grid-two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  align-items: start;
}

.column {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.card {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
}

.card h2 {
  margin: 0 0 0.4rem 0;
  font-size: 1rem;
  color: var(--text);
}

.card h3 {
  margin: 0 0 0.25rem 0;
  font-size: 0.9rem;
  color: var(--text);
}

.card p, .meta {
  margin: 0.2rem 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}

.rename-holding {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin: 0.5rem 0;
}

.rename-input {
  flex: 1;
  min-width: 140px;
  padding: 0.4rem 0.5rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg-page);
  color: var(--text);
  font-size: 0.9rem;
}

.form-row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-top: 0.35rem;
}

.input {
  flex: 1;
  padding: 0.4rem 0.5rem;
  border: 2px solid var(--border);
  border-radius: 6px;
  background: rgba(30, 41, 59, 0.8);
  color: var(--text);
  font-size: 0.9rem;
}

.input::placeholder {
  color: var(--text-muted);
}

.btn {
  padding: 0.4rem 0.75rem;
  font-size: 0.85rem;
  border: 2px solid var(--accent);
  border-radius: 6px;
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
}

.btn:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.btn.btn-available {
  background: #16a34a;
  border-color: #15803d;
  color: #fff;
}

.btn.btn-available:hover:not(:disabled) {
  background: #15803d;
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.btn-sm {
  padding: 0.3rem 0.5rem;
  font-size: 0.8rem;
}

.btn-danger {
  margin-top: 0.5rem;
  border: none;
  background: linear-gradient(135deg, #ef4444, #dc2626);
  color: #fff;
}

.btn-danger:hover:not(:disabled) {
  box-shadow: 0 4px 14px rgba(220, 38, 38, 0.5);
}

.contribution-text {
  font-size: 0.8rem;
  margin-bottom: 0.35rem;
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.35rem 0;
}

.slider {
  flex: 1;
  max-width: 160px;
}

.member-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0;
  border-bottom: 1px solid var(--border);
  font-size: 0.85rem;
}

.member-row:last-child {
  border-bottom: none;
}

.member-name {
  flex: 1;
  min-width: 0;
  color: var(--text);
}

.member-role {
  flex: 0 0 auto;
}

.member-contrib {
  flex: 0 0 2.5rem;
  text-align: right;
  color: var(--text-muted);
}

.role-select {
  padding: 0.2rem 0.4rem;
  font-size: 0.8rem;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: rgba(30, 41, 59, 0.8);
  color: var(--text);
  cursor: pointer;
}

.upgrade-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.upgrade-row {
  padding: 0.6rem 0.75rem;
  background: rgba(30, 41, 59, 0.6);
  border-radius: 8px;
  border: 1px solid var(--border);
}

.upgrade-title {
  margin: 0 0 0.35rem 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text);
}

.upgrade-cost-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.upgrade-cost {
  font-size: 0.85rem;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.upgrade-cost-row .upgrade-description {
  margin-left: auto;
  font-size: 0.75rem;
  color: var(--accent-hover);
  line-height: 1.3;
}

.owner-only {
  color: var(--text-muted);
  font-size: 0.8rem;
}

.holding-subtitle {
  margin: 0 0 0.4rem 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.holding-ranking-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.holding-ranking-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
}

.holding-rank {
  flex: 0 0 1.5rem;
  font-weight: 600;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.holding-name-btn {
  flex: 1;
  text-align: left;
  padding: 0.15rem 0.3rem;
  border-radius: 4px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--accent-hover);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.holding-name-btn:hover:not(:disabled) {
  background: var(--accent-bg);
  border-color: var(--accent);
}

.holding-name-btn:disabled {
  cursor: default;
  color: var(--text-muted);
}

.holding-score {
  flex: 0 0 3.25rem;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--accent-hover);
  font-weight: 600;
}

.holding-ranking-empty {
  margin-top: 0.25rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.join-requests-list {
  list-style: none;
  padding: 0;
  margin: 0.25rem 0 0 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.join-request-row {
  display: flex;
  flex-direction: column;
  padding: 0.3rem 0;
  border-bottom: 1px solid var(--border);
}

.join-request-row:last-child {
  border-bottom: none;
}

.jr-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.85rem;
  color: var(--text);
}

.jr-name {
  font-weight: 500;
  margin-right: 0.5rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.jr-date {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.jr-actions {
  margin-top: 0.25rem;
  display: flex;
  gap: 0.4rem;
}

.join-request-empty {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-top: 0.25rem;
}

.event-bonuses-card {
  margin-top: 0.5rem;
}

.event-bonuses-list {
  list-style: none;
  padding: 0;
  margin: 0.25rem 0 0 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.event-bonus-row {
  font-size: 0.85rem;
  color: var(--text);
  padding: 0.2rem 0;
}

.event-bonuses-empty {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin: 0.25rem 0 0 0;
}

.my-requests-card {
  margin-top: 1rem;
}

.my-requests-list {
  list-style: none;
  padding: 0;
  margin: 0.25rem 0 0 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.my-request-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.35rem 0;
  border-bottom: 1px solid var(--border);
  font-size: 0.85rem;
}

.my-request-row:last-child {
  border-bottom: none;
}

.my-request-name {
  color: var(--text);
  font-weight: 500;
}

.my-request-date {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.my-request-empty {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-top: 0.25rem;
}

@media (max-width: 900px) {
  .holding-layout {
    grid-template-columns: 1fr;
  }
  .grid-two {
    grid-template-columns: 1fr;
  }
}
</style>
