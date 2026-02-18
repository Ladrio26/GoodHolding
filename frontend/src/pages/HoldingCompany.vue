<template>
  <div class="page">
    <h1>🏛 Entreprise Holding</h1>
    <p v-if="!gameStore.holding" class="meta">
      Vous n'appartenez à aucune holding. Rejoignez-en une depuis la page Holding.
    </p>

    <template v-else>
      <p class="meta holding-name">{{ gameStore.holding.name }}</p>

      <!-- Production : pleine largeur en haut -->
      <section class="card production-card">
        <div class="production-two-cols">
          <div class="production-col">
            <h2>Production de l'entreprise holding</h2>
            <p v-if="!hc" class="meta">Chargement…</p>
            <div v-else class="production-grid">
              <div class="prod-item">
                <span class="prod-label">€/h</span>
                <span class="prod-value">{{ formatProd((hc.totalEurosPerSec ?? 0) * 3600) }}</span>
              </div>
              <div class="prod-item">
                <span class="prod-label">Compétences/h</span>
                <span class="prod-value">{{ formatProd((hc.totalSkillPerSec ?? 0) * 3600) }}</span>
              </div>
              <div class="prod-item">
                <span class="prod-label">Réputation/h</span>
                <span class="prod-value">{{ formatProd((hc.totalReputationPerSec ?? 0) * 3600) }}</span>
              </div>
            </div>
          </div>
          <div class="production-col">
            <h2>Votre part</h2>
            <p v-if="!hc" class="meta">Chargement…</p>
            <div v-else class="production-grid">
              <div class="prod-item">
                <span class="prod-label">€/h</span>
                <span class="prod-value">{{ formatProd((hc.myEurosPerSec ?? 0) * 3600) }}</span>
              </div>
              <div class="prod-item">
                <span class="prod-label">Compétences/h</span>
                <span class="prod-value">{{ formatProd((hc.mySkillPerSec ?? 0) * 3600) }}</span>
              </div>
              <div class="prod-item">
                <span class="prod-label">Réputation/h</span>
                <span class="prod-value">{{ formatProd((hc.myReputationPerSec ?? 0) * 3600) }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Encart explicatif répartition par tranches -->
      <section class="card encart-rentabilite collapsible-card">
        <button type="button" class="collapsible-header" :aria-expanded="showTranches" @click="showTranches = !showTranches">
          <span class="collapsible-icon" aria-hidden="true">{{ showTranches ? '▼' : '▶' }}</span>
          <h2 class="collapsible-title">📋 Répartition par tranches</h2>
        </button>
        <div v-show="showTranches" class="collapsible-body">
        <p class="meta">Votre part de la production holding dépend de votre <strong>% de parts</strong> (investissements). Vous êtes dans une seule tranche ; vous touchez un % fixe de la production totale + vos parts. <strong>Un joueur qui n’est plus dans la holding mais qui a encore des parts conserve les mêmes bonus de parts</strong> (tranches ci‑dessous).</p>
        <ul class="tranches-list">
          <li><strong>&lt; 1 %</strong> parts → 10 % de la prod totale + vos parts <span class="tranche-range">(10–11 %)</span></li>
          <li><strong>1 % à &lt; 5 %</strong> → 50 % de la prod + vos parts <span class="tranche-range">(50–55 %)</span></li>
          <li><strong>5 % à &lt; 10 %</strong> → 80 % de la prod + vos parts <span class="tranche-range">(80–90 %)</span></li>
          <li><strong>10 % à 20 %</strong> → 90 % de la prod + vos parts <span class="tranche-range">(100–110 %)</span></li>
          <li><strong>≥ 20 %</strong> → 100 % de la prod + vos parts, plafonné à 130 %</li>
        </ul>
        <p v-if="hc?.myEffectivePercent != null" class="meta your-tier">Vous touchez actuellement <strong>{{ (hc.myEffectivePercent ?? 0).toFixed(1) }} %</strong> de la production totale de la holding ({{ (hc.mySharePercent ?? 0).toFixed(1) }} % de parts).</p>
        </div>
      </section>

      <!-- 3 colonnes : Employés | Projets | Bureaux -->
      <div class="three-cols">
        <section class="card">
          <h2>Employés Holding</h2>
          <p v-if="hc" class="meta">Cap : {{ hc.employeeCount ?? 0 }} / {{ hc.employeeCap ?? 20 }}</p>
          <div v-if="employeesLoading" class="meta">Chargement…</div>
          <div v-else class="employee-grid">
            <div
              v-for="emp in holdingEmployees"
              :key="emp.id"
              class="employee-item"
            >
              <span class="emp-name">{{ emp.name }} ({{ emp.ownedQty ?? 0 }})</span>
              <span class="emp-cost">Coût : {{ formatCost(emp.nextCost) }}</span>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                :class="{ 'btn-available': hiringId !== emp.id && !atCap && canAffordEmployee(emp) }"
                :disabled="hiringId === emp.id || atCap || !canAffordEmployee(emp)"
                @click="onHireEmployee(emp.id)"
              >
                {{ hiringId === emp.id ? '...' : 'Recruter' }}
              </button>
            </div>
          </div>
        </section>

        <section class="card">
          <h2>Projets Holding</h2>
          <div v-if="projectsLoading" class="meta">Chargement…</div>
          <div v-else class="projects-list">
            <div
              v-for="proj in holdingProjects"
              :key="proj.id"
              class="project-item"
            >
              <div class="project-info">
                <strong>{{ proj.name }}</strong>
                <span class="project-meta">Niv. {{ proj.level }} · Durée : {{ formatDurationHMS(proj.duration_sec ?? 0) }} · Coût : {{ formatProjectCost(proj) }}</span>
                <span v-if="proj.status === 'in_progress'" class="project-status">
                  En cours — {{ formatDurationHMS(holdingProjectInProgress && proj.id === holdingProjectInProgress.id ? holdingCountdownSec : (proj.remainingTimeSec ?? 0)) }} restant
                </span>
                <span v-else-if="proj.status === 'blocked'" class="project-status blocked">
                  Un autre projet est en cours
                </span>
              </div>
              <button
                v-if="proj.status === 'in_progress'"
                type="button"
                class="btn btn-sm outline"
                :disabled="cancellingProject"
                @click="onCancelProject"
              >
                {{ cancellingProject ? '...' : 'Annuler' }}
              </button>
              <button
                v-if="proj.status === 'available'"
                type="button"
                class="btn btn-primary btn-sm"
                :class="{ 'btn-available': startingId !== proj.id && canAffordProject(proj) }"
                :disabled="startingId === proj.id || !canAffordProject(proj)"
                @click="onStartProject(proj.id)"
              >
                {{ startingId === proj.id ? '...' : 'Lancer' }}
              </button>
            </div>
          </div>
        </section>

        <section class="card">
          <h2>Bureaux Holding</h2>
          <p v-if="officesData" class="meta">Cap : {{ officesData.employeeCap ?? 20 }}</p>
          <div v-if="officesLoading" class="meta">Chargement…</div>
          <div v-else class="offices-list">
            <div
              v-for="off in holdingOffices"
              :key="off.key"
              class="office-item"
            >
              <span class="off-name">{{ off.name }} ({{ off.owned }})</span>
              <span v-if="off.effectDescription" class="off-effect">{{ off.effectDescription }}</span>
              <span v-else-if="off.capIncrease" class="off-effect">+{{ off.capIncrease }} cap</span>
              <button
                v-if="off.canBuy"
                type="button"
                class="btn btn-primary btn-sm"
                :class="{ 'btn-available': buyingOfficeId !== off.key && canAffordOffice(off) }"
                :disabled="buyingOfficeId === off.key || !canAffordOffice(off)"
                @click="onBuyOffice(off.key)"
              >
                {{ buyingOfficeId === off.key ? '...' : `Acheter (${formatCost(off.nextCost)})` }}
              </button>
              <span v-else class="meta">Max atteint</span>
            </div>
          </div>
        </section>
      </div>

      <!-- Bas de page : Parts + Infrastructures (repliés par défaut) -->
      <div class="bottom-row">
        <section class="card collapsible-card">
          <button type="button" class="collapsible-header" :aria-expanded="showParts" @click="showParts = !showParts">
            <span class="collapsible-icon" aria-hidden="true">{{ showParts ? '▼' : '▶' }}</span>
            <h2 class="collapsible-title">Parts holding</h2>
          </button>
          <div v-show="showParts" class="collapsible-body">
          <div v-if="sharesLoading" class="meta">Chargement…</div>
          <p v-else-if="sharesData?.noInvestmentYet" class="meta">
            Aucun membre n'a encore investi.
          </p>
          <div v-else class="shares-table">
            <div class="shares-header">
              <span>Membre</span>
              <span>Investissement</span>
              <span>Parts</span>
            </div>
            <div
              v-for="s in sharesSortedByInvestment"
              :key="s.userId"
              class="shares-row"
            >
              <span>{{ s.pseudo ?? 'Joueur #' + s.userId }}</span>
              <span>{{ formatInvestmentValue(s.value) }}</span>
              <div class="share-bar-wrap">
                <div
                  class="share-bar"
                  :style="{ width: Math.min(100, s.sharePercent || 0) + '%' }"
                />
                <span class="share-pct">{{ formatPercent(s.sharePercent) }} %</span>
              </div>
            </div>
            <div class="shares-total-row">
              <span class="shares-total-label">Total :</span>
              <span>{{ formatInvestmentValue(sharesData?.totalInvestmentValue) }}</span>
              <span></span>
            </div>
            <template v-if="(sharesData?.formerMembers ?? []).length > 0">
              <div class="shares-former-title">Ex Membres</div>
              <p class="shares-former-desc">Avec leur investissement et leurs parts.</p>
              <div
                v-for="fm in sharesData.formerMembers"
                :key="fm.userId"
                class="shares-row shares-row-former"
              >
                <span>{{ fm.pseudo ?? 'Joueur #' + fm.userId }}</span>
                <span>{{ formatInvestmentValue(fm.value) }}</span>
                <div class="share-bar-wrap">
                  <div
                    class="share-bar share-bar-former"
                    :style="{ width: Math.min(100, fm.sharePercent || 0) + '%' }"
                  />
                  <span class="share-pct">{{ formatPercent(fm.sharePercent) }} %</span>
                </div>
              </div>
            </template>
          </div>
          </div>
        </section>

        <section class="card collapsible-card">
          <button type="button" class="collapsible-header" :aria-expanded="showInfra" @click="showInfra = !showInfra">
            <span class="collapsible-icon" aria-hidden="true">{{ showInfra ? '▼' : '▶' }}</span>
            <h2 class="collapsible-title">Infrastructures</h2>
          </button>
          <div v-show="showInfra" class="collapsible-body">
          <div v-if="infraLoading" class="meta">Chargement…</div>
          <div v-else class="infra-list">
            <div
              v-for="infra in infrastructures"
              :key="infra.keyName"
              class="infra-item"
            >
              <span class="infra-name">{{ infra.name }} ({{ infra.quantity ?? 0 }})</span>
              <button
                v-if="canBuyInfrastructure"
                type="button"
                class="btn btn-primary btn-sm"
                :class="{ 'btn-available': buyingId !== infra.keyName && canAffordInfra(infra) }"
                :disabled="buyingId === infra.keyName || !canAffordInfra(infra)"
                @click="onBuy(infra.keyName)"
              >
                {{ buyButtonLabel(infra) }}
              </button>
            </div>
            <p v-if="!infrastructures.length" class="meta">Aucune infrastructure disponible.</p>
          </div>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useGameStore } from '../stores/gameStore.js';
import { useHoldingStore } from '../stores/holdingStore.js';
import { useAuthStore } from '../stores/authStore.js';
import { formatTime, formatDurationHMS } from '../helpers/format.js';

const gameStore = useGameStore();
const holdingStore = useHoldingStore();
const authStore = useAuthStore();

const infrastructures = ref([]);
const infraLoading = ref(false);
const buyingId = ref(null);
const holdingEmployees = ref([]);
const employeesLoading = ref(false);
const hiringId = ref(null);
const holdingProjects = ref([]);
const projectsLoading = ref(false);
const startingId = ref(null);
const cancellingProject = ref(false);
/** Compte à rebours live : fin du projet en cours (ms, côté client). */
const holdingProjectEndMs = ref(null);
const holdingCountdownSec = ref(0);
let holdingCountdownIntervalId = null;
const holdingOffices = ref([]);
const officesData = ref(null);
const officesLoading = ref(false);
const buyingOfficeId = ref(null);
const sharesData = ref(null);
const sharesLoading = ref(false);
const showTranches = ref(false);
const showParts = ref(false);
const showInfra = ref(false);

const hc = computed(() => gameStore.holding?.holdingCompany ?? null);
const atCap = computed(
  () => (hc.value?.employeeCount ?? 0) >= (hc.value?.employeeCap ?? 20)
);

/** Parts triées par investissement décroissant (plus gros investisseur en premier). */
const sharesSortedByInvestment = computed(() => {
  const shares = sharesData.value?.shares ?? [];
  return [...shares].sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0));
});

/** True si le membre peut acheter des infrastructures (parts ≤ moyenne 100/nb membres). */
const canBuyInfrastructure = computed(() => {
  const shares = sharesData.value?.shares ?? [];
  if (shares.length === 0) return true;
  const memberCount = shares.length;
  const averageShare = 100 / memberCount;
  const myShare = shares.find((s) => Number(s.userId) === Number(authStore.userId))?.sharePercent ?? 0;
  return myShare <= averageShare;
});

/** Projet holding en cours (pour le compte à rebours live). */
const holdingProjectInProgress = computed(() =>
  holdingProjects.value.find((p) => p.status === 'in_progress') ?? null
);

function tickHoldingCountdown() {
  if (holdingProjectEndMs.value == null) return;
  const remaining = Math.max(0, Math.floor((holdingProjectEndMs.value - Date.now()) / 1000));
  holdingCountdownSec.value = remaining;
  if (remaining <= 0) {
    if (holdingCountdownIntervalId != null) {
      clearInterval(holdingCountdownIntervalId);
      holdingCountdownIntervalId = null;
    }
    holdingProjectEndMs.value = null;
    fetchAll();
  }
}

function formatProd(val) {
  const n = Number(val ?? 0);
  if (n === 0) return '0';
  if (n >= 1) return n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  return n.toFixed(3);
}

function formatCost(c) {
  if (!c) return '—';
  const parts = [];
  if ((c.euros_cents ?? 0) > 0) parts.push(`${Math.floor(c.euros_cents / 100).toLocaleString('fr-FR')} €`);
  if ((c.skill ?? 0) > 0) parts.push(`${Number(c.skill).toLocaleString('fr-FR')} comp.`);
  if ((c.reputation ?? 0) > 0) parts.push(`${Number(c.reputation).toLocaleString('fr-FR')} rép.`);
  return parts.length ? parts.join(' + ') : 'Gratuit';
}

function formatProjectCost(proj) {
  if (!proj) return '—';
  return formatCost({
    euros_cents: proj.cost_euros_cents,
    skill: proj.cost_skill,
    reputation: proj.cost_reputation,
  });
}

function formatInvestmentValue(val) {
  return Number(val ?? 0).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
}

function formatPercent(val) {
  return Number(val ?? 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatEurosNum(euros) {
  return Number(euros ?? 0).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function canAffordEmployee(emp) {
  const cost = emp.nextCost ?? {};
  if ((cost.euros_cents ?? 0) > 0 && gameStore.euros < cost.euros_cents / 100) return false;
  if ((cost.skill ?? 0) > 0 && gameStore.skill < cost.skill) return false;
  if ((cost.reputation ?? 0) > 0 && gameStore.reputation < cost.reputation) return false;
  return true;
}

function canAffordProject(proj) {
  if ((proj.cost_euros_cents ?? 0) > 0 && gameStore.euros < proj.cost_euros_cents / 100) return false;
  if ((proj.cost_skill ?? 0) > 0 && gameStore.skill < proj.cost_skill) return false;
  if ((proj.cost_reputation ?? 0) > 0 && gameStore.reputation < proj.cost_reputation) return false;
  return true;
}

function canAffordOffice(off) {
  const cost = off.nextCost ?? {};
  if ((cost.euros_cents ?? 0) > 0 && gameStore.euros < cost.euros_cents / 100) return false;
  if ((cost.skill ?? 0) > 0 && gameStore.skill < cost.skill) return false;
  if ((cost.reputation ?? 0) > 0 && gameStore.reputation < cost.reputation) return false;
  return true;
}

function formatInfraCost(infra) {
  const euros = infra.costEuros ?? (infra.costEurosCents ?? 0) / 100;
  const skill = infra.costSkill ?? 0;
  const parts = [];
  if (euros > 0) parts.push(`${formatEurosNum(euros)} €`);
  if (skill > 0) parts.push(`${formatEurosNum(skill)} comp.`);
  return parts.length ? parts.join(' + ') : '—';
}

function canAffordInfra(infra) {
  const euros = infra.costEuros ?? (infra.costEurosCents ?? 0) / 100;
  const skill = infra.costSkill ?? 0;
  if (euros > 0 && (gameStore.euros ?? 0) < euros) return false;
  if (skill > 0 && (gameStore.skill ?? 0) < skill) return false;
  return true;
}

function buyButtonLabel(infra) {
  if (buyingId.value === infra.keyName) return '...';
  return `Acheter (${formatInfraCost(infra)})`;
}

async function refreshGameState() {
  await gameStore.fetchGameState();
}

async function fetchAll() {
  if (!gameStore.holding) return;
  infraLoading.value = true;
  employeesLoading.value = true;
  projectsLoading.value = true;
  officesLoading.value = true;
  sharesLoading.value = true;
  try {
    const [infra, emp, proj, off, shares] = await Promise.all([
      holdingStore.fetchInfrastructures(),
      holdingStore.fetchHoldingEmployees(),
      holdingStore.fetchHoldingProjects(),
      holdingStore.fetchHoldingOffices(),
      holdingStore.fetchHoldingShares(),
    ]);
    infrastructures.value = infra?.infrastructures ?? infra ?? [];
    holdingEmployees.value = emp?.employees ?? [];
    holdingProjects.value = proj?.projects ?? [];
    holdingOffices.value = off?.offices ?? [];
    officesData.value = off ?? null;
    sharesData.value = shares ?? null;
  } finally {
    infraLoading.value = false;
    employeesLoading.value = false;
    projectsLoading.value = false;
    officesLoading.value = false;
    sharesLoading.value = false;
  }
}

async function onBuy(keyName) {
  buyingId.value = keyName;
  try {
    await holdingStore.buyInfrastructure(keyName);
    await refreshGameState();
    await fetchAll();
  } finally {
    buyingId.value = null;
  }
}

async function onHireEmployee(employeeTypeId) {
  hiringId.value = employeeTypeId;
  try {
    const data = await holdingStore.hireHoldingEmployee(employeeTypeId);
    if (data?.euros != null) gameStore.euros = data.euros;
    if (data?.skill != null) gameStore.skill = data.skill;
    if (data?.reputation != null) gameStore.reputation = data.reputation;
    await refreshGameState();
    const emp = await holdingStore.fetchHoldingEmployees();
    holdingEmployees.value = emp?.employees ?? [];
  } finally {
    hiringId.value = null;
  }
}

async function onStartProject(projectId) {
  startingId.value = projectId;
  try {
    await holdingStore.startHoldingProject(projectId);
    await refreshGameState();
    const proj = await holdingStore.fetchHoldingProjects();
    holdingProjects.value = proj?.projects ?? [];
  } finally {
    startingId.value = null;
  }
}

async function onCancelProject() {
  cancellingProject.value = true;
  try {
    await holdingStore.cancelHoldingProject();
    await refreshGameState();
    const proj = await holdingStore.fetchHoldingProjects();
    holdingProjects.value = proj?.projects ?? [];
  } finally {
    cancellingProject.value = null;
  }
}

async function onBuyOffice(officeKey) {
  buyingOfficeId.value = officeKey;
  try {
    await holdingStore.buyHoldingOffice(officeKey);
    await refreshGameState();
    const off = await holdingStore.fetchHoldingOffices();
    holdingOffices.value = off?.offices ?? [];
    officesData.value = off ?? null;
    const shares = await holdingStore.fetchHoldingShares();
    sharesData.value = shares;
  } finally {
    buyingOfficeId.value = null;
  }
}

onMounted(() => {
  if (gameStore.holding) fetchAll();
});

watch(() => gameStore.holding, (h) => {
  if (h) fetchAll();
}, { immediate: false });

watch(
  holdingProjectInProgress,
  (proj) => {
    if (holdingCountdownIntervalId != null) {
      clearInterval(holdingCountdownIntervalId);
      holdingCountdownIntervalId = null;
    }
    holdingProjectEndMs.value = null;
    holdingCountdownSec.value = 0;
    if (proj) {
      const sec = Math.max(0, proj.remainingTimeSec ?? 0);
      holdingProjectEndMs.value = Date.now() + sec * 1000;
      holdingCountdownSec.value = Math.floor(sec);
      holdingCountdownIntervalId = setInterval(tickHoldingCountdown, 1000);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (holdingCountdownIntervalId != null) {
    clearInterval(holdingCountdownIntervalId);
    holdingCountdownIntervalId = null;
  }
});
</script>

<style scoped>
.page {
  width: 100%;
  max-width: none;
  margin: 0 -0.5rem;
  padding: 0 0.1rem;
}

.holding-name {
  font-size: 0.9rem;
  margin-bottom: 1rem;
}

.production-card {
  margin-bottom: 1rem;
}

.card {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

.encart-rentabilite {
  margin-bottom: 1rem;
  background: transparent !important;
  border: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

.encart-rentabilite h2 {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
}

.collapsible-card {
  overflow: hidden;
}

.collapsible-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.5rem 0;
  margin: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  list-style: none;
}

.collapsible-icon {
  flex-shrink: 0;
  font-size: 0.75rem;
  opacity: 0.8;
}

.collapsible-title {
  margin: 0;
  font-size: 1rem;
}

.collapsible-body {
  padding-top: 0.25rem;
  margin-top: 0;
}

.tranches-list {
  list-style: none;
  padding: 0;
  margin: 0.5rem 0 0 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.tranches-list li {
  margin-bottom: 0.35rem;
  padding-left: 0;
}

.tranche-range {
  color: var(--text-muted);
  font-size: 0.85em;
}

.your-tier {
  margin-top: 0.75rem;
  margin-bottom: 0;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border);
}

.production-two-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2rem;
}

@media (max-width: 600px) {
  .production-two-cols {
    grid-template-columns: 1fr;
  }
}

.production-col h2 {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
}

.three-cols {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1rem;
}

@media (max-width: 900px) {
  .three-cols {
    grid-template-columns: 1fr;
  }
}

.bottom-row {
  display: grid;
  grid-template-columns: minmax(180px, 465px) 1fr;
  gap: 1rem;
}

@media (max-width: 700px) {
  .bottom-row {
    grid-template-columns: 1fr;
  }
}

.production-grid {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.prod-item {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.prod-label {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.prod-value {
  font-weight: 600;
}

.employee-grid,
.projects-list,
.offices-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.employee-item,
.project-item,
.office-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.emp-name,
.off-name {
  flex: 1;
  min-width: 120px;
}

.emp-cost,
.off-effect,
.project-meta {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.project-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.project-status {
  font-size: 0.8rem;
  color: var(--accent-hover);
}

.project-status.blocked {
  color: var(--text-muted);
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.8rem;
}

.shares-table {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.shares-header {
  display: grid;
  grid-template-columns: 1fr 1fr 120px;
  gap: 0.5rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.shares-row {
  display: grid;
  grid-template-columns: 1fr 1fr 120px;
  gap: 0.5rem;
  align-items: center;
  font-size: 0.9rem;
}

.shares-total-row {
  display: grid;
  grid-template-columns: 1fr 1fr 120px;
  gap: 0.5rem;
  align-items: center;
  font-size: 0.9rem;
  margin-top: 0.5rem;
  padding-top: 0.35rem;
  border-top: 1px solid var(--border);
}

.shares-total-label {
  font-weight: 600;
  color: var(--text);
}

.shares-former-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted);
  margin-top: 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--border);
}
.shares-former-desc {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin: 0.2rem 0 0.35rem 0;
}

.shares-row-former {
  opacity: 0.85;
  font-size: 0.85rem;
}

.share-bar-former {
  opacity: 0.7;
}

.share-bar-wrap {
  position: relative;
  height: 1.2rem;
  background: rgba(30, 41, 59, 0.8);
  border-radius: 4px;
  overflow: hidden;
}

.share-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: var(--accent-bg);
  border-radius: 4px;
}

.share-pct {
  position: relative;
  z-index: 1;
  font-size: 0.75rem;
  padding: 0 0.3rem;
  color: var(--text);
}

.infra-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.infra-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.infra-name {
  flex: 1;
  min-width: 120px;
}

.btn-primary {
  padding: 0.35rem 0.6rem;
  font-size: 0.85rem;
  border-radius: 6px;
  border: 2px solid var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.btn-primary.btn-available {
  background: #16a34a;
  border-color: #15803d;
  color: #fff;
}

.btn-primary.btn-available:hover:not(:disabled) {
  background: #15803d;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
