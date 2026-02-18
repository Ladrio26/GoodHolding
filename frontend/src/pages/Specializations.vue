<template>
  <div class="page">
    <h1>Talents</h1>

    <p class="points">
      <strong>Points disponibles :</strong> {{ gameStore.talentPoints }}
    </p>

    <p v-if="talentsStore.error" class="error">{{ talentsStore.error }}</p>

    <div class="talent-grid">
      <section
        v-for="talent in talentsStore.talents"
        :key="talent.id"
        class="card"
      >
        <h3>{{ talent.name }}</h3>
        <p class="meta">{{ talent.cost_points ?? 0 }} pts · {{ bonusLabel(talent) }}</p>
        <div class="status">
          <template v-if="talent.owned">
            <span class="badge">Acheté</span>
          </template>
          <template v-else>
            <button
              type="button"
              class="btn-buy"
              :class="{ 'btn-available': buyingId !== talent.id && gameStore.talentPoints >= (talent.cost_points ?? 0) }"
              :disabled="
                buyingId === talent.id ||
                gameStore.talentPoints < (talent.cost_points ?? 0)
              "
              @click="onBuy(talent.id)"
            >
              {{ buyingId === talent.id ? '...' : 'Acheter' }}
            </button>
          </template>
        </div>
      </section>
    </div>

    <div class="reset-area">
      <button type="button" class="btn-reset" @click="onReset">
        Réinitialiser les talents
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useTalentsStore } from '../stores/talentsStore.js';
import { useGameStore } from '../stores/gameStore.js';

const talentsStore = useTalentsStore();
const gameStore = useGameStore();
const buyingId = ref(null);

onMounted(() => {
  talentsStore.fetchTalents().catch(() => {});
});

const BONUS_LABELS = {
  hire_cost_reduction: (v) => `Réduction coût embauche +${pct(v)}%`,
  production_global: (v) => `Production globale +${pct(v)}%`,
  reputation_boost: (v) => `Production réputation +${pct(v)}%`,
};

function pct(value) {
  return Math.round((Number(value) ?? 0) * 100);
}

function bonusLabel(talent) {
  const type = talent.bonus_type;
  const fn = BONUS_LABELS[type];
  if (fn) return fn(talent.bonus_value);
  return `${type ?? ''} +${pct(talent.bonus_value)}%`;
}

async function onBuy(id) {
  talentsStore.error = null;
  buyingId.value = id;
  try {
    await talentsStore.buyTalent(id);
  } catch {
    // error already in store
  } finally {
    buyingId.value = null;
  }
}

function onReset() {
  if (!window.confirm('Récupérer tous les points et réinitialiser les talents ?')) return;
  talentsStore.error = null;
  talentsStore.resetTalents().catch(() => {});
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
  margin-bottom: 0.5rem;
}

.points {
  text-align: center;
  margin-bottom: 1rem;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.error {
  color: var(--danger);
  margin-bottom: 1rem;
}

.talent-grid {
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

.meta {
  margin: 0 0 0.25rem 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.status {
  margin-top: 0.35rem;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
  background: var(--success);
  color: #fff;
  font-size: 0.8rem;
}

.btn-buy {
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  border: 2px solid var(--accent);
  border-radius: 6px;
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
  width: 100%;
}

.btn-buy:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.btn-buy.btn-available {
  background: #16a34a;
  border-color: #15803d;
  color: #fff;
}

.btn-buy.btn-available:hover:not(:disabled) {
  background: #15803d;
}

.btn-buy:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.reset-area {
  margin-top: 1.5rem;
  text-align: center;
}

.btn-reset {
  padding: 0.5rem 1rem;
  font-size: 0.85rem;
  border: none;
  border-radius: 6px;
  background: linear-gradient(135deg, #ef4444, #dc2626);
  color: #fff;
  cursor: pointer;
}

.btn-reset:hover {
  box-shadow: 0 4px 14px rgba(220, 38, 38, 0.5);
}

@media (max-width: 520px) {
  .talent-grid {
    grid-template-columns: 1fr;
  }
}
</style>
