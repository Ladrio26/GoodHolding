<template>
  <div class="page">
    <h1>Recruter des employés</h1>

    <p v-if="error" class="error">{{ error }}</p>

    <div class="employee-grid">
      <template v-for="emp in orderedEmployees" :key="emp.id">
        <!-- Ligne 1 : Commercial, Ingénieur, Responsable Marketing (avec image) -->
        <section
          v-if="getEmployeeImage(emp.key_name)"
          class="employee-card"
          :class="{ 'employee-card--marketing': emp.key_name === 'marketing' }"
        >
          <div
            class="employee-card-bg"
            :style="{ backgroundImage: `url(${getEmployeeImage(emp.key_name)})` }"
            aria-hidden="true"
          ></div>
          <div class="employee-card-text">
            <div class="employee-card-line employee-card-name">{{ emp.name }} ({{ emp.ownedQty ?? 0 }})</div>
            <div class="employee-card-line employee-card-cost">Coût : {{ formatCost(emp) }}</div>
            <div v-if="hasBaseProduction(emp)" class="employee-card-line production">
              <span>Production : {{ formatProductionPerHour(emp) }}</span>
              <span v-if="emp.production_per_hour_if_next" class="production-arrow"> → {{ formatProductionPerHourFrom(emp.production_per_hour_if_next) }}</span>
            </div>
            <button
              type="button"
              class="btn-hire"
              :class="{ 'btn-available': hiringId !== emp.id && !atCapForEmployee(emp) && canAfford(emp) }"
              :disabled="hiringId === emp.id || atCapForEmployee(emp) || !canAfford(emp)"
              @click="onHire(emp.id)"
            >
              {{ hireButtonLabel(emp) }}
            </button>
            <div v-if="!canAfford(emp) && !atCapForEmployee(emp) && hiringId !== emp.id && timeToAfford(emp)" class="employee-card-hint">{{ timeToAfford(emp) }}</div>
          </div>
        </section>
        <!-- Lignes 2 et 3 : encarts standard -->
        <section v-else class="card">
          <h3>{{ emp.name }} ({{ emp.ownedQty ?? 0 }}{{ emp.cap != null ? ` / ${emp.cap}` : '' }})</h3>
          <p class="cost">Coût : {{ formatCost(emp) }}</p>
          <div v-if="hasBaseProduction(emp)" class="production">
            <span>Production : {{ formatProductionPerHour(emp) }}</span>
            <span v-if="emp.production_per_hour_if_next" class="production-arrow"> → {{ formatProductionPerHourFrom(emp.production_per_hour_if_next) }}</span>
          </div>
          <p v-else class="description">{{ formatEffect(emp) }}</p>
          <button
            type="button"
            class="btn-hire"
            :class="{ 'btn-available': hiringId !== emp.id && !atCapForEmployee(emp) && canAfford(emp) }"
            :disabled="hiringId === emp.id || atCapForEmployee(emp) || !canAfford(emp)"
            @click="onHire(emp.id)"
          >
            {{ hireButtonLabel(emp) }}
          </button>
          <p v-if="!canAfford(emp) && !atCapForEmployee(emp) && hiringId !== emp.id && timeToAfford(emp)" class="wait-hint">{{ timeToAfford(emp) }}</p>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useEmployeesStore } from '../stores/employeesStore.js';
import { useGameStore } from '../stores/gameStore.js';

const employeesStore = useEmployeesStore();
const gameStore = useGameStore();
const error = ref('');
const hiringId = ref(null);

/** Ordre d’affichage : ligne 1 = Commercial, Ingénieur, Responsable Marketing ; ligne 2 = Chef de service, CTO, Expert ; ligne 3 = Chef de projet, Chercheur */
const orderedEmployeeKeys = [
  'commercial',
  'engineer',
  'marketing',
  'service_manager',
  'cto',
  'expert',
  'project_manager',
  'researcher',
];
const orderedEmployees = computed(() => {
  const list = employeesStore.employees ?? [];
  const byKey = Object.fromEntries(list.map((e) => [e.key_name, e]));
  return orderedEmployeeKeys.map((key) => byKey[key]).filter(Boolean);
});

/** Images pour Commercial, Ingénieur, Responsable Marketing */
const employeeImages = {
  commercial: '/images/Commercial.png',
  engineer: '/images/Ingénieur.png',
  marketing: '/images/ReponsableMarketing.png',
};
function getEmployeeImage(keyName) {
  return employeeImages[keyName] || null;
}

onMounted(() => {
  error.value = '';
  employeesStore.fetchEmployees().catch(() => {
    error.value = 'Impossible de charger la liste.';
  });
});

function formatNumber(num) {
  return Number(num ?? 0).toLocaleString('fr-FR');
}

function formatCost(emp) {
  const parts = [];
  if ((emp.hireCost ?? 0) > 0) parts.push(`${formatNumber(emp.hireCost)} €`);
  if ((emp.hireCostSkill ?? 0) > 0) parts.push(`${formatNumber(emp.hireCostSkill)} comp.`);
  if ((emp.hireCostReputation ?? 0) > 0) parts.push(`${formatNumber(emp.hireCostReputation)} rép.`);
  return parts.length ? parts.join(' et ') : '—';
}

function canAfford(emp) {
  if ((emp.hireCost ?? 0) > (gameStore.euros ?? 0)) return false;
  if ((emp.hireCostSkill ?? 0) > (gameStore.skill ?? 0)) return false;
  if ((emp.hireCostReputation ?? 0) > (gameStore.reputation ?? 0)) return false;
  return true;
}

/** Cap global ou cap spécifique (ex. Chef de projet). */
function atCapForEmployee(emp) {
  if (emp.cap != null) return (emp.ownedQty ?? 0) >= emp.cap;
  return employeesStore.atCap;
}

/** Temps d'attente (avec production actuelle, sans dépenser) pour pouvoir embaucher. Retourne null si calcul impossible. */
function timeToAfford(emp) {
  const costEuros = Number(emp.hireCost ?? 0);
  const costSkill = Number(emp.hireCostSkill ?? 0);
  const costRep = Number(emp.hireCostReputation ?? 0);
  const haveEuros = Number(gameStore.euros ?? 0);
  const haveSkill = Number(gameStore.skill ?? 0);
  const haveRep = Number(gameStore.reputation ?? 0);
  const prodEurosPerSec = Number(gameStore.production?.eurosPerSec ?? 0);
  const prodSkillPerSec = Number(gameStore.production?.skillPerSec ?? 0);
  const prodRepPerSec = Number(gameStore.production?.reputationPerSec ?? 0);

  let maxSec = 0;
  if (costEuros > haveEuros && prodEurosPerSec > 0) {
    const sec = (costEuros - haveEuros) / prodEurosPerSec;
    if (sec > maxSec) maxSec = sec;
  }
  if (costSkill > haveSkill && prodSkillPerSec > 0) {
    const sec = (costSkill - haveSkill) / prodSkillPerSec;
    if (sec > maxSec) maxSec = sec;
  }
  if (costRep > haveRep && prodRepPerSec > 0) {
    const sec = (costRep - haveRep) / prodRepPerSec;
    if (sec > maxSec) maxSec = sec;
  }
  if (maxSec <= 0) return null;
  return `Dans ~${formatWaitTime(maxSec)}`;
}

function formatWaitTime(sec) {
  const s = Math.ceil(Number(sec));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const restSec = s % 60;
  if (s < 3600) return restSec > 0 ? `${m} min ${restSec} s` : `${m} min`;
  const h = Math.floor(s / 3600);
  const restMin = Math.floor((s % 3600) / 60);
  if (restMin === 0) return `${h} h`;
  return `${h} h ${restMin} min`;
}

function hireButtonLabel(emp) {
  if (hiringId.value === emp.id) return '...';
  if (atCapForEmployee(emp)) return 'Limite atteinte';
  if (!canAfford(emp)) return 'Ressources insuffisantes';
  return 'Embaucher';
}

function formatProductionPerHour(emp) {
  const ph = emp.production_per_hour;
  if (!ph) return '—';
  return formatProductionPerHourFrom(ph);
}

function formatProductionPerHourFrom(ph) {
  if (!ph) return '—';
  const parts = [];
  if ((ph.euros ?? 0) > 0) parts.push(`${formatNumber(Math.round(ph.euros))} €/h`);
  if ((ph.skill ?? 0) > 0) parts.push(`${formatNumber(Math.round(ph.skill))} comp./h`);
  if ((ph.reputation ?? 0) > 0) parts.push(`${formatNumber(Math.round(ph.reputation))} rép./h`);
  return parts.length ? parts.join(', ') : '—';
}

/** Production de base (1 employé) : affichée pour Commercial, Ingénieur, Responsable Marketing */
function formatBaseProductionPerHour(emp) {
  const ph = emp.base_production_per_hour;
  if (!ph) return '—';
  const parts = [];
  if ((ph.euros ?? 0) > 0) parts.push(`${formatNumber(ph.euros)} €/h`);
  if ((ph.skill ?? 0) > 0) parts.push(`${formatNumber(ph.skill)} comp./h`);
  if ((ph.reputation ?? 0) > 0) parts.push(`${formatNumber(ph.reputation)} rép./h`);
  return parts.length ? parts.join(', ') : '—';
}

function formatEffect(emp) {
  return emp.prod_evolution || 'Effet spécial.';
}

function production(emp) {
  const p = emp.production;
  if (!p) return { euros: 0, skill: 0, reputation: 0 };
  if (typeof p === 'object') return p;
  return { euros: Number(p) || 0, skill: 0, reputation: 0 };
}

function hasProduction(emp) {
  const p = production(emp);
  return (p.euros ?? 0) > 0 || (p.skill ?? 0) > 0 || (p.reputation ?? 0) > 0;
}

/** True pour Commercial, Ingénieur, Responsable Marketing : on affiche toujours leur production de base */
function hasBaseProduction(emp) {
  const ph = emp.base_production_per_hour;
  if (!ph) return false;
  return (ph.euros ?? 0) > 0 || (ph.skill ?? 0) > 0 || (ph.reputation ?? 0) > 0;
}

async function onHire(id) {
  error.value = '';
  hiringId.value = id;
  try {
    await employeesStore.hireEmployee(id);
  } catch (err) {
    const msg = err.response?.data?.error ?? 'Erreur';
    const map = {
      'insufficient euros': "Pas assez d'€.",
      'insufficient skill': 'Pas assez de compétences.',
      'insufficient reputation': 'Pas assez de réputation.',
      'employee cap reached': 'Limite d\'employés atteinte. Achetez des bureaux.',
    };
    error.value = map[msg] || msg;
  } finally {
    hiringId.value = null;
  }
}
</script>

<style scoped>
.page {
  max-width: 720px;
  margin: 0 auto;
  padding: 1rem;
}

h1 {
  text-align: center;
  margin-bottom: 1rem;
}

.error {
  color: var(--danger);
  margin-bottom: 1rem;
}

.employee-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  align-items: start;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0.5rem 0.65rem;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.2);
}

/* Image en fond + texte par-dessus ; encart du texte COMPLÈTEMENT transparent */
.employee-card {
  position: relative;
  padding: 0.5rem 0.75rem;
  overflow: hidden;
  min-height: 95px;
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

.employee-card--marketing {
  padding-bottom: 1.5rem;
  background: transparent !important;
  background-color: transparent !important;
}

.employee-card-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: top center;
  background-repeat: no-repeat;
  opacity: 0.18;
  pointer-events: none;
}

.employee-card-text {
  position: relative;
  z-index: 1;
  font-size: 0.9rem;
  color: var(--text);
  line-height: 1.4;
  margin: 0;
  padding: 2.5rem 0 0 0;
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
  outline: none;
}

.employee-card-line {
  display: block;
  margin: 0 0 0.25rem 0;
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

.employee-card-line:last-of-type {
  margin-bottom: 0;
}

.employee-card-name,
.employee-card-cost {
  font-weight: 600;
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

.employee-card-text .btn-hire {
  display: block;
  margin-top: 0.35rem;
  margin-bottom: 0.15rem;
  width: 100%;
}

.employee-card-hint {
  display: block;
  margin: 0.25rem 0 0 0;
  font-size: 0.75rem;
  color: var(--text-muted);
  font-style: italic;
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

.card h3 {
  margin: 0 0 0.2rem 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text);
}

.meta {
  margin: 0 0 0.15rem 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.cost {
  margin: 0 0 0.1rem 0;
  font-size: 0.85rem;
  color: var(--text);
}

.evolution {
  margin: 0 0 0.25rem 0;
  font-size: 0.75rem;
  color: var(--text-muted);
  font-style: italic;
}

.production {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-bottom: 0.2rem;
}

.production-arrow {
  color: var(--accent-hover);
  font-weight: 500;
}

.production-note {
  font-size: 0.75rem;
  color: var(--text-muted);
  font-style: italic;
}

.wait-hint {
  margin: 0.25rem 0 0 0;
  font-size: 0.75rem;
  color: var(--text-muted);
  font-style: italic;
}

.description {
  font-size: 0.8rem;
  color: var(--text-muted);
  font-style: italic;
  margin: 0 0 0.2rem 0;
  line-height: 1.3;
}

.btn-hire {
  margin-top: 0.25rem;
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  border: 2px solid var(--accent);
  border-radius: 6px;
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
  width: 100%;
}

.btn-hire:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.btn-hire.btn-available {
  background: #16a34a;
  border-color: #15803d;
  color: #fff;
}

.btn-hire.btn-available:hover:not(:disabled) {
  background: #15803d;
}

.btn-hire:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

@media (max-width: 520px) {
  .employee-grid {
    grid-template-columns: 1fr;
  }
}
</style>
