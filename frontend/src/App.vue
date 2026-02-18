<template>
  <div class="app">
    <canvas ref="heroParticlesCanvas" class="hero-particles"></canvas>
    <!-- Bandeau banni : plein écran, masque tout -->
    <div v-if="authStore.userBanned" class="banned-banner">
      <div class="banned-content">
        <h1>⚠️ Vous avez été banni</h1>
        <p>Votre compte a été suspendu. Contactez l'administration pour plus d'informations.</p>
        <button type="button" class="btn-primary" @click="clearBannedAndLogout">
          Retour à l'accueil
        </button>
      </div>
    </div>
    <!-- Barre employés / ressources / production (masquée sur login/register et si banni) -->
    <div v-if="authStore.isAuthenticated && !isAuthPage && !authStore.userBanned" class="top-bar-mobile">
      <span class="top-bar-employee-cap">
        {{ gameStore.employeeCount ?? 0 }}/{{ gameStore.employeeCap ?? 0 }}
      </span>
      <span class="top-bar-res">
        <span>€ {{ formatNumber(gameStore.euros) }}</span>
        <span class="top-bar-prod">{{ formatProduction(gameStore.production?.eurosPerHour) }}/h</span>
      </span>
      <span class="top-bar-res">
        <span>🧠 {{ formatNumber(gameStore.skill) }}</span>
        <span class="top-bar-prod">{{ formatProduction(gameStore.production?.skillPerHour) }}/h</span>
      </span>
      <span class="top-bar-res">
        <span>⭐ {{ formatNumber(gameStore.reputation) }}</span>
        <span class="top-bar-prod">{{ formatProduction(gameStore.production?.reputationPerHour) }}/h</span>
      </span>
    </div>
    <!-- Sidebar/navigation principale -->
    <nav
      v-if="!isAuthPage && !authStore.userBanned"
      :class="{ 'nav-mobile-collapsed': !isNavExpandedMobile }"
    >
      <button
        type="button"
        class="nav-toggle-mobile"
        @click="isNavExpandedMobile = !isNavExpandedMobile"
      >
        ☰ Menu
      </button>
      <div class="nav-row nav-row-1">
        <template v-if="authStore.isAuthenticated">
          <button type="button" class="btn-pseudo" @click="openPseudoModal">
            {{ authStore.userPseudo || authStore.userEmail }}
          </button>
        </template>
        <div class="nav-row-1-center">
          <template v-if="authStore.isAuthenticated">
          <router-link to="/" title="Accueil">🏠</router-link>
          <router-link to="/tuto">Tuto</router-link>
          <router-link to="/employees">Employés</router-link>
          <router-link to="/projects">
            Projets
            <span v-if="authStore.isAuthenticated && projectsStore.projectsInProgressCount > 0" class="nav-badge">
              ({{ projectsStore.projectsInProgressCount }})
            </span>
          </router-link>
          <router-link to="/specializations">
            Spécialisations
            <span v-if="authStore.isAuthenticated" class="nav-badge">({{ gameStore.talentPoints ?? 0 }})</span>
          </router-link>
          <router-link to="/holding">Holding</router-link>
          <router-link
            v-if="authStore.isAuthenticated && gameStore.holding && eventTabVisible"
            to="/holding-event"
            class="nav-link-event"
          >
            Évènement
          </router-link>
          <router-link to="/market">Marché<span v-if="marketStore.offers.length > 0" class="nav-badge">({{ marketStore.offers.length }})</span></router-link>
          <router-link to="/donations">Dons</router-link>
          <router-link to="/bureau">Bureau</router-link>
          <router-link to="/wheel">
            Roue
            <span v-if="authStore.isAuthenticated" class="nav-badge">({{ gameStore.tickets ?? 0 }})</span>
          </router-link>
          <router-link v-if="authStore.isAuthenticated && pvpStore.unlocked" to="/operations">Opérations</router-link>
          <router-link v-if="authStore.isAuthenticated && worldContractStore.unlocked" to="/world-contract">Contrats</router-link>
          <router-link v-if="authStore.isAuthenticated && spaceConquestStore.unlocked" to="/space-conquest">Conquête Spatiale<span class="nav-badge">({{ spaceConquestStore.rocketsAtDockCount }})</span></router-link>
          <router-link to="/achievements">Objectifs<span v-if="authStore.isAuthenticated && achievementsStore.claimableCount > 0" class="nav-badge">({{ achievementsStore.claimableCount }})</span></router-link>
          <router-link to="/ranking">Classement<span v-if="authStore.isAuthenticated && myRank != null" class="nav-badge">({{ myRank }})</span></router-link>
          <router-link to="/chat">Chat</router-link>
          <router-link v-if="authStore.isAuthenticated && gameStore.holding" to="/chat-holding">Chat Holding</router-link>
          <router-link to="/news">
            News<span v-if="newsUnreadCount > 0" class="nav-badge">({{ newsUnreadCount }})</span>
          </router-link>
          </template>
          <template v-if="!authStore.isAuthenticated">
            <router-link to="/login">Connexion</router-link>
            <router-link to="/register">Inscription</router-link>
          </template>
        </div>
        <template v-if="authStore.isAuthenticated">
          <button type="button" class="btn-logout" @click="logout">Déconnexion</button>
        </template>
      </div>
      <div v-if="authStore.isAuthenticated" class="nav-row nav-row-2">
        <span class="nav-employee-cap">
          Employés : {{ gameStore.employeeCount ?? 0 }} / {{ gameStore.employeeCap ?? 0 }}
        </span>
        <span class="nav-resources">
          <span class="nav-resources-label">€</span>
          <span class="nav-resource">{{ formatNumber(gameStore.euros) }}</span>
          <span class="nav-production">{{ formatProduction(gameStore.production?.eurosPerHour) }} €/h</span>
          <span class="nav-resources-sep">|</span>
          <span class="nav-resources-label">🧠</span>
          <span class="nav-resource">{{ formatNumber(gameStore.skill) }}</span>
          <span class="nav-production">{{ formatProduction(gameStore.production?.skillPerHour) }} comp./h</span>
          <span class="nav-resources-sep">|</span>
          <span class="nav-resources-label">⭐</span>
          <span class="nav-resource">{{ formatNumber(gameStore.reputation) }}</span>
          <span class="nav-production">{{ formatProduction(gameStore.production?.reputationPerHour) }} rép./h</span>
        </span>
      </div>
    </nav>
    <button
      v-if="authStore.isAuthenticated && !isAuthPage && !authStore.userBanned"
      type="button"
      class="sidebar-toggle-mobile"
      @click="isSidebarHiddenMobile = !isSidebarHiddenMobile"
    >
      🏢
      <span class="sidebar-toggle-label">
        {{ isSidebarHiddenMobile ? 'Afficher les entreprises' : 'Masquer les entreprises' }}
      </span>
    </button>
    <div
      v-if="authStore.isAuthenticated && !isAuthPage && !authStore.userBanned"
      class="main-with-sidebar"
      :class="{ 'sidebar-hidden-mobile': isSidebarHiddenMobile }"
    >
      <CompanySidebar @close="isSidebarHiddenMobile = true" />
      <main class="main-content">
        <div
          v-if="newsUnreadCount > 0 && !newsBannerDismissed"
          class="news-notif-banner"
        >
          <span class="news-notif-text">
            📰 Vous avez {{ newsUnreadCount }} nouvelle(s) actualité(s).
          </span>
          <router-link to="/news" class="news-notif-link">Voir les news</router-link>
          <button type="button" class="news-notif-dismiss" aria-label="Fermer" @click="newsStore.dismissBanner()">
            ×
          </button>
        </div>
        <Transition name="fade" mode="out-in">
          <router-view />
        </Transition>
      </main>
    </div>
    <main v-else-if="!isAuthPage && !authStore.userBanned" class="main-content main-content-guest">
      <div
        v-if="newsUnreadCount > 0 && !newsBannerDismissed"
        class="news-notif-banner"
      >
        <span class="news-notif-text">
          📰 Vous avez {{ newsUnreadCount }} nouvelle(s) actualité(s).
        </span>
        <router-link to="/news" class="news-notif-link">Voir les news</router-link>
        <button type="button" class="news-notif-dismiss" aria-label="Fermer" @click="newsStore.dismissBanner()">
          ×
        </button>
      </div>
      <Transition name="fade" mode="out-in">
        <router-view />
      </Transition>
    </main>
    <div v-else-if="!authStore.userBanned" class="app-auth-view">
      <Transition name="fade" mode="out-in">
        <router-view />
      </Transition>
    </div>

    <div v-if="showPseudoModal" class="modal-backdrop" @click.self="closePseudoModal">
      <div class="modal">
        <h2>Changer de pseudo</h2>
        <div class="modal-body">
          <input
            v-model="newPseudo"
            type="text"
            class="modal-input"
            placeholder="Nouveau pseudo"
          />
          <p v-if="pseudoError" class="modal-error">{{ pseudoError }}</p>
        </div>
        <div class="modal-actions">
          <button
            type="button"
            class="btn-secondary"
            :disabled="savingPseudo"
            @click="closePseudoModal"
          >
            Annuler
          </button>
          <button
            type="button"
            class="btn-primary"
            :disabled="savingPseudo"
            @click="savePseudo"
          >
            {{ savingPseudo ? '...' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from './stores/authStore.js';
import { useGameStore } from './stores/gameStore.js';
import { useProjectsStore } from './stores/projectsStore.js';
import { useMarketStore } from './stores/marketStore.js';
import { useAchievementsStore } from './stores/achievementsStore.js';
import { useRankingStore } from './stores/rankingStore.js';
import { useCompanyStore } from './stores/companyStore.js';
import { useHoldingStore } from './stores/holdingStore.js';
import { storeToRefs } from 'pinia';
import { useNewsStore } from './stores/newsStore.js';
import { usePvpStore } from './stores/pvpStore.js';
import { useSpaceConquestStore } from './stores/spaceConquestStore.js';
import { useWorldContractStore } from './stores/worldContractStore.js';
import CompanySidebar from './components/CompanySidebar.vue';
import api from './services/api.js';
import { initHeroParticles } from './js/heroParticles.js';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const gameStore = useGameStore();
const projectsStore = useProjectsStore();
const marketStore = useMarketStore();
const achievementsStore = useAchievementsStore();
const rankingStore = useRankingStore();
const companyStore = useCompanyStore();
const holdingStore = useHoldingStore();
const newsStore = useNewsStore();
const pvpStore = usePvpStore();
  const spaceConquestStore = useSpaceConquestStore();
  const worldContractStore = useWorldContractStore();
const { unreadCount: newsUnreadCount, bannerDismissed: newsBannerDismissed } = storeToRefs(newsStore);

const heroParticlesCanvas = ref(null);
let disposeHeroParticles = null;

const isAuthPage = computed(() => route.path === '/login' || route.path === '/register');

const isNavExpandedMobile = ref(false);
const isSidebarHiddenMobile = ref(false);

watch(() => route.path, () => {
  isNavExpandedMobile.value = false;
});

const HOLDING_PAGES_BG_CLASS = 'holding-pages-bg';
watch(
  () => route.name,
  (name) => {
    const useHoldingBg = name === 'Holding' || name === 'HoldingCompany';
    document.body.classList.toggle(HOLDING_PAGES_BG_CLASS, useHoldingBg);
  },
  { immediate: true }
);

const myRank = computed(() => {
  if (!authStore.userId) return null;
  const list = rankingStore.ranking ?? [];
  const entry = list.find((e) => String(e.user_id) === String(authStore.userId));
  return entry?.rank ?? null;
});

/** Onglet Évènement visible seulement pendant l'évènement et jusqu'à 1h après la fin. */
const eventTabVisible = computed(() => {
  const e = holdingStore.event;
  if (!e) return false;
  if (e.active) return true;
  const until = e.visibleUntilMs ?? e.visible_until_ms;
  return until != null && Date.now() <= until;
});

const showPseudoModal = ref(false);
const newPseudo = ref('');
const savingPseudo = ref(false);
const pseudoError = ref('');

onMounted(() => {
  if (typeof window !== 'undefined' && window.innerWidth <= 768) {
    isSidebarHiddenMobile.value = true;
  }
  authStore.initFromStorage();
  newsStore.initFromStorage();
  if (authStore.isAuthenticated) {
    gameStore.fetchGameState().catch(() => {});
    companyStore.fetchCompanies().catch(() => {});
    gameStore.startAutoRefresh();
    projectsStore.fetchProjects().catch(() => {});
    marketStore.fetchOffers().catch(() => {});
    achievementsStore.fetchAchievements().catch(() => {});
    rankingStore.fetchRanking().catch(() => {});
    holdingStore.fetchMyHolding().catch(() => {});
    pvpStore.fetchStatus().catch(() => {});
    spaceConquestStore.fetchSummary().catch(() => {});
    worldContractStore.fetchCurrent().catch(() => {});
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  window.addEventListener('auth:logout', onAuthLogout);
  window.addEventListener('auth:banned', onAuthBanned);

  if (heroParticlesCanvas.value) {
    disposeHeroParticles = initHeroParticles(heroParticlesCanvas.value);
  }
});

watch(
  () => authStore.isAuthenticated,
  (isAuth) => {
    if (isAuth) {
      gameStore.fetchGameState().catch(() => {});
      companyStore.fetchCompanies().catch(() => {});
      gameStore.startAutoRefresh();
      projectsStore.fetchProjects().catch(() => {});
      marketStore.fetchOffers().catch(() => {});
      achievementsStore.fetchAchievements().catch(() => {});
      rankingStore.fetchRanking().catch(() => {});
      pvpStore.fetchStatus().catch(() => {});
      spaceConquestStore.fetchSummary().catch(() => {});
      worldContractStore.fetchCurrent().catch(() => {});
      document.addEventListener('visibilitychange', onVisibilityChange);
    } else {
      gameStore.stopAutoRefresh();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  }
);

function onAuthLogout() {
  authStore.logout();
  gameStore.stopAutoRefresh();
  router.push('/login');
}

function onAuthBanned() {
  authStore.handleBanned();
  gameStore.stopAutoRefresh();
}

function clearBannedAndLogout() {
  authStore.clearBanned();
  authStore.logout();
  router.push('/login');
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible' && authStore.isAuthenticated) {
    gameStore.fetchGameState().catch(() => {});
  }
}

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('auth:logout', onAuthLogout);
  window.removeEventListener('auth:banned', onAuthBanned);
  if (disposeHeroParticles) {
    disposeHeroParticles();
  }
});

function formatNumber(num) {
  return Number(num ?? 0).toLocaleString('fr-FR');
}

function formatProduction(value) {
  const n = Number(value ?? 0);
  if (n === 0) return '0';
  if (n >= 1000) return n.toLocaleString('fr-FR', { maximumFractionDigits: 0 });
  if (n >= 1) return n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  return n.toFixed(2);
}

function openPseudoModal() {
  pseudoError.value = '';
  newPseudo.value = authStore.userPseudo || authStore.userEmail || '';
  showPseudoModal.value = true;
}

function closePseudoModal() {
  if (savingPseudo.value) return;
  showPseudoModal.value = false;
}

async function savePseudo() {
  pseudoError.value = '';
  const value = newPseudo.value ? String(newPseudo.value).trim() : '';
  if (!value) {
    pseudoError.value = 'Le pseudo est obligatoire.';
    return;
  }
  savingPseudo.value = true;
  try {
    const { data } = await api.post('/auth/me/pseudo', { pseudo: value });
    authStore.setPseudo(data.pseudo);
    showPseudoModal.value = false;
  } catch (err) {
    const msg = err.response?.data?.error ?? 'Erreur';
    const map = {
      'pseudo required': 'Le pseudo est obligatoire.',
      'pseudo already taken': 'Ce pseudo est déjà utilisé.',
    };
    pseudoError.value = map[msg] || msg;
  } finally {
    savingPseudo.value = false;
  }
}

function logout() {
  authStore.logout();
  gameStore.stopAutoRefresh();
  router.push('/login');
}
</script>

<style scoped>
.banned-banner {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: rgba(15, 23, 42, 0.98);
  display: flex;
  align-items: center;
  justify-content: center;
}
.banned-banner .banned-content {
  text-align: center;
  padding: 2rem;
  max-width: 400px;
}
.banned-banner h1 {
  color: var(--danger);
  margin-bottom: 1rem;
  font-size: 1.5rem;
}
.banned-banner p {
  color: var(--text-muted);
  margin-bottom: 1.5rem;
}
.banned-banner .btn-primary {
  padding: 0.75rem 1.5rem;
  border-radius: 8px;
  border: none;
  background: var(--accent);
  color: #fff;
  cursor: pointer;
  font-size: 1rem;
}
.banned-banner .btn-primary:hover {
  background: var(--accent-hover);
}

nav .nav-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.nav-row-1 {
  width: 100%;
}

.nav-row-2 {
  width: 100%;
  justify-content: center;
}

.nav-row-2 .nav-resources {
  margin-right: 0;
}

.nav-row-1 .btn-pseudo {
  flex-shrink: 0;
}

.nav-row-1-center {
  flex: 1;
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  min-width: 0;
}

/* Une seule ligne sur écran d'ordi : taille et marges réduites */
@media (min-width: 992px) {
  .nav-row-1-center {
    flex-wrap: nowrap;
    gap: 0.2rem;
  }
  .nav-row-1-center a {
    font-size: 0.78rem;
    padding: 0.2rem 0.35rem;
    white-space: nowrap;
  }
  .nav-row-1 .btn-pseudo,
  .nav-row-1 .btn-logout {
    padding: 0.2rem 0.4rem;
    font-size: 0.75rem;
  }
  nav .nav-row {
    gap: 0.2rem;
  }
}

.nav-row-1 .btn-logout {
  flex-shrink: 0;
  margin-left: auto;
  margin-right: 0.4rem; /* évite de coller / chevaucher la barre de défilement */
}

.nav-row-2 .nav-employee-cap {
  margin-right: 0.35rem;
  padding: 0.1rem 0.35rem;
  background: rgba(30, 41, 59, 0.5);
  border-radius: 6px;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.nav-row-2 .nav-resources {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.4rem;
  background: rgba(30, 41, 59, 0.5);
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
}
.nav-resources-label {
  color: var(--text-muted);
  font-size: 0.9rem;
}
.nav-resource {
  color: var(--text);
  font-weight: 600;
  font-size: 0.9rem;
}
.nav-production {
  color: var(--text-muted);
  font-size: 0.8rem;
  margin-left: 0.2rem;
}
.nav-resources-sep {
  color: var(--border);
  font-size: 0.8rem;
  margin: 0 0.15rem;
}

.btn-pseudo,
.btn-logout {
  padding: 0.25rem 0.5rem;
  font-size: 0.8rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(30, 41, 59, 0.8);
  color: var(--text);
  cursor: pointer;
}

.btn-pseudo {
  margin-right: 0.15rem;
}

.btn-pseudo:hover,
.btn-logout:hover {
  background: rgba(51, 65, 85, 0.9);
}

.nav-badge {
  color: var(--accent-hover);
  font-weight: 600;
  font-size: 0.75rem;
  margin-left: 0.05rem;
}

@media (min-width: 992px) {
  .nav-row-1-center .nav-badge {
    font-size: 0.7rem;
  }
}

.nav-link-event {
  color: var(--danger, #f87171) !important;
  font-weight: 600;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}

.modal {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 1rem 1.25rem;
  max-width: 360px;
  width: 100%;
  box-shadow: 0 20px 45px rgba(0, 0, 0, 0.6);
  border: 1px solid var(--border);
}

.modal h2 {
  margin: 0 0 0.75rem 0;
  font-size: 1rem;
}

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.modal-input {
  width: 100%;
  padding: 0.4rem 0.6rem;
  border-radius: 6px;
  border: 2px solid var(--border);
  background: rgba(15, 23, 42, 0.9);
  color: var(--text);
}

.modal-error {
  color: var(--danger);
  font-size: 0.8rem;
}

.modal-actions {
  margin-top: 0.75rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.btn-secondary,
.btn-primary {
  padding: 0.35rem 0.7rem;
  font-size: 0.85rem;
  border-radius: 6px;
  cursor: pointer;
  border: 1px solid transparent;
}

.btn-secondary {
  background: transparent;
  border-color: var(--border);
  color: var(--text-muted);
}

.btn-primary {
  background: var(--accent-bg);
  border-color: var(--accent);
  color: var(--accent-hover);
}

.btn-primary:disabled,
.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-with-sidebar {
  flex: 1;
  display: flex;
  min-width: 0;
}

.news-notif-banner {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.5rem 0.75rem;
  margin-bottom: 0.5rem;
  background: var(--accent-bg, rgba(99, 102, 241, 0.15));
  border: 1px solid var(--accent, #6366f1);
  border-radius: 8px;
  font-size: 0.9rem;
}

.news-notif-text {
  color: var(--text, #e2e8f0);
}

.news-notif-link {
  color: var(--accent-hover, #818cf8);
  font-weight: 600;
  text-decoration: underline;
}

.news-notif-link:hover {
  color: var(--accent, #6366f1);
}

.news-notif-dismiss {
  margin-left: auto;
  padding: 0.2rem 0.5rem;
  font-size: 1.25rem;
  line-height: 1;
  background: transparent;
  border: none;
  color: var(--text-muted, #94a3b8);
  cursor: pointer;
  border-radius: 4px;
}

.news-notif-dismiss:hover {
  color: var(--text, #e2e8f0);
  background: rgba(255, 255, 255, 0.08);
}

.main-content {
  flex: 1;
  min-width: 0;
  padding: 0.25rem 0.5rem 1rem;
}

.main-content-guest {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.app-auth-view {
  flex: 1;
  min-height: 100vh;
  width: 100%;
  min-width: 0;
}
</style>
