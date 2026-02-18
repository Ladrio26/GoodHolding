<template>
  <div class="production-detail">
    <h1>Détail de la production</h1>

    <template v-if="!authStore.isAuthenticated">
      <p class="auth-required">Connectez-vous pour voir le détail de votre production.</p>
    </template>

    <template v-else-if="breakdown">
      <section class="card stat-card home-overview">
        <div class="home-stat-row">
          <div class="home-stat-block">
            <div class="stat-card-title">Trésorerie</div>
            <div class="stat-card-value glow">{{ formatProd(gameStore.production?.eurosPerSec ?? 0) }} €/h</div>
          </div>
          <div class="home-stat-block">
            <div class="stat-card-title">Compétences</div>
            <div class="stat-card-value">{{ formatProd(gameStore.production?.skillPerSec ?? 0) }} /h</div>
          </div>
          <div class="home-stat-block">
            <div class="stat-card-title">Réputation</div>
            <div class="stat-card-value">{{ formatProd(gameStore.production?.reputationPerSec ?? 0) }} /h</div>
          </div>
          <div class="home-stat-block">
            <div class="stat-card-title">Employés</div>
            <div class="stat-card-value">{{ animatedEmployeeTotal.toLocaleString('fr-FR') }}</div>
          </div>
        </div>
        <div class="home-chart-wrapper">
          <canvas ref="dashboardChartCanvas" class="home-chart"></canvas>
        </div>
      </section>

      <section class="card section-companies">
        <h2>Production par entreprise</h2>
        <div v-if="breakdown.companies && breakdown.companies.length > 0" class="companies-list">
          <div
            v-for="c in breakdown.companies"
            :key="c.id"
            class="company-row"
          >
            <span class="company-name">{{ c.name }}</span>
            <span class="company-employees">{{ (c.employeeCount ?? 0).toLocaleString('fr-FR') }} employé(s)</span>
            <span class="company-prod">
              {{ formatProd(c.eurosPerSec) }} €/h ·
              {{ formatProd(c.skillPerSec) }} comp./h ·
              {{ formatProd(c.reputationPerSec) }} rép./h
            </span>
          </div>
          <div class="company-row company-row-total">
            <span class="company-name">Total</span>
            <span class="company-employees">{{ animatedEmployeeTotal.toLocaleString('fr-FR') }} employé(s)</span>
            <span class="company-prod">
              {{ formatProd(productionOwnCompanies.eurosPerSec ?? 0) }} €/h ·
              {{ formatProd(productionOwnCompanies.skillPerSec ?? 0) }} comp./h ·
              {{ formatProd(productionOwnCompanies.reputationPerSec ?? 0) }} rép./h
            </span>
          </div>
        </div>
        <p v-else class="empty">Aucune entreprise.</p>
      </section>

      <section class="card section-bonuses">
        <h2>Bonus globaux (projets, spécialisations, holding)</h2>
        <div class="bonuses-grid">
          <div class="bonus-item">
            <span class="bonus-label">Prod. globale</span>
            <span class="bonus-value">{{ bonusPercent(breakdown.projectBonuses.productionGlobalMultiplier) }}</span>
          </div>
          <div class="bonus-item">
            <span class="bonus-label">€</span>
            <span class="bonus-value">{{ bonusPercent(breakdown.projectBonuses.prodEurosMultiplier) }}</span>
          </div>
          <div class="bonus-item">
            <span class="bonus-label">Compétences</span>
            <span class="bonus-value">{{ bonusPercent(breakdown.projectBonuses.prodSkillMultiplier) }}</span>
          </div>
          <div class="bonus-item">
            <span class="bonus-label">Réputation</span>
            <span class="bonus-value">{{ bonusPercent(breakdown.projectBonuses.prodRepMultiplier) }}</span>
          </div>
          <div class="bonus-item">
            <span class="bonus-label">Réputation (×)</span>
            <span class="bonus-value">{{ bonusPercent(breakdown.projectBonuses.reputationMultiplier) }}</span>
          </div>
          <div v-if="(breakdown.projectBonuses.prodExponentialPer50 ?? 0) > 0" class="bonus-item">
            <span class="bonus-label">Exponentiel</span>
            <span class="bonus-value">+{{ exponentialBonusPercent }} %</span>
          </div>
          <div v-if="(breakdown.projectBonuses.projectManagerPercent ?? 0) > 0" class="bonus-item">
            <span class="bonus-label">Chef de projet</span>
            <span class="bonus-value">+{{ breakdown.projectBonuses.projectManagerPercent }} %</span>
          </div>
        </div>
      </section>

      <section class="card section-offices">
        <h2>Bonus des bureaux</h2>
        <p class="offices-desc">Les bonus bureaux (Salle de pause, Cafeteria, Open Space) sont inclus dans la production de chaque entreprise.</p>
        <div v-if="hasOfficeBonus" class="offices-list">
          <div
            v-for="c in breakdown.companies"
            :key="c.id"
            class="office-row"
          >
            <span class="office-company">{{ c.name }}</span>
            <span class="office-bonus">
              <template v-if="(c.officeBonus?.commercial ?? 1) > 1">Commerciaux +{{ ((c.officeBonus.commercial - 1) * 100).toFixed(0) }}%</template>
              <template v-if="(c.officeBonus?.engineer ?? 1) > 1">{{ (c.officeBonus?.commercial ?? 1) > 1 ? ' · ' : '' }}Ingénieurs +{{ ((c.officeBonus.engineer - 1) * 100).toFixed(0) }}%</template>
              <template v-if="(c.officeBonus?.marketing ?? 1) > 1">{{ ((c.officeBonus?.commercial ?? 1) > 1 || (c.officeBonus?.engineer ?? 1) > 1) ? ' · ' : '' }}Marketing +{{ ((c.officeBonus.marketing - 1) * 100).toFixed(0) }}%</template>
              <template v-if="(c.officeBonus?.commercial ?? 1) <= 1 && (c.officeBonus?.engineer ?? 1) <= 1 && (c.officeBonus?.marketing ?? 1) <= 1">—</template>
            </span>
          </div>
        </div>
      </section>

      <section v-if="holdingSharesForDisplay.length > 0" class="card section-holding">
        <h2>Part de l'entreprise holding</h2>
        <div
          v-for="hs in holdingSharesForDisplay"
          :key="hs.holdingId"
          class="holding-share-row"
        >
          <span class="holding-share-name">{{ hs.holdingName }} :</span>
          <span class="holding-share-prod">
            Part de l'entreprise : {{ formatProd(hs.eurosPerSec) }} €/h ·
            {{ formatProd(hs.skillPerSec) }} comp./h ·
            {{ formatProd(hs.reputationPerSec) }} rép./h
          </span>
        </div>
      </section>

      <section class="card section-total">
        <h2>Total (nos entreprises)</h2>
        <div class="total-prod">
          {{ formatProd(productionOwnCompanies.eurosPerSec ?? 0) }} €/h ·
          {{ formatProd(productionOwnCompanies.skillPerSec ?? 0) }} comp./h ·
          {{ formatProd(productionOwnCompanies.reputationPerSec ?? 0) }} rép./h
        </div>
      </section>

      <section class="card section-notifications">
        <h2>Notifications navigateur 🔔</h2>
        <p v-if="!pushStatus?.supported" class="notif-unsupported">
          Les notifications push ne sont pas supportées par votre navigateur.
        </p>
        <template v-else>
          <p class="notif-status">
            Permission : <strong>{{ pushStatus?.permission === 'granted' ? 'accordée' : pushStatus?.permission === 'denied' ? 'refusée' : 'non demandée' }}</strong>
            <br v-if="pushStatus?.enabled" />
            <span v-if="pushStatus?.enabled" class="notif-active">Actif</span>
          </p>
          <p v-if="pushError" class="notif-error">{{ pushError }}</p>
          <div class="notif-actions">
            <button
              v-if="!pushStatus?.enabled"
              type="button"
              class="btn-notif"
              :disabled="pushLoading || pushStatus?.permission === 'denied'"
              @click="onEnableNotifications"
            >
              {{ pushLoading ? '…' : 'Activer les notifications' }}
            </button>
            <button
              v-else
              type="button"
              class="btn-notif btn-notif-disable"
              :disabled="pushLoading"
              @click="onDisableNotifications"
            >
              {{ pushLoading ? '…' : 'Désactiver' }}
            </button>
          </div>
          <p v-if="pushStatus?.permission === 'default'" class="notif-hint">
            Les notifications nécessitent HTTPS en production.
          </p>
        </template>
      </section>
    </template>

    <template v-else>
      <p class="loading">Chargement…</p>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { useGameStore } from '../stores/gameStore.js';
import { useAuthStore } from '../stores/authStore.js';
import * as pushService from '../services/push.js';
import Chart from 'chart.js/auto';

const gameStore = useGameStore();
const authStore = useAuthStore();
const pushStatus = ref(null);
const pushLoading = ref(false);
const pushError = ref('');

const breakdown = computed(() => gameStore.productionBreakdown);
const animatedEmployeeTotal = ref(0);

// Dashboard premium : stats animées + graphique
const displayEuros = ref(0);
const displaySkill = ref(0);
const displayReputation = ref(0);
const dashboardChartCanvas = ref(null);
let dashboardChartInstance = null;

/** Liste des parts holding à afficher (une ligne par holding où l'utilisateur a des parts). */
const holdingSharesForDisplay = computed(() => {
  const list = breakdown.value?.holdingShares ?? [];
  return list.filter(
    (hs) =>
      (hs.eurosPerSec ?? 0) > 0 ||
      (hs.skillPerSec ?? 0) > 0 ||
      (hs.reputationPerSec ?? 0) > 0
  );
});

/** Production totale de nos entreprises uniquement (sans les parts holding). Utilisé pour le total affiché. */
const productionOwnCompanies = computed(() => {
  const p = gameStore.production;
  const shares = breakdown.value?.holdingShares ?? [];
  if (!p) return { eurosPerSec: 0, skillPerSec: 0, reputationPerSec: 0 };
  const sumEur = shares.reduce((s, h) => s + (h.eurosPerSec ?? 0), 0);
  const sumSkill = shares.reduce((s, h) => s + (h.skillPerSec ?? 0), 0);
  const sumRep = shares.reduce((s, h) => s + (h.reputationPerSec ?? 0), 0);
  if (sumEur === 0 && sumSkill === 0 && sumRep === 0) {
    return {
      eurosPerSec: p.eurosPerSec ?? 0,
      skillPerSec: p.skillPerSec ?? 0,
      reputationPerSec: p.reputationPerSec ?? 0,
    };
  }
  return {
    eurosPerSec: Math.max(0, (p.eurosPerSec ?? 0) - sumEur),
    skillPerSec: Math.max(0, (p.skillPerSec ?? 0) - sumSkill),
    reputationPerSec: Math.max(0, (p.reputationPerSec ?? 0) - sumRep),
  };
});

/** +X % exponentiel appliqué selon le total d'employés du joueur (toutes entreprises, tranches de 50). */
const exponentialBonusPercent = computed(() => {
  const per50 = breakdown.value?.projectBonuses?.prodExponentialPer50 ?? 0;
  if (per50 <= 0) return '0';
  const totalEmp = gameStore.totalEmployeeCount ?? gameStore.employeeCount ?? 0;
  const tranches = Math.floor(totalEmp / 50);
  const percent = per50 * 100 * tranches;
  return percent.toFixed(1);
});

const hasOfficeBonus = computed(() => {
  const companies = breakdown.value?.companies ?? [];
  return companies.some(
    (c) =>
      (c.officeBonus?.commercial ?? 1) > 1 ||
      (c.officeBonus?.engineer ?? 1) > 1 ||
      (c.officeBonus?.marketing ?? 1) > 1
  );
});

async function refreshPushStatus() {
  if (!authStore.isAuthenticated) return;
  try {
    pushStatus.value = await pushService.getSubscriptionStatus();
    pushError.value = '';
  } catch {
    pushStatus.value = null;
  }
}

async function onEnableNotifications() {
  pushLoading.value = true;
  pushError.value = '';
  try {
    await pushService.subscribeUser();
    await refreshPushStatus();
  } catch (e) {
    pushError.value = e?.message || 'Erreur lors de l\'activation.';
    if (e?.message?.includes('HTTPS')) {
      pushError.value = 'Les notifications nécessitent HTTPS (sauf en localhost).';
    }
  } finally {
    pushLoading.value = false;
  }
}

async function onDisableNotifications() {
  pushLoading.value = true;
  pushError.value = '';
  try {
    await pushService.unsubscribeUser();
    await refreshPushStatus();
  } catch (e) {
    pushError.value = e?.message || 'Erreur lors de la désactivation.';
  } finally {
    pushLoading.value = false;
  }
}

onMounted(() => {
  if (authStore.isAuthenticated) {
    gameStore
      .fetchGameState()
      .catch(() => {})
      .finally(() => {
        initAnimatedStats();
        initDashboardChart();
      });
    refreshPushStatus();
  }
});

onBeforeUnmount(() => {
  if (dashboardChartInstance) {
    dashboardChartInstance.destroy();
    dashboardChartInstance = null;
  }
});

watch(
  () => gameStore.totalEmployeeCount ?? gameStore.employeeCount ?? 0,
  (newVal, oldVal) => {
    const start = Number(oldVal ?? 0);
    const end = Number(newVal ?? 0);
    const duration = 600;
    const base = performance.now();
    function step(ts) {
      const p = Math.min((ts - base) / duration, 1);
      animatedEmployeeTotal.value = Math.floor(start + (end - start) * p);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  },
  { immediate: true }
);

function animateRef(targetRef, to, duration = 700) {
  const from = Number(targetRef.value || 0);
  const target = Number(to || 0);
  if (duration <= 0) {
    targetRef.value = target;
    return;
  }
  const start = performance.now();
  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const value = from + (target - from) * progress;
    targetRef.value = Math.floor(value);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function initAnimatedStats() {
  const euros = Math.floor(Number(gameStore.euros ?? 0));
  const skill = Math.floor(Number(gameStore.skill ?? 0));
  const reputation = Math.floor(Number(gameStore.reputation ?? 0));
  animateRef(displayEuros, euros, 800);
  animateRef(displaySkill, skill, 800);
  animateRef(displayReputation, reputation, 800);
}

function initDashboardChart() {
  if (!dashboardChartCanvas.value) return;
  const ctx = dashboardChartCanvas.value.getContext('2d');
  if (!ctx) return;
  const p = gameStore.production || {};
  const eurosPerHour = Number(p.eurosPerSec ?? 0) * 3600;
  const skillPerHour = Number(p.skillPerSec ?? 0) * 3600;
  const repPerHour = Number(p.reputationPerSec ?? 0) * 3600;
  const data = [eurosPerHour, skillPerHour, repPerHour];

  if (dashboardChartInstance) {
    dashboardChartInstance.destroy();
  }

  dashboardChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['€ / h', 'Compétences / h', 'Réputation / h'],
      datasets: [
        {
          data,
          backgroundColor: [
            'rgba(251, 191, 36, 0.9)',
            'rgba(56, 189, 248, 0.9)',
            'rgba(251, 113, 133, 0.9)',
          ],
          borderRadius: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.97)',
          borderColor: 'rgba(148, 163, 184, 0.4)',
          borderWidth: 1,
          padding: 8,
          displayColors: false,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: '#e5e7eb',
            font: { size: 11 },
          },
        },
        y: {
          grid: {
            color: 'rgba(148, 163, 184, 0.16)',
            drawBorder: false,
          },
          ticks: {
            color: '#9ca3af',
            font: { size: 10 },
          },
        },
      },
    },
  });
}

function formatProd(perSec) {
  const v = Number(perSec ?? 0);
  const perHour = v * 3600;
  if (perHour >= 1000000) return (perHour / 1000000).toFixed(1) + ' M';
  if (perHour >= 1000) return (perHour / 1000).toFixed(1) + ' k';
  if (perHour >= 1) return perHour.toFixed(1);
  return perHour.toFixed(2);
}

function bonusPercent(value, isReduction = false) {
  if (value == null) return '0 %';
  if (isReduction) return `${(Number(value) * 100).toFixed(1)} %`;
  return `+${((Number(value) - 1) * 100).toFixed(1)} %`;
}
</script>

<style scoped>
.production-detail {
  padding: 0.25rem 0 1rem;
}

.production-detail h1 {
  margin: 0 0 0.5rem 0;
  font-size: 1.25rem;
}

.card {
  margin-bottom: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
}

.card h2 {
  margin: 0 0 0.35rem 0;
  font-size: 0.95rem;
}

.auth-required,
.loading,
.empty {
  color: var(--text-muted);
  margin: 0.5rem 0;
}

.home-overview {
  margin-bottom: 0.75rem;
}

.home-stat-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.home-stat-block .stat-card-value {
  font-size: 1.4rem;
}

.home-chart-wrapper {
  position: relative;
  height: 190px;
  margin-top: 0.25rem;
}

.home-chart {
  width: 100%;
  height: 100%;
}

@media (max-width: 900px) {
  .home-stat-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.companies-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.company-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.5rem;
}

.company-name {
  font-weight: 600;
  min-width: 8rem;
}

.company-employees {
  font-size: 0.9rem;
  color: var(--text-muted);
  min-width: 6rem;
}

.company-prod {
  font-size: 0.9rem;
  color: var(--text-muted);
}

.company-row-total {
  margin-top: 0.35rem;
  padding-top: 0.35rem;
  border-top: 1px solid var(--border);
}

.company-row-total .company-name,
.company-row-total .company-employees,
.company-row-total .company-prod {
  font-weight: 600;
  color: var(--text);
}

.bonuses-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
}

.bonus-item {
  display: flex;
  gap: 0.35rem;
  font-size: 0.9rem;
}

.bonus-label {
  color: var(--text-muted);
}

.bonus-value {
  font-weight: 600;
}

.offices-desc {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin: 0 0 0.5rem 0;
}

.offices-list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.office-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 0.9rem;
}

.office-company {
  font-weight: 500;
  min-width: 8rem;
}

.office-bonus {
  color: var(--text-muted);
}

.holding-share-row {
  padding: 0.25rem 0;
  border-bottom: 1px solid var(--border);
}
.holding-share-row:last-child {
  border-bottom: none;
}
.holding-share-name {
  font-weight: 600;
  margin-right: 0.35rem;
}
.holding-share-prod {
  font-size: 0.95rem;
}
.holding-prod,
.total-prod {
  font-size: 1rem;
  font-weight: 600;
}

.total-prod {
  color: var(--accent-hover);
}

.section-notifications h2 {
  font-size: 0.95rem;
}

.notif-unsupported,
.notif-status,
.notif-hint {
  font-size: 0.9rem;
  color: var(--text-muted);
  margin: 0 0 0.5rem 0;
}

.notif-active {
  color: var(--success, #34d399);
}

.notif-error {
  color: var(--danger, #f87171);
  font-size: 0.85rem;
  margin: 0 0 0.5rem 0;
}

.notif-actions {
  margin-top: 0.5rem;
}

.btn-notif {
  padding: 0.4rem 0.8rem;
  font-size: 0.9rem;
  border-radius: 6px;
  border: 1px solid var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
}

.btn-notif:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.btn-notif:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-notif-disable {
  border-color: var(--text-muted);
  background: transparent;
  color: var(--text-muted);
}
</style>
