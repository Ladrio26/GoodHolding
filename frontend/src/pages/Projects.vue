<template>
  <div class="page">
    <h1>Projets</h1>

    <p v-if="error" class="error">{{ error }}</p>

    <div class="project-grid">
      <section
        v-for="proj in projectsStore.projects"
        :key="proj.id"
        class="project-card"
      >
        <h3>{{ proj.name }} ({{ proj.level ?? 0 }})</h3>
        <p v-if="proj.description" class="description">{{ proj.description }}</p>
        <p class="meta">
          {{ formatNumber(costEuros(proj)) }} €
          <template v-if="(proj.cost_skill ?? 0) > 0"> · {{ formatNumber(proj.cost_skill ?? 0) }} compétences</template>
          <template v-if="(proj.cost_reputation ?? 0) > 0"> · {{ formatNumber(proj.cost_reputation ?? 0) }} réputation</template>
          · {{ formatDurationHMS(proj.effectiveDurationSec ?? proj.duration_sec ?? 0) }}
        </p>
        <div class="status">
          <template v-if="proj.status === 'available'">
            <button
              type="button"
              class="btn-start"
              :class="{ 'btn-available': startingId !== proj.id && canAffordProject(proj) && !hasProjectInProgress }"
              :disabled="startingId === proj.id || !canAffordProject(proj) || hasProjectInProgress"
              @click="onStart(proj.id)"
            >
              {{ startButtonLabel(proj) }}
            </button>
            <p v-if="!canAffordProject(proj) && !hasProjectInProgress && startingId !== proj.id && timeToAffordProject(proj)" class="wait-hint">{{ timeToAffordProject(proj) }}</p>
          </template>
          <template v-else-if="proj.status === 'in_progress'">
            <div class="in-progress-block">
              <span class="status-label">En cours</span>
              <span class="remaining countdown">
                {{ formatDurationHMS(projectInProgress && proj.id === projectInProgress.id ? countdownSec : Math.max(0, proj.remainingTimeSec ?? 0)) }}
              </span>
              <div class="progress-bar">
                <div
                  class="progress-fill"
                  :style="{ width: progressPercent(proj) + '%' }"
                />
              </div>
              <p v-if="proj.endDateMs" class="end-date">Fin : {{ formatEndDate(proj.endDateMs) }}</p>
              <button
                type="button"
                class="btn-cancel"
                :disabled="cancellingId === proj.id"
                @click="onCancel(proj.id)"
              >
                {{ cancellingId === proj.id ? '...' : 'Annuler' }}
              </button>
            </div>
          </template>
          <template v-else-if="proj.status === 'completed'">
            <span class="status-label">Terminé</span>
          </template>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useProjectsStore } from '../stores/projectsStore.js';
import { useGameStore } from '../stores/gameStore.js';
const projectsStore = useProjectsStore();
const gameStore = useGameStore();
const error = ref('');
const startingId = ref(null);
const cancellingId = ref(null);
const countdownSec = ref(0);
/** Fin du projet en ms (côté client) pour éviter le décalage serveur / client. */
const clientEndMs = ref(null);
let countdownIntervalId = null;

const hasProjectInProgress = computed(() => projectsStore.hasProjectInProgress);

const projectInProgress = computed(() =>
  projectsStore.projects.find((p) => p.status === 'in_progress') ?? null
);

function tickCountdown() {
  if (clientEndMs.value == null) return;
  const remaining = Math.max(0, Math.floor((clientEndMs.value - Date.now()) / 1000));
  countdownSec.value = remaining;
  if (remaining <= 0) {
    if (countdownIntervalId != null) {
      clearInterval(countdownIntervalId);
      countdownIntervalId = null;
    }
    clientEndMs.value = null;
    countdownSec.value = 0;
    // Rafraîchir l'état sans recharger toute la page (SPA fluide)
    projectsStore.fetchProjects().catch(() => {});
    gameStore.fetchGameState().catch(() => {});
  }
}

function startCountdown() {
  if (countdownIntervalId != null) return;
  const proj = projectInProgress.value;
  if (!proj) return;
  const remainingSec = proj.remainingTimeSec ?? (proj.endDateMs != null
    ? Math.max(0, (proj.endDateMs - Date.now()) / 1000)
    : 0);
  clientEndMs.value = Date.now() + Math.max(0, remainingSec) * 1000;
  countdownSec.value = Math.max(0, Math.floor(remainingSec));
  countdownIntervalId = setInterval(tickCountdown, 1000);
}

function stopCountdown() {
  if (countdownIntervalId != null) {
    clearInterval(countdownIntervalId);
    countdownIntervalId = null;
  }
  clientEndMs.value = null;
  countdownSec.value = 0;
}

function progressPercent(proj) {
  const total = Number(proj.effectiveDurationSec ?? proj.duration_sec ?? 0);
  if (!total || total <= 0) return 0;
  const remaining =
    proj.id === (projectInProgress.value && projectInProgress.value.id)
      ? Number(countdownSec.value ?? 0)
      : Number(proj.remainingTimeSec ?? 0);
  const elapsed = Math.max(0, total - remaining);
  const ratio = Math.max(0, Math.min(1, elapsed / total));
  return Math.round(ratio * 100);
}

onMounted(() => {
  error.value = '';
  projectsStore.fetchProjects().catch(() => {
    error.value = 'Impossible de charger les projets.';
  });
});

watch(
  projectInProgress,
  (proj) => {
    stopCountdown();
    if (proj) startCountdown();
  },
  { immediate: true }
);

onUnmounted(() => {
  stopCountdown();
});

function formatNumber(num) {
  return Number(num ?? 0).toLocaleString('fr-FR');
}

function costEuros(proj) {
  const cents = proj.cost_euros_cents ?? 0;
  return Math.floor(cents / 100);
}

function formatDurationHMS(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec)));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [
    String(h).padStart(2, '0'),
    String(m).padStart(2, '0'),
    String(s).padStart(2, '0'),
  ].join(':');
}

function canAffordProject(proj) {
  const costCents = proj.cost_euros_cents ?? 0;
  const costSkill = proj.cost_skill ?? 0;
  const costReputation = proj.cost_reputation ?? 0;
  const eurosCents = Math.floor((gameStore.euros ?? 0) * 100);
  const skill = gameStore.skill ?? 0;
  const reputation = gameStore.reputation ?? 0;
  return eurosCents >= costCents && skill >= costSkill && reputation >= costReputation;
}

function getAffordabilityMessage(proj) {
  if (!canAffordProject(proj)) return 'Ressources insuffisantes';
  return 'Lancer';
}

/** Temps d'attente (avec production actuelle, sans dépenser) pour pouvoir lancer le projet. */
function timeToAffordProject(proj) {
  const costCents = Number(proj.cost_euros_cents ?? 0);
  const costEuros = costCents / 100;
  const costSkill = Number(proj.cost_skill ?? 0);
  const costRep = Number(proj.cost_reputation ?? 0);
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

function startButtonLabel(proj) {
  if (startingId.value === proj.id) return '...';
  if (hasProjectInProgress.value) return 'Un projet est en cours';
  if (!canAffordProject(proj)) return 'Ressources insuffisantes';
  return 'Lancer';
}

function formatEndDate(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return d.toLocaleString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function onStart(id) {
  if (hasProjectInProgress.value) return;
  error.value = '';
  startingId.value = id;
  try {
    await projectsStore.startProject(id);
  } catch (err) {
    const msg = err.response?.data?.error ?? 'Erreur';
    if (msg === 'a project is already in progress') {
      // Recharger les projets pour mettre à jour l'état
      await projectsStore.fetchProjects();
      return;
    }
    if (msg === 'insufficient euros' || msg === 'insufficient skill' || msg === 'insufficient reputation') {
      error.value = 'Ressources insuffisantes.';
    }
    else error.value = msg;
  } finally {
    startingId.value = null;
  }
}

async function onCancel(id) {
  if (!window.confirm('Annuler ce projet ? Les ressources dépensées seront remboursées.')) return;
  error.value = '';
  cancellingId.value = id;
  try {
    await projectsStore.cancelProject(id);
  } catch (err) {
    const msg = err.response?.data?.error ?? 'Erreur';
    error.value = msg;
  } finally {
    cancellingId.value = null;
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

.project-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0.5rem 0.65rem;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.2);
}

.card h3 {
  margin: 0 0 0.2rem 0;
  font-size: 0.95rem;
  color: var(--text);
}

.description {
  margin: 0 0 0.2rem 0;
  font-size: 0.8rem;
  color: var(--text);
  line-height: 1.3;
}

.meta {
  margin: 0 0 0.25rem 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.wait-hint {
  margin: 0.25rem 0 0 0;
  font-size: 0.75rem;
  color: var(--text-muted);
  font-style: italic;
}

.in-progress-block {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.end-date {
  margin: 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.status {
  margin-top: 0.35rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.status-label {
  font-weight: 600;
  font-size: 0.85rem;
  color: var(--text);
}

.remaining {
  font-family: monospace;
  font-size: 0.85rem;
  color: var(--text-muted);
}

.remaining.countdown {
  font-variant-numeric: tabular-nums;
  color: var(--accent-hover, #818cf8);
}

.btn-start {
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  border: 2px solid var(--accent);
  border-radius: 6px;
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
  width: 100%;
}

.btn-start:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.btn-start.btn-available {
  background: #16a34a;
  border-color: #15803d;
  color: #fff;
}

.btn-start.btn-available:hover:not(:disabled) {
  background: #15803d;
}

.btn-start:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.btn-cancel {
  margin-top: 0.5rem;
  padding: 0.3rem 0.5rem;
  font-size: 0.75rem;
  border: 2px solid var(--danger);
  border-radius: 6px;
  background: rgba(239, 68, 68, 0.1);
  color: var(--danger);
  cursor: pointer;
  width: 100%;
}

.btn-cancel:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.2);
}

.btn-cancel:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

@media (max-width: 520px) {
  .project-grid {
    grid-template-columns: 1fr;
  }
}
</style>
