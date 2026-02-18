<template>
  <div class="holding-event-page">
    <h1>Évènement Holding</h1>

    <div v-if="!authStore.isAuthenticated" class="auth-required">
      <p>Connectez-vous pour accéder aux évènements holding.</p>
    </div>

    <div v-else-if="!holdingStore.holding" class="auth-required">
      <p>Vous devez rejoindre une holding pour participer aux évènements.</p>
    </div>

    <div v-else-if="!holdingStore.event" class="empty-event">
      <p>Aucun évènement en cours. Les évènements apparaissent à 18h chaque jour (heure de Paris).</p>
      <p class="hint">Revenez demain à 18h pour le prochain évènement.</p>
    </div>

    <template v-else>
      <div class="event-card" :class="{ completed: holdingStore.event.completed }">
        <header class="event-header">
          <h2>{{ holdingStore.event.name }}</h2>
          <span class="event-difficulty">Difficulté : {{ holdingStore.event.difficulty }}/10</span>
        </header>

        <div v-if="holdingStore.event.active" class="event-timer">
          <span v-if="remainingMs > 0">
            Temps restant : {{ formatRemaining(remainingMs) }}
          </span>
          <span v-else class="event-ended">Terminé</span>
        </div>

        <div v-else-if="holdingStore.event.completed" class="event-result">
          <span v-if="holdingStore.event.success" class="success">✓ Succès ! Récompenses + remboursement des contributions</span>
          <span v-else class="failure">✗ Échec — remboursement complet des contributions</span>
          <div v-if="holdingStore.event.success && holdingStore.event.myGains" class="my-gains-box">
            <strong class="my-gains-title">🎁 Vos gains (récompense individuelle) :</strong>
            <div class="my-gains-values">
              <span v-if="(holdingStore.event.myGains.eurosCents ?? 0) > 0">{{ formatNum(holdingStore.event.myGains.eurosCents / 100) }} €</span>
              <span v-if="(holdingStore.event.myGains.skill ?? 0) > 0">{{ (holdingStore.event.myGains.eurosCents ?? 0) > 0 ? ' · ' : '' }}{{ formatNum(holdingStore.event.myGains.skill) }} comp.</span>
              <span v-if="(holdingStore.event.myGains.reputation ?? 0) > 0">{{ ((holdingStore.event.myGains.eurosCents ?? 0) > 0 || (holdingStore.event.myGains.skill ?? 0) > 0) ? ' · ' : '' }}{{ formatNum(holdingStore.event.myGains.reputation) }} rép.</span>
              <span v-if="(holdingStore.event.myGains.eurosCents ?? 0) === 0 && (holdingStore.event.myGains.skill ?? 0) === 0 && (holdingStore.event.myGains.reputation ?? 0) === 0">—</span>
            </div>
          </div>
        </div>

        <section v-if="holdingStore.event.active && remainingMs > 0 && holdingStore.event.rewardsIfSuccess" class="rewards-preview">
          <h3>🎁 Récompenses en cas de succès</h3>
          <p class="rewards-preview-note">Votre récompense individuelle est fixe (calculée sur votre production). Les bonus holding sont tirés au sort par le jeu à la fin.</p>
          <div class="rewards-individual">
            <strong>Pour vous (garanti si succès) :</strong>
            <ul>
              <li v-if="(holdingStore.event.rewardsIfSuccess.individual.eurosCents ?? 0) > 0">
                {{ formatNum(holdingStore.event.rewardsIfSuccess.individual.eurosCents / 100) }} €
              </li>
              <li v-if="(holdingStore.event.rewardsIfSuccess.individual.skill ?? 0) > 0">
                {{ formatNum(holdingStore.event.rewardsIfSuccess.individual.skill) }} compétences
              </li>
              <li v-if="(holdingStore.event.rewardsIfSuccess.individual.reputation ?? 0) > 0">
                {{ formatNum(holdingStore.event.rewardsIfSuccess.individual.reputation) }} réputation
              </li>
              <template v-if="hasNoIndividualReward">
                <li>Récompense basée sur votre production (1h × multiplicateur difficulté)</li>
              </template>
            </ul>
          </div>
          <div class="rewards-holding">
            <strong>Pour la holding (tiré au sort à la fin) :</strong>
            <ul>
              <li v-for="(desc, i) in (holdingStore.event.rewardsIfSuccess.holdingDescriptions ?? [])" :key="i">{{ desc }}</li>
            </ul>
          </div>
        </section>

        <div class="event-targets">
          <h3>Objectifs</h3>
          <ul>
            <li v-if="holdingStore.event.targetEuros > 0">
              € : {{ formatNum(holdingStore.event.contributedEuros / 100) }} / {{ formatNum(holdingStore.event.targetEuros / 100) }}
              <span v-if="holdingStore.event.remainingEuros > 0" class="remaining">
                (reste {{ formatNum(holdingStore.event.remainingEuros / 100) }})
              </span>
            </li>
            <li v-if="holdingStore.event.targetSkill > 0">
              Compétences : {{ formatNum(holdingStore.event.contributedSkill) }} / {{ formatNum(holdingStore.event.targetSkill) }}
              <span v-if="holdingStore.event.remainingSkill > 0" class="remaining">
                (reste {{ formatNum(holdingStore.event.remainingSkill) }})
              </span>
            </li>
            <li v-if="holdingStore.event.targetReputation > 0">
              Réputation : {{ formatNum(holdingStore.event.contributedReputation) }} / {{ formatNum(holdingStore.event.targetReputation) }}
              <span v-if="holdingStore.event.remainingReputation > 0" class="remaining">
                (reste {{ formatNum(holdingStore.event.remainingReputation) }})
              </span>
            </li>
          </ul>
        </div>

        <form
          v-if="holdingStore.event.active && remainingMs > 0 && hasRemainingQuota"
          class="contribute-form"
          @submit.prevent="onContribute"
        >
          <h3>Contribuer</h3>
          <div class="form-row">
            <label>Ressource</label>
            <select v-model="formResourceType" class="form-select">
              <option
                v-for="opt in contributeResourceOptions"
                :key="opt.value"
                :value="opt.value"
              >
                {{ opt.label }}
              </option>
            </select>
          </div>
          <div class="form-row">
            <label>Quantité</label>
            <input
              v-model.number="formAmount"
              type="number"
              :min="0"
              :step="formResourceType === 'euros' ? 1 : 0.1"
              :placeholder="contributeAmountPlaceholder"
              class="form-input"
            />
          </div>
          <button
            type="submit"
            class="btn-contribute"
            :disabled="contributing || !canContribute"
          >
            {{ contributing ? '…' : 'Contribuer' }}
          </button>
        </form>

        <section class="top-contributors">
          <h3>Top contributeurs</h3>
          <ul>
            <li
              v-for="c in holdingStore.event.contributions"
              :key="c.userId"
              class="contributor-row"
            >
              <span class="contributor-name">{{ c.pseudo || `Joueur #${c.userId}` }}</span>
              <span class="contributor-amount">
                <template v-if="c.eurosCents > 0">{{ formatNum(c.eurosCents / 100) }} €</template>
                <template v-if="c.skill > 0">{{ c.eurosCents > 0 ? ' · ' : '' }}{{ formatNum(c.skill) }} comp.</template>
                <template v-if="c.reputation > 0">{{ (c.eurosCents > 0 || c.skill > 0) ? ' · ' : '' }}{{ formatNum(c.reputation) }} rép.</template>
                <template v-if="c.eurosCents === 0 && c.skill === 0 && c.reputation === 0">—</template>
              </span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useAuthStore } from '../stores/authStore.js';
import { useHoldingStore } from '../stores/holdingStore.js';

const authStore = useAuthStore();
const holdingStore = useHoldingStore();

const formResourceType = ref('euros');
const formAmount = ref(0);
const contributing = ref(false);

const remainingMs = computed(() => {
  const e = holdingStore.event;
  if (!e || !e.active || !e.endAtMs) return 0;
  return Math.max(0, e.endAtMs - Date.now());
});

const hasNoIndividualReward = computed(() => {
  const ind = holdingStore.event?.rewardsIfSuccess?.individual;
  if (!ind) return true;
  return (ind.eurosCents ?? 0) === 0 && (ind.skill ?? 0) === 0 && (ind.reputation ?? 0) === 0;
});

const hasRemainingQuota = computed(() => {
  const e = holdingStore.event;
  if (!e) return false;
  return ((e.remainingEuros ?? 0) > 0) || ((e.remainingSkill ?? 0) > 0) || ((e.remainingReputation ?? 0) > 0);
});

const contributeResourceOptions = computed(() => {
  const e = holdingStore.event;
  if (!e) return [];
  const opts = [];
  if ((e.targetEuros ?? 0) > 0 && (e.remainingEuros ?? 0) > 0) {
    opts.push({ value: 'euros', label: '€ (euros)' });
  }
  if ((e.targetSkill ?? 0) > 0 && (e.remainingSkill ?? 0) > 0) {
    opts.push({ value: 'skill', label: 'Compétences' });
  }
  if ((e.targetReputation ?? 0) > 0 && (e.remainingReputation ?? 0) > 0) {
    opts.push({ value: 'reputation', label: 'Réputation' });
  }
  return opts;
});

const contributeAmountPlaceholder = computed(() => {
  const e = holdingStore.event;
  if (!e) return '';
  if (formResourceType.value === 'euros') {
    const max = (e.remainingEuros ?? 0) / 100;
    return max ? `max ${formatNum(max)}` : '';
  }
  if (formResourceType.value === 'skill') {
    const max = e.remainingSkill ?? 0;
    return max ? `max ${formatNum(max)}` : '';
  }
  if (formResourceType.value === 'reputation') {
    const max = e.remainingReputation ?? 0;
    return max ? `max ${formatNum(max)}` : '';
  }
  return '';
});

const canContribute = computed(() => {
  const e = holdingStore.event;
  if (!e || !contributeResourceOptions.value.some((o) => o.value === formResourceType.value)) return false;
  const amount = Number(formAmount.value) ?? 0;
  if (amount <= 0) return false;
  if (formResourceType.value === 'euros') return (e.remainingEuros ?? 0) > 0;
  if (formResourceType.value === 'skill') return (e.remainingSkill ?? 0) > 0;
  if (formResourceType.value === 'reputation') return (e.remainingReputation ?? 0) > 0;
  return false;
});

let refreshInterval = null;

watch(contributeResourceOptions, (opts) => {
  if (opts.length > 0 && !opts.some((o) => o.value === formResourceType.value)) {
    formResourceType.value = opts[0].value;
  }
}, { immediate: true });

onMounted(() => {
  authStore.initFromStorage();
  if (authStore.isAuthenticated && holdingStore.holding) {
    holdingStore.fetchMyHolding().catch(() => {});
    holdingStore.fetchEvent().catch(() => {});
  }
  refreshInterval = setInterval(() => {
    if (holdingStore.event?.active) holdingStore.fetchEvent().catch(() => {});
  }, 5000);
});

onUnmounted(() => {
  if (refreshInterval) clearInterval(refreshInterval);
});

async function onContribute() {
  const amount = Math.max(0, Number(formAmount.value) || 0);
  if (amount <= 0 || !canContribute.value) return;
  let euros = 0;
  let skill = 0;
  let rep = 0;
  if (formResourceType.value === 'euros') {
    euros = amount;
  } else if (formResourceType.value === 'skill') {
    skill = amount;
  } else if (formResourceType.value === 'reputation') {
    rep = amount;
  }
  if (euros === 0 && skill === 0 && rep === 0) return;
  contributing.value = true;
  try {
    await holdingStore.contributeToEvent(euros, skill, rep);
    formAmount.value = 0;
  } catch (err) {
    // erreur affichée par le store
  } finally {
    contributing.value = false;
  }
}

function formatRemaining(ms) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const ss = s % 60;
  if (h > 0) return `${h}h ${mm}min`;
  if (mm > 0) return `${mm}min ${ss}s`;
  return `${ss}s`;
}

function formatNum(n) {
  return Number(n ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 });
}
</script>

<style scoped>
.holding-event-page {
  padding: 0.25rem 0 1rem;
  max-width: 640px;
  margin: 0 auto;
}

.holding-event-page h1 {
  margin: 0 0 0.5rem 0;
  font-size: 1.25rem;
}

.auth-required,
.empty-event {
  padding: 1rem;
  background: var(--bg-card);
  border-radius: 8px;
  color: var(--text-muted);
}

.empty-event .hint {
  font-size: 0.9rem;
  margin-top: 0.5rem;
}

.event-card {
  padding: 1rem;
  background: var(--bg-card);
  border: 2px solid var(--danger);
  border-radius: 8px;
}

.event-card.completed {
  border-color: var(--text-muted);
}

.event-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.event-header h2 {
  margin: 0;
  font-size: 1.1rem;
}

.event-difficulty {
  font-size: 0.9rem;
  color: var(--text-muted);
}

.event-timer,
.event-result {
  margin-bottom: 0.75rem;
  font-weight: 600;
}

.event-ended {
  color: var(--text-muted);
}

.event-result .success {
  color: var(--success);
}

.event-result .failure {
  color: var(--danger);
}

.my-gains-box {
  margin-top: 0.75rem;
  padding: 0.75rem 1rem;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid var(--success);
  border-radius: 8px;
  font-size: 0.95rem;
}

.my-gains-title {
  display: block;
  color: var(--success);
  margin-bottom: 0.35rem;
}

.my-gains-values {
  color: var(--text);
  font-weight: 500;
}

.rewards-preview {
  margin-bottom: 1rem;
  padding: 0.75rem;
  background: var(--bg);
  border-radius: 8px;
  border: 1px solid var(--success);
}

.rewards-preview h3 {
  margin: 0 0 0.5rem 0;
  font-size: 0.95rem;
  color: var(--text);
}

.rewards-preview-note {
  margin: 0 0 0.5rem 0;
  font-size: 0.8rem;
  color: var(--text-muted);
  font-style: italic;
}

.rewards-individual,
.rewards-holding {
  margin-top: 0.5rem;
  font-size: 0.9rem;
}

.rewards-individual ul,
.rewards-holding ul {
  margin: 0.25rem 0 0 1rem;
  padding: 0;
  list-style: disc;
}

.rewards-individual li,
.rewards-holding li {
  margin-bottom: 0.15rem;
}

.event-targets h3,
.contribute-form h3,
.top-contributors h3 {
  margin: 0 0 0.35rem 0;
  font-size: 0.95rem;
}

.event-targets ul {
  margin: 0 0 0.75rem 0;
  padding-left: 1.25rem;
}

.event-targets li {
  margin-bottom: 0.2rem;
}

.remaining {
  color: var(--text-muted);
  font-size: 0.9rem;
}

.contribute-form {
  margin-bottom: 1rem;
}

.form-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  margin-bottom: 0.5rem;
}

.form-row label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.9rem;
}

.form-row .form-select,
.form-row .form-input,
.form-row input {
  width: 6rem;
  padding: 0.25rem 0.4rem;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
}

.btn-contribute {
  padding: 0.4rem 0.8rem;
  border-radius: 6px;
  border: 2px solid var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
  font-weight: 600;
}

.btn-contribute:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.top-contributors ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.contributor-row {
  display: flex;
  justify-content: space-between;
  padding: 0.25rem 0;
  border-bottom: 1px solid var(--border);
  font-size: 0.9rem;
}

.contributor-row:last-child {
  border-bottom: none;
}

.contributor-name {
  font-weight: 500;
}

.contributor-amount {
  color: var(--text-muted);
}
</style>
