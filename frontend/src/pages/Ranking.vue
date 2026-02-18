<template>
  <div class="page">
    <h1>Classement</h1>
    <p class="subtitle">{{ rankingSubtitle }}</p>

    <div class="ranking-tabs">
      <button
        type="button"
        class="tab-btn"
        :class="{ active: rankingStore.rankingType === 'score' }"
        @click="onRankingTypeChange({ target: { value: 'score' } })"
      >Score</button>
      <button
        type="button"
        class="tab-btn"
        :class="{ active: rankingStore.rankingType === 'pvp' }"
        @click="onRankingTypeChange({ target: { value: 'pvp' } })"
      >PvP</button>
    </div>
    <div v-if="isLadrio" class="ranking-type-select">
      <label for="ranking-type">Type de classement (admin) :</label>
      <select id="ranking-type" :value="rankingStore.rankingType" @change="onRankingTypeChange">
        <option value="score">Score</option>
        <option value="pvp">PvP</option>
        <option value="production_euros">Production €/h</option>
        <option value="production_skill">Production comp./h</option>
        <option value="production_reputation">Production rép./h</option>
        <option value="production_total">Production totale/h</option>
      </select>
    </div>

    <p v-if="rankingStore.error" class="error">{{ rankingStore.error }}</p>
    <p v-else-if="rankingStore.loading" class="loading">Chargement…</p>

    <div v-else class="ranking-wrap">
      <div class="ranking-header row">
        <span class="col-rank">Rang</span>
        <span class="col-email">Joueur</span>
        <span class="col-ent">Ent.</span>
        <span class="col-emp">Emp</span>
        <span class="col-score">{{ rankingColumnLabel }}</span>
      </div>
      <section
        v-for="entry in paginatedEntries"
        :key="entry.user_id"
        class="row-card"
        :class="{ 'is-current': entry.user_id === authStore.userId }"
      >
        <span class="col-rank">{{ entry.rank }}</span>
        <span class="col-email">
          <span class="player-name">{{ entry.pseudo || maskEmail(entry.email) }}</span>
          <span
            v-if="entry.last_world_contract_win"
            class="wc-badge"
            :title="wcTooltip(entry.last_world_contract_win)"
          >🏅</span>
          <span
            v-if="rankingStore.rankingType === 'score' && isActiveLastHour(entry)"
            class="star-active"
          >★</span>
          <span v-if="entry.holding_name" class="holding-name">({{ entry.holding_name }})</span>
        </span>
        <span class="col-ent">{{ entry.company_count ?? 0 }}</span>
        <span class="col-emp">{{ entry.employee_count ?? 0 }}</span>
        <span class="col-score">{{ formatScore(entry.score) }}</span>
      </section>
      <p v-if="!rankingStore.ranking.length" class="empty">Aucun joueur pour le moment.</p>

      <div v-if="totalPages > 1" class="pagination">
        <button type="button" :disabled="currentPage <= 1" @click="currentPage--">← Préc.</button>
        <span class="page-info">Page {{ currentPage }} / {{ totalPages }}</span>
        <button type="button" :disabled="currentPage >= totalPages" @click="currentPage++">Suiv. →</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRankingStore } from '../stores/rankingStore.js';
import { useAuthStore } from '../stores/authStore.js';

const PAGE_SIZE = 20;
const ADMIN_PSEUDO = 'Ladrio';

const rankingStore = useRankingStore();
const authStore = useAuthStore();
const currentPage = ref(1);

const isLadrio = computed(() => String(authStore.userPseudo ?? '').trim() === ADMIN_PSEUDO);

const rankingSubtitle = computed(() => {
  const t = rankingStore.rankingType;
  if (t === 'score') return 'Score = (€ dépensés + Compétences dépensées) ÷ 1000';
  if (t === 'pvp') return 'Classement PvP (score d’attaque / défense)';
  if (t === 'production_euros') return 'Classement par production d’euros par heure';
  if (t === 'production_skill') return 'Classement par production de compétences par heure';
  if (t === 'production_reputation') return 'Classement par production de réputation par heure';
  if (t === 'production_total') return 'Classement par production totale (€ + comp. + rép.) par heure';
  return 'Score = (€ dépensés + Compétences dépensées) ÷ 1000';
});

const rankingColumnLabel = computed(() => {
  const t = rankingStore.rankingType;
  if (t === 'score') return 'Score';
  if (t === 'pvp') return 'Score PvP';
  if (t === 'production_euros') return '€/h';
  if (t === 'production_skill') return 'Comp./h';
  if (t === 'production_reputation') return 'Rép./h';
  if (t === 'production_total') return 'Total/h';
  return 'Score';
});

function onRankingTypeChange(ev) {
  const type = (ev?.target?.value ?? ev) ?? 'score';
  rankingStore.fetchRanking(type).then(() => {
    const list = rankingStore.ranking ?? [];
    const idx = list.findIndex((e) => e.user_id === authStore.userId);
    if (idx >= 0) currentPage.value = pageForRank(idx + 1);
    else currentPage.value = 1;
  }).catch(() => {});
}

const totalPages = computed(() =>
  Math.max(1, Math.ceil((rankingStore.ranking?.length ?? 0) / PAGE_SIZE))
);

const paginatedEntries = computed(() => {
  const list = rankingStore.ranking ?? [];
  const start = (currentPage.value - 1) * PAGE_SIZE;
  return list.slice(start, start + PAGE_SIZE);
});

function pageForRank(rank) {
  return Math.ceil(rank / PAGE_SIZE);
}

function wcTooltip(win) {
  if (!win) return '';
  const date = win.ended_at ? new Date(Number(win.ended_at)).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
  return `Vainqueur — "${win.contract_name || 'Contrat'}"\nRécompense : ${win.reward_text || '—'}\nVictoire : ${date}`;
}

onMounted(() => {
  rankingStore.fetchRanking(rankingStore.rankingType).then(() => {
    const list = rankingStore.ranking ?? [];
    const idx = list.findIndex((e) => e.user_id === authStore.userId);
    if (idx >= 0) currentPage.value = pageForRank(idx + 1);
    else currentPage.value = 1;
  }).catch(() => {});
});

watch(() => rankingStore.ranking?.length, () => {
  const list = rankingStore.ranking ?? [];
  const idx = list.findIndex((e) => e.user_id === authStore.userId);
  if (idx >= 0) currentPage.value = pageForRank(idx + 1);
});

function maskEmail(email) {
  if (!email || typeof email !== 'string') return '—';
  const [local, domain] = email.split('@');
  if (!domain) return email;
  if (local.length <= 2) return local + '***@' + domain;
  return local.slice(0, 2) + '***@' + domain;
}

function formatScore(score) {
  return Math.round(Number(score ?? 0)).toLocaleString('fr-FR');
}

const MS_1H = 60 * 60 * 1000;

/** Classement score : joué il y a moins d'une heure → afficher une étoile. */
function isActiveLastHour(entry) {
  const ms = entry?.last_activity_at_ms;
  if (ms == null || typeof ms !== 'number') return false;
  return (Date.now() - ms) <= MS_1H;
}
</script>

<style scoped>
.page {
  max-width: 560px;
  margin: 0 auto;
  padding: 0.25rem 0.5rem 1rem;
}

h1 {
  text-align: center;
  margin: 0 0 0.2rem 0;
  font-size: 1.25rem;
}

.subtitle {
  text-align: center;
  color: var(--text-muted);
  font-size: 0.75rem;
  margin: 0 0 0.5rem 0;
}

.ranking-tabs {
  display: flex;
  gap: 0.25rem;
  margin-bottom: 0.75rem;
  justify-content: center;
}

.ranking-tabs .tab-btn {
  padding: 0.4rem 0.75rem;
  font-size: 0.9rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text);
  cursor: pointer;
}

.ranking-tabs .tab-btn:hover {
  background: var(--bg-hover, rgba(255,255,255,0.06));
}

.ranking-tabs .tab-btn.active {
  background: var(--primary, #4a9);
  border-color: var(--primary, #4a9);
  color: #fff;
}

.ranking-type-select {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  flex-wrap: wrap;
}

.ranking-type-select label {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.ranking-type-select select {
  padding: 0.35rem 0.6rem;
  font-size: 0.85rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text);
  min-width: 12rem;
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

.ranking-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.08rem;
}

.ranking-header {
  display: flex;
  align-items: center;
  padding: 0.2rem 0.5rem;
  font-weight: 600;
  font-size: 0.8rem;
  color: var(--text-muted);
  background: var(--bg-card);
  border-radius: 4px;
  border: 1px solid var(--border);
}

.ranking-header .col-rank,
.ranking-header .col-email,
.ranking-header .col-ent,
.ranking-header .col-emp,
.ranking-header .col-score {
  color: var(--text-muted);
}

.row-card {
  display: flex;
  align-items: center;
  padding: 0.2rem 0.5rem;
  gap: 0.75rem;
  font-size: 0.85rem;
  background: var(--bg-card);
  border-radius: 4px;
  border: 1px solid var(--border);
}

.row-card.is-current {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent-bg);
}

.row,
.row-card {
  --col-rank: 2.5rem;
  --col-ent: 2.5rem;
  --col-emp: 2.5rem;
  --col-score: 4rem;
}

.col-rank {
  flex: 0 0 var(--col-rank);
  font-weight: 600;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.col-email {
  flex: 1;
  min-width: 0;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-name {
  font-weight: 500;
}

.star-active {
  margin-left: 0.25rem;
  color: var(--accent, #eab308);
  font-size: 0.75rem;
  line-height: 1;
}

.holding-name {
  margin-left: 0.25rem;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.col-ent {
  flex: 0 0 var(--col-ent);
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--text);
}

.col-emp {
  flex: 0 0 var(--col-emp);
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--text);
}

.col-score {
  flex: 0 0 var(--col-score);
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--accent-hover);
}

.empty {
  text-align: center;
  color: var(--text-muted);
  padding: 0.75rem;
  font-size: 0.9rem;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  margin-top: 0.5rem;
  padding: 0.35rem 0;
}

.pagination button {
  padding: 0.3rem 0.6rem;
  font-size: 0.8rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text);
  cursor: pointer;
}

.pagination button:hover:not(:disabled) {
  background: var(--accent-bg);
  border-color: var(--accent);
}

.pagination button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-info {
  font-size: 0.85rem;
  color: var(--text-muted);
}
</style>
