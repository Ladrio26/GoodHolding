<template>
  <div class="page">
    <h1>🏆 Objectifs</h1>

    <div v-if="!achievementsStore.loading && !achievementsStore.error" class="filter-row">
      <span class="filter-label">Afficher :</span>
      <label class="filter-check">
        <input type="checkbox" v-model="showClaimed" />
        <span>Déjà validés</span>
      </label>
      <label class="filter-check">
        <input type="checkbox" v-model="showClaimable" />
        <span>Terminés, à récupérer</span>
      </label>
      <label class="filter-check">
        <input type="checkbox" v-model="showLocked" />
        <span>Verrouillés</span>
      </label>
    </div>

    <p v-if="achievementsStore.error" class="error">{{ achievementsStore.error }}</p>
    <p v-else-if="achievementsStore.loading" class="loading">Chargement…</p>

    <div v-else class="achievement-grid">
      <section
        v-for="a in filteredAchievements"
        :key="a.id"
        class="card"
        :class="{
          locked: !a.unlocked && !a.completed_but_not_claimed,
          claimable: a.completed_but_not_claimed,
        }"
      >
        <h3>{{ a.name }}</h3>
        <p class="description">{{ achievementDescription(a) }}</p>
        <div v-if="hasRewards(a)" class="rewards">
          <span v-if="(a.reward_euros_cents ?? 0) > 0" class="reward">€ {{ formatEuros(a.reward_euros_cents) }}</span>
          <span v-if="(a.reward_skill ?? 0) > 0" class="reward">🧠 {{ formatNumber(a.reward_skill) }}</span>
          <span v-if="(a.reward_reputation ?? 0) > 0" class="reward">⭐ {{ formatNumber(a.reward_reputation) }}</span>
          <span v-if="(a.reward_tickets ?? 0) > 0" class="reward">🎫 {{ formatNumber(a.reward_tickets) }}</span>
          <span v-if="(a.reward_talent_points ?? 0) > 0" class="reward">🎯 {{ formatNumber(a.reward_talent_points) }} Talent</span>
        </div>
        <div class="card-footer">
          <template v-if="a.unlocked">
            <span class="badge-unlocked">Débloqué</span>
          </template>
          <template v-else-if="a.completed_but_not_claimed">
            <button
              type="button"
              class="btn-claim"
              :disabled="claimingId === a.id"
              @click="onClaim(a.id)"
            >
              {{ claimingId === a.id ? '...' : 'Valider' }}
            </button>
          </template>
          <template v-else>
            <span class="badge-locked">Verrouillé</span>
          </template>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useAchievementsStore } from '../stores/achievementsStore.js';
import { useGameStore } from '../stores/gameStore.js';

const achievementsStore = useAchievementsStore();
const gameStore = useGameStore();
const claimingId = ref(null);
const showClaimed = ref(true);
const showClaimable = ref(true);
const showLocked = ref(true);

const filteredAchievements = computed(() => {
  const list = achievementsStore.achievements ?? [];
  const showC = showClaimed.value;
  const showCl = showClaimable.value;
  const showL = showLocked.value;
  if (!showC && !showCl && !showL) return list;
  return list.filter((a) => {
    if (a.unlocked) return showC;
    if (a.completed_but_not_claimed) return showCl;
    return showL;
  });
});

onMounted(() => {
  achievementsStore.fetchAchievements().catch(() => {});
});

async function onClaim(achievementId) {
  claimingId.value = achievementId;
  try {
    await achievementsStore.claimAchievement(achievementId);
    await gameStore.fetchGameState();
  } catch (_) {}
  finally {
    claimingId.value = null;
  }
}

function achievementDescription(a) {
  const value = a.condition_value != null ? Number(a.condition_value) : null;
  if (a.condition_type === 'production_per_sec' && value != null) {
    const eurosPerHour = Math.round(value * 3600);
    return `Requis : ${eurosPerHour.toLocaleString('fr-FR')} €/h`;
  }
  if (a.condition_type === 'skill_production_per_sec' && value != null) {
    const skillPerHour = Math.round(value * 3600);
    return `Requis : ${skillPerHour.toLocaleString('fr-FR')} comp./h`;
  }
  if (a.condition_type === 'projects_completed_count' && value != null) {
    return `Requis : ${Math.round(value).toLocaleString('fr-FR')} projet(s) terminé(s)`;
  }
  if (a.condition_type === 'project_chef_de_projets_level' && value != null) {
    return `Requis : niveau ${Math.round(value)} du projet Chef de projets`;
  }
  if (a.condition_type === 'holding_member_days' && value != null) {
    return `Requis : ${Math.round(value)} jour(s) consécutif(s) dans la holding`;
  }
  if (a.condition_type === 'holding_talents_count' && value != null) {
    return `Requis : ${Math.round(value)} talent(s) Holding différent(s)`;
  }
  if (a.condition_type === 'holding_effet_reseau_percent' && value != null) {
    return `Requis : au moins +${(value * 100).toFixed(0)} % de bonus Effet réseau`;
  }
  if (a.condition_type === 'holding_chat_messages' && value != null) {
    return `Requis : ${Math.round(value)} message(s) dans le chat de holding`;
  }
  if (a.condition_type === 'companies_with_50_employees' && value != null) {
    return `Requis : ${Math.round(value)} entreprise(s) avec au moins 50 employés`;
  }
  if (a.condition_type === 'talent_bought' && value != null) {
    return `Requis : ${Math.round(value)} talent(s) débloqué(s)`;
  }
  return a.description || '';
}

function hasRewards(a) {
  return (a.reward_euros_cents ?? 0) > 0 || (a.reward_skill ?? 0) > 0 ||
    (a.reward_reputation ?? 0) > 0 || (a.reward_tickets ?? 0) > 0 ||
    (a.reward_talent_points ?? 0) > 0;
}

function formatEuros(cents) {
  return Math.round(Number(cents ?? 0) / 100).toLocaleString('fr-FR');
}

function formatNumber(num) {
  return Number(num ?? 0).toLocaleString('fr-FR');
}
</script>

<style scoped>
.page {
  max-width: 100%;
  margin: 0 auto;
  padding: 0.2rem 0.4rem 0.6rem;
}

h1 {
  text-align: center;
  margin: 0 0 0.35rem 0;
  font-size: 1.1rem;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: 0.5rem;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-right: 0.25rem;
}

.filter-check {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text-muted);
  cursor: pointer;
  user-select: none;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}

.filter-check:hover {
  background: rgba(51, 65, 85, 0.6);
  color: var(--text);
}

.filter-check:has(input:checked) {
  border-color: var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
}

.filter-check input {
  margin: 0;
  cursor: pointer;
}

.error {
  color: var(--danger);
  margin-bottom: 0.35rem;
  font-size: 0.85rem;
}

.loading {
  text-align: center;
  color: var(--text-muted);
  font-size: 0.85rem;
}

.achievement-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.35rem;
}

.card {
  background: var(--bg-card);
  border-radius: 6px;
  padding: 0.35rem 0.4rem;
  border: 1px solid var(--border);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.card:not(.locked):not(.claimable) {
  border-color: var(--success);
  background: rgba(52, 211, 153, 0.08);
}

.card.claimable {
  border-color: var(--warning, #f59e0b);
  background: rgba(245, 158, 11, 0.1);
}

.card.locked {
  opacity: 0.75;
}

.card-footer {
  margin-top: 0.15rem;
}

.btn-claim {
  padding: 0.2rem 0.4rem;
  font-size: 0.7rem;
  border: 1px solid var(--warning, #f59e0b);
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.2);
  color: var(--warning, #f59e0b);
  cursor: pointer;
  font-weight: 600;
}

.btn-claim:hover:not(:disabled) {
  background: rgba(245, 158, 11, 0.35);
}

.btn-claim:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.card h3 {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text);
  line-height: 1.15;
}

.description {
  margin: 0;
  font-size: 0.62rem;
  color: var(--text-muted);
  line-height: 1.2;
  flex: 1;
  min-height: 0;
}

.rewards {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
  font-size: 0.62rem;
  color: var(--accent-hover);
}

.reward {
  background: var(--accent-bg);
  padding: 0.1rem 0.25rem;
  border-radius: 3px;
}

.badge-unlocked {
  display: inline-block;
  background: var(--success);
  color: #fff;
  padding: 0.12rem 0.3rem;
  border-radius: 3px;
  font-size: 0.62rem;
  align-self: flex-start;
}

.badge-locked {
  display: inline-block;
  background: var(--text-muted);
  color: #fff;
  padding: 0.12rem 0.3rem;
  border-radius: 3px;
  font-size: 0.62rem;
  align-self: flex-start;
}

@media (max-width: 1100px) {
  .achievement-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (max-width: 700px) {
  .achievement-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 380px) {
  .achievement-grid {
    grid-template-columns: 1fr;
  }
}
</style>
