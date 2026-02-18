<template>
  <div class="page donations-page">
    <h1>Dons</h1>
    <p class="intro">
      Donnez des ressources à un joueur <strong>moins bien classé</strong> que vous (au moins 6 places en dessous).
      Taxe de 20 % appliquée. Limites basées sur 4 h de production du receveur (fenêtre glissante 24 h).
    </p>

    <p v-if="store.error" class="error">{{ store.error }}</p>

    <section class="card search-card">
      <h2>Rechercher un joueur</h2>
      <div class="form-row">
        <label>Pseudo du joueur (min. 2 caractères)</label>
        <input
          v-model="searchQuery"
          type="text"
          class="input"
          placeholder="ex. Pseudo"
          autocomplete="off"
          @input="onSearchInput"
        />
      </div>
      <div v-if="searchResults.length > 0" class="search-results">
        <button
          v-for="u in searchResults"
          :key="u.id"
          type="button"
          class="result-item"
          :class="{ selected: selectedReceiver?.id === u.id }"
          @click="selectReceiver(u)"
        >
          <span class="result-pseudo">{{ u.pseudo || u.email }}</span>
          <span class="result-rank">Rang {{ u.rank }}</span>
        </button>
      </div>
      <p v-else-if="searchQuery.length >= 2 && !searching" class="meta">Aucun joueur trouvé (ou tous mieux classés que vous).</p>
    </section>

    <section v-if="selectedReceiver" class="card limits-card">
      <h2>Don à {{ selectedReceiver.pseudo || selectedReceiver.email }}</h2>
      <p class="meta">Rang {{ selectedReceiver.rank }}</p>

      <div v-if="store.loading" class="loading">Chargement des limites…</div>
      <template v-else-if="limits">
        <div class="limits-box">
          <h3>Limites restantes (24 h glissantes)</h3>
          <div class="limits-grid">
            <div class="limit-item">
              <span class="limit-label">€</span>
              <span class="limit-value">{{ formatNumber((limits.remaining?.euro ?? 0) / 100) }} max</span>
              <span class="limit-meta">{{ formatNumber((limits.donated24h?.euro ?? 0) / 100) }} déjà donnés</span>
            </div>
            <div class="limit-item">
              <span class="limit-label">Comp.</span>
              <span class="limit-value">{{ formatNumber(limits.remaining?.comp ?? 0) }}</span>
              <span class="limit-meta">{{ formatNumber(limits.donated24h?.comp ?? 0) }} déjà donnés</span>
            </div>
            <div class="limit-item">
              <span class="limit-label">Rép.</span>
              <span class="limit-value">{{ formatNumber(limits.remaining?.rep ?? 0) }}</span>
              <span class="limit-meta">{{ formatNumber(limits.donated24h?.rep ?? 0) }} déjà donnés</span>
            </div>
          </div>
        </div>

        <div class="form-section">
          <h3>Montants à envoyer</h3>
          <div class="form-row">
            <label>€</label>
            <input
              v-model.number="form.euros"
              type="number"
              min="0"
              step="1"
              class="input"
              placeholder="0"
            />
          </div>
          <div class="form-row">
            <label>Compétences</label>
            <input
              v-model.number="form.comp"
              type="number"
              min="0"
              step="1"
              class="input"
              placeholder="0"
            />
          </div>
          <div class="form-row">
            <label>Réputation</label>
            <input
              v-model.number="form.rep"
              type="number"
              min="0"
              step="1"
              class="input"
              placeholder="0"
            />
          </div>

          <div v-if="totalSent > 0" class="preview-box">
            <p><strong>Le receveur recevra</strong> (après 20 % de taxe) :</p>
            <p>{{ formatNumber(receivedEuro) }} € · {{ formatNumber(receivedComp) }} comp. · {{ formatNumber(receivedRep) }} rép.</p>
          </div>

          <button
            type="button"
            class="btn btn-primary"
            :disabled="!canDonate || donating"
            @click="onDonate"
          >
            {{ donating ? '...' : 'Donner' }}
          </button>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useDonationsStore } from '../stores/donationsStore.js';
import { useGameStore } from '../stores/gameStore.js';
import { useAuthStore } from '../stores/authStore.js';

const store = useDonationsStore();
const gameStore = useGameStore();
const authStore = useAuthStore();

const searchQuery = ref('');
const searchResults = ref([]);
const searching = ref(false);
const selectedReceiver = ref(null);
const limits = ref(null);
const form = ref({ euros: 0, comp: 0, rep: 0 });
const donating = ref(false);

let searchTimeout = null;

function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('fr-FR');
}

function onSearchInput() {
  clearTimeout(searchTimeout);
  const q = searchQuery.value.trim();
  if (q.length < 2) {
    searchResults.value = [];
    return;
  }
  searching.value = true;
  searchTimeout = setTimeout(async () => {
    try {
      const users = await store.searchReceivers(q);
      searchResults.value = users;
    } catch (e) {
      searchResults.value = [];
    } finally {
      searching.value = false;
    }
  }, 300);
}

function selectReceiver(u) {
  selectedReceiver.value = u;
  form.value = { euros: 0, comp: 0, rep: 0 };
  store.fetchLimits(u.id).then((data) => { limits.value = data; }).catch(() => { limits.value = null; });
}

const totalSent = computed(() => {
  const e = Math.max(0, Number(form.value.euros) || 0);
  const c = Math.max(0, Number(form.value.comp) || 0);
  const r = Math.max(0, Number(form.value.rep) || 0);
  return e + c + r;
});

const receivedEuro = computed(() => Math.floor((Number(form.value.euros) || 0) * 100 * 0.8) / 100);
const receivedComp = computed(() => Math.floor((Number(form.value.comp) || 0) * 0.8));
const receivedRep = computed(() => Math.floor((Number(form.value.rep) || 0) * 0.8));

const canDonate = computed(() => {
  const e = Math.max(0, Number(form.value.euros) || 0) * 100;
  const c = Math.max(0, Number(form.value.comp) || 0);
  const r = Math.max(0, Number(form.value.rep) || 0);
  if (e + c + r === 0) return false;
  const remaining = limits.value?.remaining;
  if (!remaining) return false;
  if (e > (remaining.euro ?? 0)) return false;
  if (c > (remaining.comp ?? 0)) return false;
  if (r > (remaining.rep ?? 0)) return false;
  const euros = gameStore.euros ?? 0;
  const skill = gameStore.skill ?? 0;
  const rep = gameStore.reputation ?? 0;
  if (e / 100 > euros) return false;
  if (c > skill) return false;
  if (r > rep) return false;
  return true;
});

async function onDonate() {
  if (!canDonate.value || !selectedReceiver.value) return;
  donating.value = true;
  store.error = '';
  try {
    const e = Math.max(0, Number(form.value.euros) || 0);
    const c = Math.max(0, Number(form.value.comp) || 0);
    const r = Math.max(0, Number(form.value.rep) || 0);
    await store.executeDonation(selectedReceiver.value.id, e, c, r);
    await gameStore.fetchGameState();
    await store.fetchLimits(selectedReceiver.value.id);
    form.value = { euros: 0, comp: 0, rep: 0 };
  } catch (e) {
    store.error = e.response?.data?.error ?? 'Erreur lors du don';
  } finally {
    donating.value = false;
  }
}

watch(selectedReceiver, (v) => {
  if (!v) limits.value = null;
});
</script>

<style scoped>
.donations-page .card {
  margin-bottom: 1rem;
  padding: 1rem;
}
.intro {
  margin-bottom: 1rem;
  color: var(--text-muted);
  font-size: 0.9rem;
}
.search-results {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-top: 0.5rem;
}
.result-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background: rgba(15, 23, 42, 0.5);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  cursor: pointer;
  text-align: left;
}
.result-item:hover,
.result-item.selected {
  border-color: var(--accent);
  background: var(--accent-bg);
}
.result-pseudo {
  font-weight: 600;
}
.result-rank {
  font-size: 0.85rem;
  color: var(--text-muted);
}
.limits-box {
  margin-bottom: 1rem;
  padding: 0.75rem;
  background: rgba(15, 23, 42, 0.5);
  border-radius: 8px;
  border: 1px solid var(--border);
}
.limits-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  margin-top: 0.5rem;
}
.limit-item {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.limit-label {
  font-weight: 600;
  color: var(--text);
}
.limit-value {
  font-size: 1.1rem;
  color: var(--accent-hover);
}
.limit-meta {
  font-size: 0.8rem;
  color: var(--text-muted);
}
.form-section {
  margin-top: 1rem;
}
.form-section h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
}
.form-row {
  margin-bottom: 0.5rem;
}
.form-row label {
  display: block;
  margin-bottom: 0.2rem;
  font-size: 0.9rem;
}
.input {
  width: 100%;
  max-width: 200px;
  padding: 0.35rem 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text);
}
.preview-box {
  margin: 0.75rem 0;
  padding: 0.5rem;
  background: rgba(99, 102, 241, 0.1);
  border-radius: 6px;
  border: 1px solid var(--accent);
  font-size: 0.9rem;
}
.btn-primary {
  margin-top: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  border: 1px solid var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
  font-weight: 600;
}
.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.loading {
  color: var(--text-muted);
  font-style: italic;
}
.meta {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin: 0.35rem 0;
}
@media (max-width: 600px) {
  .limits-grid {
    grid-template-columns: 1fr;
  }
}
</style>
