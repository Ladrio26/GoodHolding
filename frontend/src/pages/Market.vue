<template>
  <div class="page market-page">
    <h1>Marché</h1>
    <p class="market-intro">Échangez des euros contre des compétences (et inversement) avec les autres joueurs.</p>

    <p v-if="marketStore.error" class="error">{{ marketStore.error }}</p>

    <div class="market-layout">
      <section class="card create-card">
        <h2>Créer une offre</h2>
        <p v-if="hasExistingOffer" class="meta warning">Vous avez déjà une offre en attente. Annulez-la pour en créer une nouvelle.</p>
        <div class="tabs">
          <button
            type="button"
            class="tab"
            :class="{ active: createTab === 'sell_euros' }"
            @click="createTab = 'sell_euros'"
          >
            Vendre des €
          </button>
          <button
            type="button"
            class="tab"
            :class="{ active: createTab === 'sell_skill' }"
            @click="createTab = 'sell_skill'"
          >
            Vendre des compétences
          </button>
        </div>

        <template v-if="createTab === 'sell_euros'">
          <p class="meta">Vous déposez des euros et demandez des compétences (prix autorisé : 50 % à 100 % de la valeur en €).</p>
          <div class="form-row">
            <label>Montant (€)</label>
            <input v-model.number="createAmount" type="number" min="1" step="1" class="input" placeholder="ex. 1000" />
          </div>
          <div class="form-row">
            <label>Prix demandé (compétences)</label>
            <input v-model.number="createPrice" type="number" min="1" step="1" class="input" placeholder="ex. 500 à 1000" />
          </div>
        </template>
        <template v-else>
          <p class="meta">Vous déposez des compétences et demandez des euros (prix autorisé : 100 % à 200 % de la valeur en comp.).</p>
          <div class="form-row">
            <label>Montant (compétences)</label>
            <input v-model.number="createAmount" type="number" min="1" step="1" class="input" placeholder="ex. 1000" />
          </div>
          <div class="form-row">
            <label>Prix demandé (€)</label>
            <input v-model.number="createPrice" type="number" min="1" step="1" class="input" placeholder="ex. 1000 à 2000" />
          </div>
        </template>
        <div class="form-actions">
          <button
            type="button"
            class="btn"
            :disabled="creating || hasExistingOffer || !createAmount || !createPrice"
            @click="onCreateOffer"
          >
            {{ creating ? '...' : hasExistingOffer ? 'Une offre en attente' : 'Créer l\'offre' }}
          </button>
        </div>
        <p v-if="createError" class="meta error">{{ createError }}</p>
      </section>

      <section class="card offers-card">
        <h2>Offres en ligne</h2>
        <button type="button" class="btn btn-sm refresh-btn" :disabled="marketStore.loading" @click="refreshOffers">
          {{ marketStore.loading ? 'Chargement…' : 'Rafraîchir' }}
        </button>
        <ul v-if="marketStore.offers.length" class="offers-list">
          <li v-for="o in marketStore.offers" :key="o.id" class="offer-row">
            <span class="offer-seller">Vendeur {{ o.seller_pseudo || '#' + o.seller_user_id }}</span>
            <template v-if="o.type === 'sell_euros'">
              <span class="offer-desc">Propose {{ formatEuros(o.amount_euros_cents) }} €</span>
              <span class="offer-desc">Demande {{ formatNumber(o.price_skill) }} comp.</span>
            </template>
            <template v-else>
              <span class="offer-desc">Propose {{ formatNumber(o.amount_skill) }} comp.</span>
              <span class="offer-desc">Demande {{ formatEuros(o.price_euros_cents) }} €</span>
            </template>
            <div class="offer-actions">
              <template v-if="isMyOffer(o)">
                <button type="button" class="btn btn-sm btn-danger" :disabled="cancellingId === o.id" @click="onCancel(o.id)">
                  {{ cancellingId === o.id ? '...' : 'Annuler' }}
                </button>
              </template>
              <template v-else>
                <button
                  type="button"
                  class="btn btn-sm"
                  :class="{ 'btn-available': buyingId !== o.id && canAffordOffer(o) }"
                  :disabled="buyingId === o.id"
                  @click="onBuy(o.id)"
                >
                  {{ buyingId === o.id ? '...' : 'Acheter' }}
                </button>
              </template>
            </div>
          </li>
        </ul>
        <p v-else-if="!marketStore.loading" class="no-offers">Aucune offre pour le moment.</p>
      </section>

      <section class="card history-card">
        <h2>Historique des achats et ventes</h2>
        <button type="button" class="btn btn-sm refresh-btn" :disabled="marketStore.loadingHistory" @click="refreshHistory">
          {{ marketStore.loadingHistory ? 'Chargement…' : 'Rafraîchir' }}
        </button>
        <ul v-if="marketStore.history.length" class="history-list">
          <li v-for="t in marketStore.history" :key="t.id" class="history-row" :class="historySide(t)">
            <span class="history-badge">{{ historySide(t) === 'bought' ? 'Achat' : 'Vente' }}</span>
            <span class="history-desc">{{ historyDescription(t) }}</span>
            <span class="history-other">{{ historyOtherLabel(t) }} {{ historyOtherPseudo(t) }}</span>
            <span class="history-date">{{ formatDate(t.created_at) }}</span>
          </li>
        </ul>
        <p v-else-if="!marketStore.loadingHistory && authStore.userId" class="no-history">Aucun achat ni vente pour le moment.</p>
        <p v-else-if="!authStore.userId" class="no-history meta">Connectez-vous pour voir votre historique.</p>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useMarketStore } from '../stores/marketStore.js';
import { useAuthStore } from '../stores/authStore.js';
import { useGameStore } from '../stores/gameStore.js';

const marketStore = useMarketStore();
const authStore = useAuthStore();
const gameStore = useGameStore();

const hasExistingOffer = computed(() =>
  authStore.userId != null &&
  (marketStore.offers ?? []).some((o) => String(o.seller_user_id) === String(authStore.userId))
);

const createTab = ref('sell_euros');
const createAmount = ref(null);
const createPrice = ref(null);
const creating = ref(false);
const createError = ref('');
const buyingId = ref(null);
const cancellingId = ref(null);

function formatEuros(cents) {
  return Math.floor(Number(cents ?? 0) / 100).toLocaleString('fr-FR');
}
function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('fr-FR');
}

function isMyOffer(o) {
  return authStore.userId != null && String(o.seller_user_id) === String(authStore.userId);
}

function canAffordOffer(o) {
  if (!o) return false;
  if (o.type === 'sell_euros') {
    return (gameStore.skill ?? 0) >= (o.price_skill ?? 0);
  }
  return (gameStore.euros ?? 0) * 100 >= (o.price_euros_cents ?? 0);
}

async function refreshOffers() {
  try {
    await marketStore.fetchOffers();
  } catch (_) {}
}

async function onCreateOffer() {
  createError.value = '';
  const type = createTab.value;
  const amount = Number(createAmount.value);
  const price = Number(createPrice.value);
  if (hasExistingOffer.value) return;
  if (!amount || amount <= 0 || !price || price <= 0) {
    createError.value = 'Montant et prix doivent être des nombres positifs.';
    return;
  }
  creating.value = true;
  try {
    await marketStore.createOffer({ type, amount, price });
    createAmount.value = null;
    createPrice.value = null;
    await gameStore.fetchGameState();
  } catch (err) {
    const errCode = err.response?.data?.error;
    createError.value = errCode === 'already_has_offer'
      ? 'Vous avez déjà une offre en attente.'
      : (err.response?.data?.detail || errCode || 'Erreur');
  } finally {
    creating.value = false;
  }
}

async function onBuy(offerId) {
  buyingId.value = offerId;
  marketStore.error = null;
  try {
    await marketStore.buyOffer(offerId);
    await gameStore.fetchGameState();
  } catch (err) {
    const msg = err.response?.data?.error || 'Erreur';
    marketStore.error = msg;
  } finally {
    buyingId.value = null;
  }
}

async function onCancel(offerId) {
  cancellingId.value = offerId;
  marketStore.error = null;
  try {
    await marketStore.cancelOffer(offerId);
    await gameStore.fetchGameState();
  } catch (err) {
    marketStore.error = err.response?.data?.error || 'Erreur';
  } finally {
    cancellingId.value = null;
  }
}

function historySide(t) {
  if (!authStore.userId) return null;
  return String(t.buyer_user_id) === String(authStore.userId) ? 'bought' : 'sold';
}

function historyDescription(t) {
  if (t.offer_type === 'sell_euros') {
    return `${formatEuros(t.amount_euros_cents)} € → ${formatNumber(t.price_skill)} comp.`;
  }
  return `${formatNumber(t.amount_skill)} comp. → ${formatEuros(t.price_euros_cents)} €`;
}

function historyOtherLabel(t) {
  return historySide(t) === 'bought' ? 'à' : 'à';
}

function historyOtherPseudo(t) {
  const side = historySide(t);
  if (side === 'bought') return t.seller_pseudo || '#' + t.seller_user_id;
  return t.buyer_pseudo || '#' + t.buyer_user_id;
}

function formatDate(createdAt) {
  if (!createdAt) return '';
  const d = new Date(createdAt);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function refreshHistory() {
  if (!authStore.userId) return;
  try {
    await marketStore.fetchHistory();
  } catch (_) {}
}

onMounted(() => {
  refreshOffers();
  refreshHistory();
});
</script>

<style scoped>
.market-page {
  max-width: none;
  margin-left: -1.5rem;
  margin-right: -1.5rem;
  width: calc(100% + 3rem);
  padding: 0.25rem 0 1rem;
  box-sizing: border-box;
}

.market-intro {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  color: var(--text-muted, #94a3b8);
}

.market-layout {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

@media (max-width: 900px) {
  .market-layout {
    grid-template-columns: 1fr;
  }
}

.create-card .tabs {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.tab {
  padding: 0.35rem 0.75rem;
  border: 1px solid var(--border, #334155);
  background: var(--bg-secondary, #1e293b);
  color: var(--text, #e2e8f0);
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
}

.tab.active {
  background: var(--accent, #6366f1);
  border-color: var(--accent, #6366f1);
}

.tab:hover:not(.active) {
  background: var(--bg-hover, #334155);
}

.meta {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: var(--text-muted, #94a3b8);
}

.form-row {
  margin-bottom: 0.5rem;
}

.form-row label {
  display: block;
  font-size: 0.85rem;
  margin-bottom: 0.25rem;
}

.form-actions {
  margin-top: 0.75rem;
}

.refresh-btn {
  margin-bottom: 0.5rem;
}

.offers-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.offer-row {
  display: grid;
  grid-template-columns: 1fr auto auto auto;
  gap: 0.5rem;
  align-items: center;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--border, #334155);
  font-size: 0.9rem;
}

.offer-row:last-child {
  border-bottom: none;
}

.offer-seller {
  font-weight: 500;
}

.offer-desc {
  color: var(--text-muted, #94a3b8);
}

.offer-actions {
  justify-self: end;
}

.no-offers {
  margin: 0;
  font-style: italic;
  color: var(--text-muted, #94a3b8);
}

.error {
  color: var(--error, #f87171);
  margin: 0 0 0.5rem;
}

.warning {
  color: var(--warning, #fbbf24);
  margin: 0 0 0.5rem;
}

.btn.btn-available {
  background: #16a34a;
  border-color: #15803d;
  color: #fff;
}

.btn.btn-available:hover:not(:disabled) {
  background: #15803d;
}

.history-card .refresh-btn {
  margin-bottom: 0.5rem;
}

.history-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.history-row {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  gap: 0.5rem 1rem;
  align-items: center;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--border, #334155);
  font-size: 0.9rem;
}

.history-row:last-child {
  border-bottom: none;
}

.history-row.bought .history-badge {
  background: var(--accent-dim, #4338ca);
  color: #fff;
}

.history-row.sold .history-badge {
  background: #15803d;
  color: #fff;
}

.history-badge {
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-size: 0.8rem;
  font-weight: 600;
}

.history-desc {
  color: var(--text, #e2e8f0);
}

.history-other {
  color: var(--text-muted, #94a3b8);
  font-size: 0.85rem;
}

.history-date {
  color: var(--text-muted, #94a3b8);
  font-size: 0.85rem;
}

.no-history {
  margin: 0;
  font-style: italic;
  color: var(--text-muted, #94a3b8);
}
</style>
