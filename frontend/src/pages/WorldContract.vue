<template>
  <div class="page world-contract">
    <template v-if="store.loading && !store.contract">
      <p class="loading">Chargement…</p>
    </template>
    <template v-else-if="!store.unlocked">
      <div class="card locked-card">
        <p>Les Contrats Mondiaux ne sont pas encore débloqués.</p>
        <p>Débloquez le talent « Contrats Mondiaux » dans les Spécialisations (branche Projets).</p>
        <router-link to="/specializations" class="btn-primary">Spécialisations</router-link>
      </div>
    </template>
    <template v-else>
      <p v-if="store.error" class="error">{{ store.error }}</p>

      <section v-if="store.contract" class="card contract-card">
        <h1 class="contract-title">{{ store.contract.name }}</h1>
        <p class="contract-countdown">Temps restant : <strong>{{ countdown }}</strong></p>
        <div class="block block-reward" v-if="store.rewardText">
          <h2>🎁 Récompense principale</h2>
          <p class="reward-text">{{ store.rewardText }}</p>
        </div>

        <div class="block block-efficiency">
          <h2>Ton efficacité</h2>
          <p><strong>{{ formatPct(store.me?.efficiency ?? 1) }}</strong> <span v-if="(store.me?.total_malus ?? 0) > 0">(malus cumulé : -{{ formatPct(store.me?.total_malus ?? 0) }})</span></p>
        </div>

        <div class="block block-score">
          <h2>Ton score</h2>
          <p>Base : <strong>{{ formatScore(store.me?.score_base ?? 0) }}</strong> — Effectif : <strong>{{ formatScore(store.me?.score_effective ?? 0) }}</strong></p>
        </div>

        <div class="block block-invest">
          <h2>Investir</h2>
          <form class="invest-form" @submit.prevent="onInvest">
            <div class="form-row">
              <label>€</label>
              <input v-model.number="investForm.euros" type="number" min="0" step="1" class="form-input" />
            </div>
            <div class="form-row">
              <label>Compétences</label>
              <input v-model.number="investForm.skills" type="number" min="0" step="1" class="form-input" />
            </div>
            <div class="form-row">
              <label>Réputation</label>
              <input v-model.number="investForm.reputation" type="number" min="0" step="1" class="form-input" />
            </div>
            <button type="submit" class="btn-primary" :disabled="investing || !canInvest">
              {{ investing ? '...' : 'Investir' }}
            </button>
          </form>
          <p class="invest-help">9 € = 3 comp. = 1 rép. pour le score.</p>
          <p v-if="investError" class="error">{{ investError }}</p>
        </div>

        <div class="block block-public">
          <h2>Infos publiques</h2>
          <template v-if="store.phase === 'TOTALS' && store.publicData?.totals">
            <p>Total € investis : {{ formatNumber(store.publicData.totals.euros) }}</p>
            <p>Total compétences investies : {{ formatNumber(store.publicData.totals.skills) }}</p>
            <p>Total réputation investie : {{ formatNumber(store.publicData.totals.reputation) }}</p>
          </template>
          <template v-else-if="store.phase === 'TOP3' && store.publicData?.top3">
            <p>Top 3 (anonyme) :</p>
            <ul class="top3-list">
              <li v-for="entry in store.publicData.top3" :key="entry.rank">#{{ entry.rank }} — {{ formatScore(entry.score_effective) }}</li>
            </ul>
          </template>
          <template v-else-if="store.phase === 'BLACKOUT'">
            <p class="blackout-msg">Blackout : aucune info publique disponible.</p>
          </template>
        </div>

        <div class="block block-history-link">
          <button type="button" class="btn-secondary" @click="openHistory">Historique des contrats</button>
        </div>
      </section>

      <section v-if="showHistory" class="card history-card">
        <h2>Historique des Contrats Mondiaux</h2>
        <button type="button" class="btn-close-history" @click="showHistory = false">Fermer</button>
        <div v-if="historyLoading" class="loading">Chargement…</div>
        <table v-else class="history-table">
          <thead>
            <tr>
              <th>Fin</th>
              <th>Contrat</th>
              <th>Gagnant</th>
              <th>Score</th>
              <th>Récompense</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="h in store.history" :key="h.id">
              <td>{{ formatDate(h.end_at) }}</td>
              <td>{{ h.contract_name }}</td>
              <td>{{ h.winner_pseudo ?? '—' }}</td>
              <td>{{ h.winner_score_effective != null ? formatScore(h.winner_score_effective) : '—' }}</td>
              <td>{{ h.reward_text_snapshot ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!historyLoading && store.history.length === 0" class="empty">Aucun contrat terminé.</p>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useWorldContractStore } from '../stores/worldContractStore.js';

const store = useWorldContractStore();
const investForm = ref({ euros: 0, skills: 0, reputation: 0 });
const investing = ref(false);
const investError = ref('');
const showHistory = ref(false);
const historyLoading = ref(false);

const countdown = ref('—');
let countdownInterval = null;

const canInvest = computed(() => {
  const e = Number(investForm.value.euros) || 0;
  const s = Number(investForm.value.skills) || 0;
  const r = Number(investForm.value.reputation) || 0;
  return e > 0 || s > 0 || r > 0;
});

async function openHistory() {
  showHistory.value = true;
  historyLoading.value = true;
  try {
    await store.fetchHistory(50, 0);
  } finally {
    historyLoading.value = false;
  }
}

function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('fr-FR');
}
function formatScore(n) {
  return Number(n ?? 0).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
function formatPct(n) {
  return (Number(n ?? 0) * 100).toFixed(0) + '%';
}
function formatDate(ms) {
  if (!ms) return '—';
  return new Date(Number(ms)).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

function updateCountdown() {
  const c = store.contract;
  if (!c?.end_at) {
    countdown.value = '—';
    return;
  }
  const rem = Math.max(0, Number(c.end_at) - Date.now());
  const h = Math.floor(rem / 3600000);
  const m = Math.floor((rem % 3600000) / 60000);
  const s = Math.floor((rem % 60000) / 1000);
  countdown.value = `${h}h ${m}m ${s}s`;
}

async function onInvest() {
  const e = Math.max(0, Number(investForm.value.euros) || 0);
  const s = Math.max(0, Number(investForm.value.skills) || 0);
  const r = Math.max(0, Number(investForm.value.reputation) || 0);
  if (e === 0 && s === 0 && r === 0) return;
  investing.value = true;
  investError.value = '';
  try {
    await store.invest(e, s, r);
    investForm.value = { euros: 0, skills: 0, reputation: 0 };
  } catch (err) {
    const msg = err.response?.data?.error ?? err.message ?? 'Erreur';
    investError.value = msg === 'insufficient_euros' ? 'Pas assez d\'euros.' : msg === 'insufficient_skills' ? 'Pas assez de compétences.' : msg === 'insufficient_reputation' ? 'Pas assez de réputation.' : msg;
  } finally {
    investing.value = false;
  }
}

onMounted(async () => {
  await store.fetchCurrent();
  updateCountdown();
  countdownInterval = setInterval(updateCountdown, 1000);
});

onBeforeUnmount(() => {
  if (countdownInterval) clearInterval(countdownInterval);
});
</script>

<style scoped>
.world-contract .card { margin-bottom: 1rem; padding: 1rem; }
.contract-title { margin-top: 0; }
.contract-countdown, .contract-reward { margin: 0.5rem 0; }
.block { margin: 1rem 0; padding: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 12px; }
.block h2 { margin-top: 0; font-size: 1rem; }
.block-reward { background: rgba(80, 60, 40, 0.25); }
.reward-text { font-size: 1.05rem; font-weight: 500; margin: 0.25rem 0 0; }
.invest-form { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
.form-row { display: flex; align-items: center; gap: 0.5rem; }
.form-row label { min-width: 5rem; }
.form-input { width: 100px; }
.invest-help { font-size: 0.9rem; color: var(--text-muted, #888); margin-top: 0.5rem; }
.top3-list { list-style: none; padding-left: 0; }
.blackout-msg { color: var(--text-muted, #888); }
.history-card { position: relative; }
.btn-close-history { position: absolute; top: 1rem; right: 1rem; }
.history-table { width: 100%; border-collapse: collapse; }
.history-table th, .history-table td { padding: 0.5rem; text-align: left; border-bottom: 1px solid var(--border, #333); }
.locked-card { text-align: center; padding: 2rem; }
</style>
