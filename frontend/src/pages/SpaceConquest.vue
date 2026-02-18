<template>
  <div class="page space-conquest">
    <template v-if="!store.unlocked">
      <div class="locked-card card">
        <p>La Conquête Spatiale n'est pas encore débloquée.</p>
        <p>Débloquez le talent « Conquête Spatiale » dans les Spécialisations, puis complétez le projet Conquête Spatiale.</p>
        <router-link to="/specializations" class="btn-primary">Spécialisations</router-link>
        <router-link to="/projects" class="btn-secondary">Projets</router-link>
      </div>
      <p v-if="store.error" class="error">{{ store.error }}</p>
    </template>

    <template v-else>
      <p v-if="store.error" class="error">{{ store.error }}</p>

      <div class="space-conquest-inner">
      <section v-if="(store.zones ?? []).length > 0" class="card zones-card">
        <h2>Zones du jour</h2>
        <div class="zones-grid">
          <div
            v-for="z in store.zones"
            :key="z.id"
            class="zone-card"
            :class="z.difficulty"
          >
            <img v-if="z.imageUrl" :src="z.imageUrl" :alt="z.name" class="zone-img" />
            <div class="zone-info">
              <strong>{{ z.name }}</strong>
              <span class="zone-diff">{{ difficultyLabel(z.difficulty) }}</span>
              <p class="zone-probas">Intact {{ z.intact }}% · Endom. {{ z.damaged }}% · Perte {{ z.lost }}%</p>
              <p class="zone-gain">Gains ×{{ z.gainMultiplier }} · {{ z.wheelTickets ? z.wheelTickets + ' ticket(s)' : '' }}</p>
              <p v-if="z.dailyModifier" class="zone-mod">{{ z.dailyModifier.name }}</p>
            </div>
          </div>
        </div>
      </section>

      <div class="two-columns">
        <div class="col-left">
          <section class="card rockets-card">
            <h2>Fusées</h2>
            <p class="rockets-count">
              Fusées : <strong>{{ store.rocketCount }} / {{ store.rocketCountMax }}</strong>
              <button
                v-if="store.rocketCount < store.rocketCountMax"
                type="button"
                class="btn-build-rocket btn-primary"
                :disabled="buildingRocket"
                @click="onBuildRocket"
              >
                {{ buildingRocket ? '...' : 'Construire une fusée' }}
              </button>
            </p>
            <div class="rockets-grid">
              <div
                v-for="r in activeRockets"
                :key="r.id"
                class="rocket-card"
                :class="{ 'in-mission': r.status === 'in_mission' }"
              >
                <img src="/images/Fusee.png" :alt="r.name || 'Fusée'" class="rocket-card-img" />
                <div class="rocket-header">
                  <span v-if="editingRocketId === r.id" class="rename-inline">
                    <input
                      v-model="renameValue"
                      type="text"
                      class="rename-input"
                      maxlength="100"
                      @keydown.enter="saveRename(r.id)"
                      @keydown.escape="cancelRename"
                    />
                    <button type="button" class="btn-sm btn-primary" @click="saveRename(r.id)">OK</button>
                    <button type="button" class="btn-sm btn-secondary" @click="cancelRename">Annuler</button>
                  </span>
                  <span v-else class="rocket-name">
                    {{ r.name || 'Fusée' }}
                    <button
                      type="button"
                      class="btn-rename"
                      aria-label="Renommer"
                      @click="startRename(r)"
                    >
                      ✎
                    </button>
                  </span>
                </div>
                <p class="rocket-meta">
                  Niveau {{ r.upgradeLevel }} · Cap. {{ r.capacity ?? r.upgradeLevel }} · Plafond loot {{ formatEur(5 * (r.rocketValueEur ?? r.euroSpentTotal / 100)) }} €
                </p>
                <p class="rocket-status">
                  <span v-if="r.status === 'available'" class="status-ok">Disponible</span>
                  <span v-else class="status-busy">En mission</span>
                </p>
                <p v-if="r.status === 'available' && (r.upgradeLevel ?? 0) === 0" class="rocket-niveau-zero">
                  Non sélectionnable pour une mission (niv. 0 — améliorez pour lancer).
                </p>
                <div v-if="r.status === 'available'" class="rocket-actions">
                  <button
                    v-if="(r.upgradeLevel ?? 0) < 10"
                    type="button"
                    class="btn-upgrade"
                    :disabled="upgradingId === r.id || !canAffordUpgrade"
                    @click="onUpgrade(r)"
                  >
                    <template v-if="upgradingId === r.id">...</template>
                    <template v-else>
                      <span class="btn-upgrade-label">Améliorer</span>
                      <span class="btn-upgrade-cost">{{ formatEur(upgradeCostEur) }} €</span>
                    </template>
                  </button>
                  <button
                    type="button"
                    class="btn-danger btn-delete-rocket"
                    :disabled="deletingId === r.id"
                    @click="onDeleteRocket(r)"
                  >
                    {{ deletingId === r.id ? '...' : 'Supprimer' }}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section v-if="destroyedRockets.length > 0" class="card graveyard-card collapsible-card">
            <button type="button" class="collapsible-header" :aria-expanded="showGraveyard" @click="showGraveyard = !showGraveyard">
              <span class="collapsible-icon" aria-hidden="true">{{ showGraveyard ? '▼' : '▶' }}</span>
              <h2 class="graveyard-title collapsible-title">Cimetière</h2>
            </button>
            <div v-show="showGraveyard" class="collapsible-body">
              <ul class="graveyard-list">
                <li
                  v-for="r in destroyedRockets"
                  :key="r.id"
                  class="graveyard-item"
                >
                  {{ r.name || 'Fusée' }} — niv. {{ r.upgradeLevel }} · ~{{ formatEur(r.euroSpentTotal / 100) }} €
                </li>
              </ul>
            </div>
          </section>
        </div>

        <div class="col-right">
          <section class="card launch-card">
            <div class="launch-card-bg" aria-hidden="true"></div>
            <div class="launch-card-content">
            <h2>Lancer une mission</h2>
            <div v-if="store.activeMissions.length >= store.rocketCountMax" class="no-slots">
              Toutes vos fusées sont en mission.
            </div>
            <template v-else>
              <div class="launch-form">
                <div class="form-row">
                  <label>Zone (requis)</label>
                  <select v-model="launchForm.zoneId" class="form-select">
                    <option value="">— Choisir une zone —</option>
                    <option
                      v-for="z in store.zones"
                      :key="z.id"
                      :value="z.id"
                    >
                      {{ z.name }} ({{ difficultyLabel(z.difficulty) }})
                    </option>
                  </select>
                </div>
                <div class="form-row">
                  <label>Fusée</label>
                  <select v-model="launchForm.rocketId" class="form-select">
                    <option value="">— Choisir —</option>
                    <option
                      v-for="r in store.availableRockets"
                      :key="r.id"
                      :value="r.id"
                    >
                      {{ r.name }} (niv. {{ r.upgradeLevel }}, cap. {{ r.capacity ?? r.upgradeLevel }})
                    </option>
                  </select>
                </div>
                <div class="form-row">
                  <label>Durée (heures)</label>
                  <select v-model.number="launchForm.durationHours" class="form-select">
                    <option
                      v-for="h in durationOptions"
                      :key="h"
                      :value="h"
                    >
                      {{ h }} h
                    </option>
                  </select>
                </div>
                <div class="form-row">
                  <label>Astronautes (max capacité fusée)</label>
                  <div class="astronaut-checkboxes">
                    <label v-for="a in availableAstronautsForMission" :key="a.id" class="checkbox-label">
                      <input
                        type="checkbox"
                        :value="a.id"
                        v-model="launchForm.astronautIds"
                        :disabled="launchForm.astronautIds.length >= selectedRocketCapacity && !launchForm.astronautIds.includes(a.id)"
                      />
                      {{ a.perkName || 'Astro' }} {{ a.flawName ? '(' + a.flawName + ')' : '' }}
                    </label>
                  </div>
                </div>
              </div>
              <div v-if="launchPreview" class="launch-preview">
                <p class="preview-title">Probabilités de retour</p>
                <p class="preview-probs">
                  Intact {{ launchPreview.probabilities?.intact ?? launchPreview.probabilities?.pIntact ?? 0 }}% ·
                  Endommagée {{ launchPreview.probabilities?.damaged ?? launchPreview.probabilities?.pDamaged ?? 0 }}% ·
                  Perte {{ launchPreview.probabilities?.lost ?? launchPreview.probabilities?.pCatastrophe ?? 0 }}%
                </p>
                <p v-if="launchPreview.estimatedReward" class="preview-max-gain">
                  Gains estimés (si retour intact) : {{ formatEur(Math.floor(launchPreview.estimatedReward.rewardEur ?? 0)) }} €, {{ formatNumber(Math.floor(launchPreview.estimatedReward.rewardComp ?? 0)) }} comp., {{ formatNumber(Math.floor(launchPreview.estimatedReward.rewardRep ?? 0)) }} rép.
                  <span v-if="(launchPreview.wheelTickets ?? 0) > 0"> · {{ launchPreview.wheelTickets }} ticket(s) roue</span>
                </p>
                <p v-else class="preview-max-gain">
                  Ressources max possibles : {{ maxTheoreticalResourcesLabel }}
                </p>
              </div>
              <button
                type="button"
                class="btn-primary btn-launch"
                :disabled="!canLaunch || launching"
                @click="onLaunch"
              >
                {{ launching ? '...' : 'Lancer la mission' }}
              </button>
            </template>
            </div>
          </section>

          <section class="card active-missions-card" v-if="store.activeMissions.length > 0">
            <h2>Missions en cours</h2>
            <div v-for="m in store.activeMissions" :key="m.id" class="mission-row">
              <div class="mission-main">
                <span>Fusée {{ getRocketName(m.rocketId) }} · {{ m.durationHours }}h · {{ m.astronautsSent }} astro.</span>
                <span class="countdown">{{ formatCountdown(m.endAt) }}</span>
              </div>
              <button
                type="button"
                class="btn-secondary btn-cancel-mission"
                :disabled="cancellingMissionId === m.id"
                @click="onCancelMission(m)"
              >
                {{ cancellingMissionId === m.id ? '...' : 'Annuler' }}
              </button>
            </div>
          </section>
        </div>
      </div>

      <section class="card astronauts-and-shop-card">
        <h2>Astronautes</h2>

        <div class="astronaut-and-shop-columns">
          <div class="astronaut-owned-col">
            <div v-if="(store.astronauts ?? []).length > 0" class="astronaut-list-section astronaut-owned-narrow">
              <p class="astronaut-list-subtitle">{{ store.astronautsAlive }} vivant(s) · {{ store.astronautsAvailable }} disponible(s)</p>
              <div class="astronaut-select-row">
                <label for="astronaut-select" class="astronaut-select-label">Choisir un astronaute :</label>
                <select id="astronaut-select" v-model="selectedAstronautId" class="form-select astronaut-select">
                  <option v-for="a in store.astronauts" :key="a.id" :value="a.id">
                    {{ a.name || 'Astronaute #' + a.id }} — {{ a.perkName || '—' }} / {{ a.flawName || '—' }}
                  </option>
                </select>
              </div>
              <div v-if="selectedAstronaut" class="astronaut-block astronaut-block-single">
                <div class="astronaut-block-content">
                  <p class="astronaut-line"><strong>Son nom :</strong> {{ selectedAstronaut.name || 'Astronaute #' + selectedAstronaut.id }}</p>
                  <p class="astronaut-line"><strong>Son bonus :</strong> {{ selectedAstronaut.perkName || '—' }}</p>
                  <p class="astronaut-line"><strong>Description du bonus :</strong> {{ selectedAstronaut.perkEffect || '—' }}</p>
                  <p class="astronaut-line"><strong>Son malus :</strong> {{ selectedAstronaut.flawName || '—' }}</p>
                  <p class="astronaut-line"><strong>Description du malus :</strong> {{ selectedAstronaut.flawEffect || '—' }}</p>
                </div>
              </div>
            </div>
            <p v-else class="astronaut-empty">Aucun astronaute. Achetez-en à la boutique.</p>
          </div>

          <div class="shop-section">
          <h3 class="shop-section-title">Boutique</h3>
          <p class="shop-refresh">Prochain refresh : {{ shopCountdown }}</p>
          <div class="shop-offers shop-offers-large">
            <div v-for="(offer, idx) in (store.shop?.offers ?? [])" :key="idx" class="offer-card offer-card-large" :class="offer.rarity">
              <div class="offer-card-bg" aria-hidden="true"></div>
              <span class="offer-rarity">{{ rarityLabel(offer.rarity) }}</span>
              <div class="offer-content">
                <div class="offer-perk-block">
                  <span class="offer-block-label">Avantage</span>
                  <p class="offer-name">{{ offer.perkName || '—' }}</p>
                  <p class="offer-effect offer-perk">{{ offer.perkEffect || '—' }}</p>
                </div>
                <div class="offer-flaw-block">
                  <span class="offer-block-label">Désavantage</span>
                  <p class="offer-name">{{ offer.flawName || '—' }}</p>
                  <p class="offer-effect offer-flaw">{{ offer.flawEffect || '—' }}</p>
                </div>
                <button
                  type="button"
                  class="btn-primary offer-buy-btn"
                  :disabled="buyingIndex !== null || !canAffordShopOffer"
                  @click="onBuyOffer(idx)"
                >
                  {{ buyingIndex === idx ? '...' : formatNumber(store.shop?.offerCostPerSlot ?? 10000) + ' comp.' }}
                </button>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>

      <section class="card summary-card">
        <h2>Résumé</h2>
        <div class="summary-grid">
          <span>Niveau projet : <strong>{{ store.level }}</strong></span>
          <span>Durée max mission : <strong>{{ store.maxDurationHours }} h</strong></span>
          <span>Fusées : <strong>{{ store.rocketCount }} / {{ store.rocketCountMax }}</strong></span>
          <span>Astronautes vivants : <strong>{{ store.astronautsAlive }}</strong> (dispo : {{ store.astronautsAvailable }})</span>
          <span v-if="store.activeMissions.length > 0">Missions en cours : <strong>{{ store.activeMissions.length }}</strong></span>
        </div>
      </section>

      <section class="card history-card">
        <h2>Historique des missions</h2>
        <button type="button" class="btn-secondary btn-sm" @click="loadHistory">Actualiser</button>
        <div v-if="store.missionHistory.length === 0" class="no-history">Aucune mission terminée.</div>
        <table v-else class="history-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Fusée</th>
              <th>Durée</th>
              <th>Résultat</th>
              <th>Événement</th>
              <th>Gains</th>
              <th>Pertes</th>
              <th>Tickets</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="h in store.missionHistory" :key="h.id" :class="h.outcome">
              <td>{{ formatDate(h.endAt) }}</td>
              <td>{{ h.rocketName || '—' }}</td>
              <td>{{ h.durationHours }}h</td>
              <td><span :class="'outcome-' + (h.outcome || '')">{{ outcomeLabel(h.outcome) }}</span></td>
              <td>{{ h.eventTitle || '—' }}</td>
              <td>{{ formatGains(h) }}</td>
              <td>{{ formatLosses(h) }}</td>
              <td>{{ h.wheelTicketsRewarded ? h.wheelTicketsRewarded : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      </div><!-- .space-conquest-inner -->

      <!-- Popup narrative (1 max par mission, non bloquante) -->
      <div v-if="currentPopup" class="popup-overlay" @click.self="closePopup">
        <div class="popup-modal card">
          <p class="popup-icon" aria-hidden="true">{{ currentPopup.icon }}</p>
          <p class="popup-text">{{ currentPopup.text }}</p>
          <button type="button" class="btn-primary popup-close" @click="closePopup">OK</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useSpaceConquestStore } from '../stores/spaceConquestStore.js';
import { useGameStore } from '../stores/gameStore.js';

const store = useSpaceConquestStore();
const gameStore = useGameStore();

const editingRocketId = ref(null);
const renameValue = ref('');
const upgradingId = ref(null);
const deletingId = ref(null);
const buildingRocket = ref(false);
const hireCost = ref(10000);
const upgradeCostEur = ref(0);
const hiring = ref(false);
const launching = ref(false);
const launchForm = ref({
  zoneId: '',
  rocketId: '',
  durationHours: 1,
  astronautIds: [],
});
const launchPreview = ref(null);
const buyingIndex = ref(null);
const selectedAstronautId = ref(null);
const showGraveyard = ref(false);
const cancellingMissionId = ref(null);

const POPUP_STORAGE_KEY = 'spaceConquestPopupsShown';
function loadPopupShownIds() {
  try {
    const raw = sessionStorage.getItem(POPUP_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}
function savePopupShownIds(set) {
  try {
    sessionStorage.setItem(POPUP_STORAGE_KEY, JSON.stringify([...set]));
  } catch {}
}
const popupShownForMissionIds = ref(loadPopupShownIds());
const currentPopup = ref(null);
const POPUP_ICONS = ['👽', '🚀', '✨'];

const activeRockets = computed(() =>
  (store.rockets ?? []).filter((r) => r.status !== 'destroyed')
);
const destroyedRockets = computed(() =>
  (store.rockets ?? []).filter((r) => r.status === 'destroyed')
);

const durationOptions = computed(() => {
  const max = Math.max(1, store.maxDurationHours);
  return Array.from({ length: max }, (_, i) => i + 1);
});
const selectedRocketCapacity = computed(() => {
  const rid = launchForm.value.rocketId;
  if (!rid) return 0;
  const r = store.rockets.find((x) => x.id === Number(rid));
  return r?.capacity ?? r?.upgradeLevel ?? 0;
});
const availableAstronautsForMission = computed(() => store.astronauts ?? []);
const selectedAstronaut = computed(() => {
  const id = selectedAstronautId.value;
  if (id == null) return null;
  return (store.astronauts ?? []).find((a) => a.id === id || a.id === Number(id)) ?? null;
});
const shopCountdown = computed(() => {
  const at = store.shop?.refreshAt ?? 0;
  if (!at) return '—';
  const rem = Math.max(0, at - Date.now());
  const m = Math.floor(rem / 60000);
  const s = Math.floor((rem % 60000) / 1000);
  return `${m} min ${s} s`;
});
const canAffordShopOffer = computed(() => (gameStore.skill ?? 0) >= (store.shop?.offerCostPerSlot ?? 10000));

const bonusRessourcesLabel = computed(() => {
  if (!launchPreview.value) return '—';
  const multDuree = launchPreview.value.multDuree ?? 1;
  const multAstro = launchPreview.value.multAstro ?? 1;
  const totalMult = multDuree * multAstro;
  const bonusPct = Math.round((totalMult - 1) * 100);
  if (bonusPct >= 0) {
    return `+${bonusPct}%`;
  }
  return `${bonusPct}%`;
});

const maxTheoreticalResourcesLabel = computed(() => {
  const prod = gameStore.production ?? {};
  const eurosPerHour = Number(prod.eurosPerHour ?? 0);
  const skillPerHour = Number(prod.skillPerHour ?? 0);
  const repPerHour = Number(prod.reputationPerHour ?? 0);
  const hours = Math.max(
    1,
    Math.floor(Number(launchPreview.value?.durationHours ?? launchForm.value.durationHours ?? 1))
  );
  const eurosMax = 0.05 * eurosPerHour * hours;
  const skillMax = 0.05 * skillPerHour * hours;
  const repMax = 0.05 * repPerHour * hours;
  if (eurosMax + skillMax + repMax <= 0) return '—';
  return `${formatEur(eurosMax)} € · ${formatNumber(skillMax)} comp. · ${formatNumber(repMax)} rép.`;
});

const canAffordUpgrade = computed(() => {
  const eur = gameStore.euros ?? 0;
  return eur * 100 >= upgradeCostEur.value * 100;
});
const canAffordHire = computed(() => (gameStore.skill ?? 0) >= hireCost.value);
const canLaunch = computed(() => {
  const r = launchForm.value.rocketId;
  const z = launchForm.value.zoneId;
  const d = Math.max(1, Math.min(store.maxDurationHours, launchForm.value.durationHours || 1));
  const ids = launchForm.value.astronautIds ?? [];
  const cap = selectedRocketCapacity.value;
  return z && r && store.availableRockets.some((x) => x.id === Number(r)) && ids.length >= 1 && ids.length <= cap && d >= 1;
});

function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('fr-FR');
}
function formatEur(n) {
  return Number(n ?? 0).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
function formatDate(ms) {
  if (!ms) return '—';
  return new Date(Number(ms)).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}
function formatCountdown(endAtMs) {
  const remaining = Math.max(0, Number(endAtMs) - Date.now());
  const h = Math.floor(remaining / 3600000);
  const m = Math.floor((remaining % 3600000) / 60000);
  const s = Math.floor((remaining % 60000) / 1000);
  return `${h}h ${m}m ${s}s`;
}
function outcomeLabel(o) {
  const map = { intact: 'Intact', damaged: 'Endommagée', catastrophe: 'Perte', lost: 'Perte' };
  return map[o] ?? o;
}
function rarityLabel(r) {
  const map = { common: 'Commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
  return map[r] ?? r;
}
function difficultyLabel(d) {
  const map = { easy: 'Facile', medium: 'Moyenne', hard: 'Difficile', impossible: 'Impossible' };
  return map[d] ?? d;
}
function formatGains(h) {
  const e = (h.rewardEur ?? 0) / 100;
  const c = h.rewardComp ?? 0;
  const r = h.rewardRep ?? 0;
  if (e + c + r === 0) return '—';
  return `${formatEur(e)} €, ${formatNumber(c)} comp., ${formatNumber(r)} rép.`;
}
function formatLosses(h) {
  const lost = h.astronautsLost ?? 0;
  const levels = ((h.rocketLevelDepart ?? 0) - (h.rocketLevelReturn ?? 0));
  if (lost === 0 && levels <= 0) return '—';
  const parts = [];
  if (lost > 0) parts.push(`${lost} astro.`);
  if (levels > 0) parts.push(`${levels} niv.`);
  return parts.join(', ');
}
function getRocketName(rocketId) {
  const r = store.rockets.find((x) => x.id === rocketId);
  return r?.name ?? `#${rocketId}`;
}

function tryShowNextPopup() {
  if (currentPopup.value) return;
  const history = store.missionHistory ?? [];
  const shown = popupShownForMissionIds.value;
  const withPopup = history.filter((m) => m.popupText && !shown.has(m.id));
  const first = withPopup[0];
  if (first) {
    currentPopup.value = {
      missionId: first.id,
      text: first.popupText,
      icon: POPUP_ICONS[first.id % POPUP_ICONS.length],
    };
  }
}
function closePopup() {
  if (currentPopup.value) {
    const next = new Set(popupShownForMissionIds.value);
    next.add(currentPopup.value.missionId);
    popupShownForMissionIds.value = next;
    savePopupShownIds(next);
    currentPopup.value = null;
  }
}

function startRename(r) {
  editingRocketId.value = r.id;
  renameValue.value = r.name || 'Fusée';
}
function cancelRename() {
  editingRocketId.value = null;
  renameValue.value = '';
}
async function onBuildRocket() {
  buildingRocket.value = true;
  try {
    await store.buildRocket();
  } catch (e) {
    // handled by store
  } finally {
    buildingRocket.value = false;
  }
}
async function saveRename(rocketId) {
  const v = (renameValue.value || '').trim().slice(0, 100) || 'Fusée';
  try {
    await store.renameRocket(rocketId, v);
    cancelRename();
  } catch (e) {
    // handled by store
  }
}

async function onUpgrade(r) {
  upgradingId.value = r.id;
  try {
    await store.upgradeRocket(r.id);
    await gameStore.fetchGameState();
  } catch (e) {
    // handled by store
  } finally {
    upgradingId.value = null;
  }
}

async function onDeleteRocket(r) {
  if (!confirm(`Supprimer la fusée « ${r.name || 'Fusée' } » ? Les coûts investis sont perdus, mais un slot fusée est libéré.`)) return;
  deletingId.value = r.id;
  try {
    await store.deleteRocket(r.id);
    await gameStore.fetchGameState();
  } catch (e) {
    // handled by store
  } finally {
    deletingId.value = null;
  }
}

async function onCancelMission(mission) {
  const confirmMsg = 'Annuler cette mission ? La fusée et les astronautes reviendront sans dégâts et sans gains.';
  if (!window.confirm(confirmMsg)) return;
  cancellingMissionId.value = mission.id;
  try {
    await store.cancelMission(mission.id);
  } catch (e) {
    // l'erreur est gérée par le store via summary.error
  } finally {
    cancellingMissionId.value = null;
  }
}

async function onHire() {
  hiring.value = true;
  try {
    await store.hireAstronaut();
    await gameStore.fetchGameState();
    const prev = await store.getHirePreview();
    hireCost.value = prev.cost ?? 10000;
  } catch (e) {
    // handled by store
  } finally {
    hiring.value = false;
  }
}

async function onLaunch() {
  const r = launchForm.value.rocketId;
  const z = launchForm.value.zoneId;
  const d = Math.max(1, Math.min(store.maxDurationHours, launchForm.value.durationHours || 1));
  const ids = (launchForm.value.astronautIds ?? []).map(Number).filter(Boolean);
  if (!z || !r || ids.length === 0) return;

  launching.value = true;
  try {
    await store.launchMission(Number(r), d, ids, z);
    await gameStore.fetchGameState();
    const zones = store.zones ?? [];
    const rockets = store.availableRockets ?? [];
    launchForm.value.zoneId = zones.length > 0 ? zones[0].id : '';
    launchForm.value.rocketId = rockets.length > 0 ? rockets[0].id : '';
    launchForm.value.astronautIds = [];
  } catch (e) {
    // handled by store
  } finally {
    launching.value = false;
  }
}

async function onBuyOffer(idx) {
  buyingIndex.value = idx;
  store.error = '';
  try {
    await store.buyShopOffer(idx);
    await gameStore.fetchGameState();
  } catch (e) {
    const status = e.response?.status;
    const err = e.response?.data?.error;
    if (status === 402 && err === 'insufficient_skill') {
      const cost = e.response?.data?.cost ?? 0;
      store.error = cost ? `Pas assez de compétences pour cette offre (il en faut ${Number(cost).toLocaleString('fr-FR')}).` : 'Pas assez de compétences pour cette offre.';
    } else {
      store.error = e.response?.data?.error ?? 'Erreur lors de l\'achat.';
    }
  } finally {
    buyingIndex.value = null;
  }
}

function loadHistory() {
  store.fetchMissionHistory().then(() => tryShowNextPopup()).catch(() => {});
}

watch(
  () => store.astronauts,
  (astronauts) => {
    const list = astronauts ?? [];
    if (list.length > 0 && (selectedAstronautId.value == null || !list.some((a) => a.id === selectedAstronautId.value))) {
      selectedAstronautId.value = list[0].id;
    }
  },
  { immediate: true }
);

watch(
  () => store.zones,
  (zones) => {
    const list = zones ?? [];
    if (list.length > 0 && !launchForm.value.zoneId) {
      launchForm.value.zoneId = list[0].id;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => store.availableRockets,
  (rockets) => {
    const list = rockets ?? [];
    if (list.length > 0 && !launchForm.value.rocketId) {
      launchForm.value.rocketId = list[0].id;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => [
    launchForm.value.durationHours,
    launchForm.value.rocketId,
    launchForm.value.zoneId,
    // Réactivité sur le contenu du tableau (sélection astronautes) pour que les gains estimés incluent les bonus
    launchForm.value.astronautIds?.length ?? 0,
    launchForm.value.astronautIds?.slice().sort((x, y) => Number(x) - Number(y)).join(',') ?? '',
  ],
  () => {
    const d = Math.max(1, Math.min(store.maxDurationHours, launchForm.value.durationHours || 1));
    const r = launchForm.value.rocketId || null;
    const z = launchForm.value.zoneId || null;
    const ids = launchForm.value.astronautIds ?? [];
    const a = ids.length || 1;
    store.getLaunchPreview(d, a, r, z, ids.length ? ids : null).then((p) => { launchPreview.value = p; }).catch(() => {});
  },
  { immediate: true }
);

onMounted(async () => {
  await store.fetchSummary();
  if (store.unlocked) {
    loadHistory();
    const hp = await store.getHirePreview().catch(() => ({}));
    hireCost.value = hp.cost ?? 10000;
    const up = await store.getUpgradePreview().catch(() => ({}));
    upgradeCostEur.value = (up.costCents ?? 0) / 100;
  }
});
</script>

<style scoped>
.space-conquest .card {
  margin-bottom: 1rem;
  padding: 1rem;
}
.space-conquest {
  max-width: 100%;
  width: 100%;
}
.two-columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
  width: 100%;
  margin-bottom: 1rem;
}
.col-left,
.col-right {
  min-width: 0;
}
.locked-card {
  text-align: center;
  padding: 2rem;
}
.locked-card p {
  margin-bottom: 0.75rem;
}
.locked-card .btn-primary,
.locked-card .btn-secondary {
  margin: 0.25rem;
}
.summary-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
}
.rockets-count {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.rockets-count .btn-build-rocket {
  margin-left: 0.25rem;
}
.rockets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 1rem;
}
.rocket-card {
  padding: 0.75rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.5);
  display: flex;
  flex-direction: column;
  align-items: center;
}
.rocket-card-img {
  width: 100%;
  max-width: 140px;
  height: auto;
  object-fit: contain;
  margin-bottom: 0.5rem;
}
.rocket-card.in-mission {
  border-color: var(--accent);
}
.rocket-name {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}
.btn-rename {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 0.9rem;
  padding: 0;
}
.btn-rename:hover {
  color: var(--accent-hover);
}
.rename-inline {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-wrap: wrap;
}
.rename-input {
  width: 120px;
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text);
}
.btn-sm {
  padding: 0.15rem 0.4rem;
  font-size: 0.8rem;
}
.rocket-meta,
.rocket-status {
  margin: 0.35rem 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.status-ok { color: var(--success, #4ade80); }
.status-busy { color: var(--accent-hover); }
.btn-upgrade {
  margin-top: 0.5rem;
  padding: 0.35rem 0.6rem;
  font-size: 0.85rem;
  border-radius: 6px;
  border: 1px solid var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  min-width: 8.5rem;
  min-height: 2.75rem;
  box-sizing: border-box;
}
.btn-upgrade .btn-upgrade-label { line-height: 1.2; }
.btn-upgrade .btn-upgrade-cost { font-size: 0.8em; opacity: 0.95; }
.btn-upgrade:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.rocket-niveau-zero {
  margin: 0.35rem 0 0 0;
  font-size: 0.8rem;
  color: var(--text-muted);
  font-style: italic;
}
.rocket-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
.rocket-actions .btn-upgrade { margin-top: 0; }
.btn-danger, .btn-delete-rocket {
  padding: 0.35rem 0.6rem;
  font-size: 0.85rem;
  border-radius: 6px;
  border: 1px solid #dc2626;
  background: rgba(220, 38, 38, 0.15);
  color: #f87171;
  cursor: pointer;
}
.btn-danger:disabled, .btn-delete-rocket:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.launch-form .form-row {
  margin-bottom: 0.75rem;
}
.form-row label {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.9rem;
}
/* Fond vraiment transparent pour que l’image soit visible (override .card global) */
.space-conquest .launch-card.card {
  background: transparent !important;
}
.launch-card {
  position: relative;
  overflow: hidden;
  background: transparent;
  border-color: rgba(148, 163, 184, 0.25);
}
.launch-card-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: url("/images/Lancer une mission.png") center / contain no-repeat;
  opacity: 0.7;
  pointer-events: none;
  border-radius: inherit;
}
.launch-card-content {
  position: relative;
  z-index: 1;
  background: transparent;
}
.launch-card-content h2,
.launch-card-content label,
.launch-card-content .preview-title,
.launch-card-content .preview-probs,
.launch-card-content .preview-max-gain,
.launch-card-content .no-slots {
  text-shadow: 0 0 8px rgba(15, 23, 42, 0.9), 0 1px 3px rgba(0, 0, 0, 0.8);
}
.form-select {
  padding: 0.35rem 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text);
  min-width: 180px;
  width: 100%;
  max-width: 280px;
}
.launch-preview {
  margin: 0.75rem 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}
.launch-preview .preview-title {
  font-weight: 600;
  color: var(--text);
  margin-bottom: 0.25rem;
}
.launch-preview .preview-probs {
  margin-bottom: 0.35rem;
}
.launch-preview .preview-bonus,
.launch-preview .preview-max-gain {
  font-size: 0.85rem;
  color: var(--accent-hover);
}
.btn-launch {
  margin-top: 0.5rem;
}
.graveyard-card {
  margin-top: 1rem;
  background: rgba(15, 23, 42, 0.4);
  border-color: rgba(148, 163, 184, 0.15);
}
.graveyard-card.collapsible-card {
  overflow: hidden;
}
.graveyard-card .collapsible-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.25rem 0;
  margin: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  list-style: none;
}
.graveyard-card .collapsible-icon {
  flex-shrink: 0;
  font-size: 0.75rem;
  opacity: 0.8;
}
.graveyard-card .collapsible-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text-muted);
}
.graveyard-card .collapsible-body {
  padding-top: 0.25rem;
  margin-top: 0;
}
.graveyard-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text-muted);
  margin: 0 0 0.5rem 0;
}
.graveyard-list {
  list-style: none;
  padding: 0;
  margin: 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.graveyard-item {
  padding: 0.2rem 0;
  border-bottom: 1px solid rgba(148, 163, 184, 0.1);
}
.graveyard-item:last-child {
  border-bottom: none;
}

.no-slots,
.no-history {
  color: var(--text-muted);
  font-style: italic;
}
.mission-row {
  display: flex;
  justify-content: space-between;
  padding: 0.35rem 0;
  border-bottom: 1px solid var(--border);
}
.countdown {
  font-variant-numeric: tabular-nums;
  color: var(--accent-hover);
}
.history-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 0.5rem;
  font-size: 0.85rem;
}
.history-table th,
.history-table td {
  padding: 0.4rem 0.5rem;
  text-align: left;
  border-bottom: 1px solid var(--border);
}
.history-table th {
  color: var(--text-muted);
  font-weight: 500;
}
.outcome-intact { color: var(--success); }
.outcome-damaged { color: #f59e0b; }
.outcome-catastrophe, .outcome-lost { color: var(--danger); }

.popup-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  padding: 1rem;
}
.popup-modal {
  max-width: 420px;
  width: 100%;
  padding: 1.25rem;
}
.popup-icon {
  font-size: 2rem;
  margin: 0 0 0.75rem 0;
  text-align: center;
}
.popup-text {
  margin: 0 0 1rem 0;
  font-size: 0.95rem;
  line-height: 1.45;
  color: var(--text);
}
.popup-close {
  width: 100%;
}

.zones-card { margin-bottom: 1rem; }
.zones-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;
}
.zone-card {
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
  background: rgba(15, 23, 42, 0.5);
}
.zone-card.easy { border-color: #4ade80; }
.zone-card.medium { border-color: #fbbf24; }
.zone-card.hard { border-color: #f97316; }
.zone-card.impossible { border-color: #ef4444; }
.zone-img { width: 100%; height: 80px; object-fit: cover; }
.zone-info { padding: 0.5rem; font-size: 0.85rem; }
.zone-diff { display: block; margin-top: 0.25rem; color: var(--text-muted); }
.zone-probas, .zone-gain, .zone-mod { margin: 0.25rem 0; font-size: 0.8rem; color: var(--text-muted); }

.astronaut-list-section { margin-top: 0; }
.astronaut-owned-narrow {
  max-width: 340px;
}
.astronaut-list-subtitle {
  margin: 0 0 0.5rem 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.astronaut-select-row {
  margin-bottom: 0.75rem;
}
.astronaut-select-label {
  display: block;
  font-size: 0.85rem;
  margin-bottom: 0.25rem;
  color: var(--text-muted);
}
.astronaut-select {
  width: 100%;
  max-width: 100%;
}
.astronaut-block {
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
}
.astronaut-block-single {
  padding: 0.5rem 0.75rem;
}
.astronaut-block-content {
  min-width: 0;
}
.astronaut-line {
  margin: 0.2rem 0;
  font-size: 0.85rem;
  line-height: 1.35;
}
.astronaut-line strong { margin-right: 0.25rem; font-size: 0.8rem; }
.astronaut-empty { font-size: 0.9rem; color: var(--text-muted); font-style: italic; margin-top: 0.5rem; }

.astronaut-and-shop-columns {
  display: flex;
  gap: 1.5rem;
  align-items: flex-start;
  flex-wrap: wrap;
  margin-top: 0.5rem;
}
.astronaut-owned-col {
  flex: 0 0 auto;
  max-width: 340px;
}
.shop-section {
  flex: 1 1 280px;
  min-width: 0;
  padding-top: 0;
  border-top: none;
  border-left: 1px solid var(--border);
  padding-left: 1.25rem;
}
@media (max-width: 768px) {
  .astronaut-and-shop-columns { flex-direction: column; }
  .astronaut-owned-col { max-width: 100%; }
  .shop-section { border-left: none; padding-left: 0; border-top: 1px solid var(--border); padding-top: 1rem; margin-top: 1rem; }
}
.shop-section-title { margin: 0 0 0.5rem 0; font-size: 1rem; font-weight: 600; }
.shop-refresh { font-size: 0.9rem; color: var(--text-muted); margin-bottom: 0.75rem; }
.shop-offers { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0.75rem; }
.shop-offers-large { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
.offer-card { padding: 0.5rem; border: 1px solid var(--border); border-radius: 8px; font-size: 0.85rem; }
.offer-card.common { border-color: #94a3b8; }
.offer-card.rare { border-color: #38bdf8; }
.offer-card.epic { border-color: #a78bfa; }
.offer-card.legendary { border-color: #fbbf24; }
.offer-card-large {
  position: relative;
  padding: 1rem;
  font-size: 0.95rem;
  overflow: hidden;
}
.offer-card-bg {
  position: absolute;
  inset: 0;
  background: url('/images/astronaute.png') center / cover no-repeat;
  opacity: 0.18;
  pointer-events: none;
  border-radius: inherit;
}
.offer-card-large .offer-rarity,
.offer-card-large .offer-content {
  position: relative;
  z-index: 1;
}
.offer-card-large .offer-content { display: flex; flex-direction: column; gap: 0.75rem; }
.offer-card-large .offer-perk-block,
.offer-card-large .offer-flaw-block { padding: 0.5rem 0; border-top: 1px solid rgba(148, 163, 184, 0.2); }
.offer-card-large .offer-perk-block { border-top: none; padding-top: 0; }
.offer-card-large .offer-block-label { display: block; font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 0.25rem; }
.offer-card-large .offer-effect { margin: 0.35rem 0 0 0; line-height: 1.35; }
.offer-rarity { display: block; font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.25rem; }
.offer-card .btn-sm { margin-top: 0.35rem; width: 100%; }
.offer-card-large .offer-buy-btn { margin-top: 0.5rem; width: 100%; }
.offer-name { margin: 0.2rem 0; font-weight: 600; }
.offer-effect { margin: 0.25rem 0; font-size: 0.75rem; color: var(--text-muted); line-height: 1.25; }
.offer-perk { color: var(--success, #4ade80); }
.offer-flaw { color: #f59e0b; }

.astronaut-checkboxes { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; }
.checkbox-label { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.9rem; cursor: pointer; }

@media (max-width: 768px) {
  .two-columns {
    grid-template-columns: 1fr;
  }
  .shop-offers-large {
    grid-template-columns: 1fr;
  }
  /* Réordonnancement mobile : Missions en cours puis Lancer une mission en premier, reste inchangé */
  .space-conquest-inner {
    display: flex;
    flex-direction: column;
  }
  .two-columns {
    display: contents;
  }
  .col-right {
    order: 1;
    display: flex;
    flex-direction: column;
  }
  .col-right .active-missions-card {
    order: 1;
  }
  .col-right .launch-card {
    order: 2;
  }
  .zones-card {
    order: 2;
  }
  .col-left {
    order: 3;
  }
  .astronauts-and-shop-card {
    order: 4;
  }
  .summary-card {
    order: 5;
  }
  .history-card {
    order: 6;
  }
}
</style>
