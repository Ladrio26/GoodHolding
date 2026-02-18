<template>
  <div class="page">
    <h1>Bureau</h1>
    <p class="cap-info">Limite employés : {{ officesStore.employeeCap }}</p>

    <p v-if="officesStore.error" class="error">{{ officesStore.error }}</p>
    <p v-else-if="officesStore.loading" class="loading">Chargement…</p>

    <div v-else class="office-grid">
      <section
        v-for="off in officesStore.offices"
        :key="off.key"
        class="card"
      >
        <h3>{{ off.name }}{{ (off.owned ?? 0) > 0 ? ` (${off.owned})` : '' }}</h3>
        <p class="meta">
          <template v-if="off.effectDescription">{{ off.effectDescription }}</template>
          <template v-else>+{{ off.capIncrease }} à la limite d'employés</template>
        </p>
        <p class="cost">Prochain : {{ formatCost(off.nextCost) }}</p>
        <p v-if="off.maxPurchases != null" class="max">Max {{ off.maxPurchases }} achats</p>
        <button
          type="button"
          class="btn-buy"
          :class="{ 'btn-available': off.canBuy && buyingKey !== off.key && canAfford(off) }"
          :disabled="!off.canBuy || buyingKey === off.key || !canAfford(off)"
          @click="onBuy(off.key)"
        >
          {{ buyingKey === off.key ? '...' : 'Acheter' }}
        </button>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useOfficesStore } from '../stores/officesStore.js';
import { useGameStore } from '../stores/gameStore.js';

const officesStore = useOfficesStore();
const gameStore = useGameStore();
const buyingKey = ref(null);

onMounted(() => {
  officesStore.fetchOffices().catch(() => {});
});

function formatNumber(num) {
  return Number(num ?? 0).toLocaleString('fr-FR');
}

function formatCost(nextCost) {
  if (!nextCost) return '—';
  const parts = [];
  if ((nextCost.euros_cents ?? 0) > 0) parts.push(`${formatNumber(Math.floor(nextCost.euros_cents / 100))} €`);
  if ((nextCost.skill ?? 0) > 0) parts.push(`${formatNumber(nextCost.skill)} comp.`);
  if ((nextCost.reputation ?? 0) > 0) parts.push(`${formatNumber(nextCost.reputation)} rép.`);
  return parts.length ? parts.join(' et ') : '—';
}

function canAfford(off) {
  const c = off.nextCost;
  if (!c) return false;
  if ((c.euros_cents ?? 0) > (gameStore.euros ?? 0) * 100) return false;
  if ((c.skill ?? 0) > (gameStore.skill ?? 0)) return false;
  if ((c.reputation ?? 0) > (gameStore.reputation ?? 0)) return false;
  return true;
}

async function onBuy(key) {
  officesStore.error = null;
  buyingKey.value = key;
  try {
    await officesStore.buyOffice(key);
  } catch {
    // error in store
  } finally {
    buyingKey.value = null;
  }
}
</script>

<style scoped>
.page {
  max-width: 960px;
  margin: 0 auto;
  padding: 0.25rem 0.5rem 1rem;
}

h1 {
  text-align: center;
  margin: 0 0 0.2rem 0;
  font-size: 1.25rem;
}

.cap-info {
  margin: 0 0 0.5rem 0;
  font-size: 0.9rem;
  color: var(--text-muted);
  text-align: center;
}

.error {
  color: var(--danger);
  margin-bottom: 0.5rem;
  font-size: 0.9rem;
}

.loading {
  text-align: center;
  color: var(--text-muted);
  font-size: 0.9rem;
}

.office-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.6rem;
}

.card {
  background: var(--bg-card);
  border-radius: 14px;
  padding: 0.7rem 0.85rem;
  border: 1px solid var(--border);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
}

.card h3 {
  margin: 0 0 0.2rem 0;
  font-size: 0.9rem;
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
  font-size: 0.8rem;
  color: var(--text);
}

.max {
  margin: 0 0 0.2rem 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.btn-buy {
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

@media (max-width: 640px) {
  .office-grid {
    grid-template-columns: 1fr;
  }
}
</style>
