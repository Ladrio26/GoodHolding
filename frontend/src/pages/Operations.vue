<template>
  <div class="page operations-page">
    <h1>Opérations PvP</h1>
    <p class="intro">
      Attaquez d'autres joueurs (Doctrine Cyber débloquée). Une attaque dure 30 minutes. Vous pouvez investir de la réputation pour augmenter vos chances (attaquant ou défenseur).
    </p>

    <template v-if="!store.unlocked">
      <p class="error">
        Débloquez le talent <strong>Doctrine Cyber</strong> (Spécialisations, branche Projets) et assurez-vous que le PvP est activé.
      </p>
      <router-link to="/specializations" class="btn btn-primary">Spécialisations</router-link>
    </template>

    <template v-else>
      <p v-if="store.error" class="error">{{ store.error }}</p>

      <div class="operations-grid">
        <!-- Mon Statut -->
        <section class="card status-card">
          <h2>Mon statut</h2>
          <div v-if="store.loading && !store.status" class="loading">Chargement…</div>
          <template v-else-if="store.status">
            <div class="stat-grid">
              <div class="stat-item">
                <span class="stat-label">Niveau Hacking</span>
                <span class="stat-value">{{ store.hackingLevel }}</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">Niveau Cybersécurité</span>
                <span class="stat-value">{{ store.cyberLevel }}</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">Puissance attaque</span>
                <span class="stat-value">{{ formatNumber(store.powerAttack) }}</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">Puissance défense</span>
                <span class="stat-value">{{ formatNumber(store.powerDefense) }}</span>
              </div>
            </div>
            <div v-if="store.cooldownRemainingMs > 0" class="cooldown-box">
              <strong>Cooldown attaque :</strong> {{ formatMs(store.cooldownRemainingMs) }} restantes
            </div>
            <div v-if="store.protectionRemainingMs > 0" class="cooldown-box protection">
              <strong>Protection (défenseur) :</strong> {{ formatMs(store.protectionRemainingMs) }} restantes
            </div>
          </template>
        </section>

        <!-- Cibles disponibles -->
        <section class="card targets-card">
          <h2>Cibles disponibles</h2>
          <p class="meta">Score entre 50 % et 200 % du vôtre. Pas de cooldown 4 h, pas de même cible 12 h, cible pas protégée 8 h.</p>
          <button type="button" class="btn btn-secondary" :disabled="store.loading" @click="loadTargets">
            {{ store.loading ? '...' : 'Rafraîchir la liste' }}
          </button>
          <div v-if="targetsList.length === 0 && targetsLoaded" class="meta">Aucune cible disponible (ou vous êtes en cooldown).</div>
          <ul v-else-if="targetsList.length > 0" class="targets-list">
            <li v-for="t in targetsList" :key="t.user_id" class="target-item">
              <span class="target-name">{{ t.pseudo }}</span>
              <span class="target-meta">Score {{ formatNumber(t.score) }} · PvP {{ t.pvp_score }}</span>
              <span class="target-chance">Chance base {{ (t.success_probability_s0 * 100).toFixed(1) }} %</span>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                :disabled="attackingId === t.user_id || store.activeAttack"
                @click="launchAttack(t.user_id)"
              >
                {{ attackingId === t.user_id ? '...' : 'Lancer attaque' }}
              </button>
            </li>
          </ul>
        </section>

        <!-- Attaque en cours -->
        <section v-if="store.activeAttack" class="card attack-card">
          <h2>Attaque en cours</h2>
          <p class="timer">Temps restant : {{ formatMs(Math.max(0, store.activeAttack.resolve_at - Date.now())) }}</p>
          <p class="chance">Chance de succès : <strong>{{ (store.activeAttack.success_probability * 100).toFixed(1) }} %</strong></p>
          <div class="invest-row">
            <label>Investir réputation (attaquant)</label>
            <input v-model.number="investAmount" type="number" min="0" class="input input-sm" placeholder="0" />
            <button
              type="button"
              class="btn btn-primary btn-sm"
              :disabled="investing || !investAmount || investAmount < 1"
              @click="doInvest(store.activeAttack.id)"
            >
              {{ investing ? '...' : 'Investir' }}
            </button>
          </div>
        </section>

        <!-- Défense en cours (détectée) -->
        <section v-if="store.activeDefense && store.activeDefense.detected" class="card defense-card defense-detected">
          <h2>⚠️ Attaque détectée</h2>
          <p>Un joueur vous attaque. Temps restant : {{ formatMs(Math.max(0, store.activeDefense.resolve_at - Date.now())) }}.</p>
          <p>Chance actuelle de succès attaquant : <strong>{{ (store.activeDefense.success_probability * 100).toFixed(1) }} %</strong></p>
          <div class="invest-row">
            <label>Investir réputation (défense)</label>
            <input v-model.number="defenseInvestAmount" type="number" min="0" class="input input-sm" placeholder="0" />
            <button
              type="button"
              class="btn btn-primary btn-sm"
              :disabled="defenseInvesting || !defenseInvestAmount || defenseInvestAmount < 1"
              @click="doInvestDefense(store.activeDefense.id)"
            >
              {{ defenseInvesting ? '...' : 'Investir' }}
            </button>
          </div>
        </section>

        <!-- Historique des attaques -->
        <section class="card history-card">
          <h2>Historique des attaques</h2>
          <p class="meta">Dernières attaques que vous avez lancées.</p>
          <ul v-if="store.historyAttacks.length === 0" class="history-list empty">
            <li>Aucune attaque résolue.</li>
          </ul>
          <ul v-else class="history-list">
            <li v-for="h in store.historyAttacks" :key="h.id" class="history-item" :class="h.result">
              <span class="history-other">{{ h.other_pseudo }}</span>
              <span class="history-result">{{ h.result === 'success' ? 'Victoire' : 'Défaite' }}</span>
              <span v-if="h.reputation_stolen != null && h.reputation_stolen > 0" class="history-rep">+{{ formatNumber(h.reputation_stolen) }} rép.</span>
              <span class="history-date">{{ formatDate(h.resolve_at) }}</span>
            </li>
          </ul>
        </section>

        <!-- Historique des défenses -->
        <section class="card history-card">
          <h2>Historique des défenses</h2>
          <p class="meta">Dernières attaques subies.</p>
          <ul v-if="store.historyDefenses.length === 0" class="history-list empty">
            <li>Aucune défense résolue.</li>
          </ul>
          <ul v-else class="history-list">
            <li v-for="h in store.historyDefenses" :key="h.id" class="history-item" :class="h.result">
              <span class="history-other">{{ h.other_pseudo }}</span>
              <span class="history-result">{{ h.result === 'success' ? 'Défaite' : 'Victoire' }}</span>
              <span v-if="h.reputation_stolen != null && h.reputation_stolen > 0" class="history-rep">−{{ formatNumber(h.reputation_stolen) }} rép.</span>
              <span class="history-date">{{ formatDate(h.resolve_at) }}</span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { usePvpStore } from '../stores/pvpStore.js';

const store = usePvpStore();
const targetsList = ref([]);
const targetsLoaded = ref(false);
const attackingId = ref(null);
const investAmount = ref(0);
const defenseInvestAmount = ref(0);
const investing = ref(false);
const defenseInvesting = ref(false);

function formatNumber(n) {
  return Math.round(Number(n) ?? 0).toLocaleString('fr-FR');
}
function formatMs(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m} min ${sec} s`;
}
function formatDate(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function loadTargets() {
  targetsLoaded.value = false;
  try {
    const list = await store.fetchTargets();
    targetsList.value = list;
    targetsLoaded.value = true;
  } catch {
    targetsList.value = [];
    targetsLoaded.value = true;
  }
}

async function launchAttack(defenderId) {
  attackingId.value = defenderId;
  try {
    await store.launchAttack(defenderId);
    investAmount.value = 0;
  } catch (err) {
    const msg = err.response?.data?.error ?? 'Erreur';
    store.error = msg;
  } finally {
    attackingId.value = null;
  }
}

async function doInvest(attackId) {
  if (!investAmount.value || investAmount.value < 1) return;
  investing.value = true;
  try {
    await store.invest(attackId, Math.floor(investAmount.value));
    investAmount.value = 0;
  } catch (err) {
    store.error = err.response?.data?.error ?? 'Erreur';
  } finally {
    investing.value = false;
  }
}

async function doInvestDefense(attackId) {
  if (!defenseInvestAmount.value || defenseInvestAmount.value < 1) return;
  defenseInvesting.value = true;
  try {
    await store.invest(attackId, Math.floor(defenseInvestAmount.value));
    defenseInvestAmount.value = 0;
  } catch (err) {
    store.error = err.response?.data?.error ?? 'Erreur';
  } finally {
    defenseInvesting.value = false;
  }
}

onMounted(async () => {
  if (store.unlocked) {
    try {
      await store.fetchStatus();
      if (store.unlocked) {
        await loadTargets();
        await store.fetchHistory();
      }
    } catch {}
  }
});
</script>

<style scoped>
.operations-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0.5rem 0.75rem 1rem;
  width: 100%;
}
.intro {
  margin-bottom: 1rem;
  color: var(--text-muted);
  font-size: 0.9rem;
}
.error {
  color: var(--error, #c44);
  margin-bottom: 0.75rem;
}

.operations-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}
@media (max-width: 768px) {
  .operations-grid {
    grid-template-columns: 1fr;
  }
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1rem;
  min-height: 0;
}
.card h2 {
  margin: 0 0 0.75rem 0;
  font-size: 1.1rem;
}
.meta {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin-bottom: 0.5rem;
}
.loading {
  color: var(--text-muted);
}
.stat-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem 1rem;
  margin-bottom: 0.75rem;
}
.stat-item {
  display: flex;
  flex-direction: column;
}
.stat-label {
  font-size: 0.8rem;
  color: var(--text-muted);
}
.stat-value {
  font-weight: 600;
}
.cooldown-box {
  padding: 0.5rem;
  background: rgba(255, 200, 0, 0.1);
  border-radius: 6px;
  font-size: 0.9rem;
  margin-top: 0.5rem;
}
.cooldown-box.protection {
  background: rgba(100, 200, 255, 0.1);
}
.targets-list {
  list-style: none;
  padding: 0;
  margin: 0.5rem 0 0 0;
}
.target-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--border);
}
.target-item:last-child {
  border-bottom: none;
}
.target-name {
  font-weight: 600;
  min-width: 100px;
}
.target-meta,
.target-chance {
  font-size: 0.85rem;
  color: var(--text-muted);
}
.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.85rem;
  margin-left: auto;
}
.timer,
.chance {
  margin: 0.5rem 0;
}
.invest-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.invest-row label {
  font-size: 0.9rem;
}
.input-sm {
  width: 100px;
  padding: 0.35rem;
}
.defense-detected {
  border-color: var(--warning, #e90);
  background: rgba(233, 144, 0, 0.05);
}

/* Historique */
.history-list {
  list-style: none;
  padding: 0;
  margin: 0;
  font-size: 0.9rem;
}
.history-list.empty {
  color: var(--text-muted);
}
.history-item {
  display: grid;
  grid-template-columns: 1fr auto auto auto;
  gap: 0.5rem 1rem;
  align-items: center;
  padding: 0.4rem 0;
  border-bottom: 1px solid var(--border);
}
.history-item:last-child {
  border-bottom: none;
}
.history-item.success .history-result {
  color: var(--success, #2ecc71);
}
.history-item.fail .history-result {
  color: var(--text-muted);
}
.history-other {
  font-weight: 600;
}
.history-rep {
  font-variant-numeric: tabular-nums;
}
.history-date {
  font-size: 0.8rem;
  color: var(--text-muted);
}
@media (max-width: 600px) {
  .history-item {
    grid-template-columns: 1fr auto;
    gap: 0.25rem;
  }
  .history-date {
    grid-column: 1 / -1;
  }
}
</style>
