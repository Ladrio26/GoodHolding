<template>
  <div class="auth-page">
    <div class="auth-bg-wrap auth-bg-zoom">
      <img
        ref="bgImageRef"
        src="/Principale.png"
        alt=""
        class="auth-bg-image"
        :style="bgImageStyle"
        aria-hidden="true"
      />
    </div>
    <canvas ref="particlesCanvas" id="particles-canvas" class="auth-particles" aria-hidden="true" />
    <div class="auth-overlay" />
    <button
      v-if="hasAmbientSound"
      type="button"
      class="auth-mute-btn"
      :aria-label="muted ? 'Activer le son' : 'Couper le son'"
      @click="toggleMute"
    >
      {{ muted ? '🔇' : '🔊' }}
    </button>
    <div class="auth-wrapper">
      <div ref="authLeftRef" class="auth-left">
        <h1 class="hero-title">Construis ton Empire.</h1>
        <p class="hero-subtitle">Recrute. Investis. Domine le marché.</p>
        <button type="button" class="cta-button" @click="router.push('/register')">
          Commencer l'aventure
        </button>
      </div>
      <div ref="authCardRef" class="auth-card">
        <h2 class="auth-card-title">Connexion</h2>
        <form @submit.prevent="submit">
          <select v-model="serverId" required class="auth-select">
            <option value="">Choisir un serveur</option>
            <option
              v-for="s in servers"
              :key="s.id"
              :value="s.id"
              :disabled="s.status === 'offline' || s.status === 'maintenance'"
            >
              {{ s.name }} {{ s.status === 'maintenance' ? '(maintenance)' : s.status === 'online' ? '🟢' : '🔴' }}
            </option>
          </select>
          <input
            id="pseudo"
            v-model="pseudo"
            type="text"
            required
            placeholder="Pseudo"
            autocomplete="username"
          />
          <input
            id="password"
            v-model="password"
            type="password"
            required
            placeholder="Mot de passe"
            autocomplete="current-password"
          />
          <p v-if="error" class="auth-error">{{ error }}</p>
          <button type="submit" :disabled="loading">
            {{ loading ? 'Connexion…' : 'Connexion' }}
          </button>
        </form>
        <p class="auth-footer">
          Pas de compte ? <router-link to="/register">S'inscrire</router-link>
        </p>
      </div>
    </div>

    <Teleport to="body">
      <div
        id="cinematic-transition"
        class="cinematic-transition"
        :class="{ active: cinematicActive }"
      >
        <canvas ref="cinematicParticlesRef" class="cinematic-particles" aria-hidden="true" />
        <div class="cinematic-content">
          <h1 id="cinematic-text" class="cinematic-text">{{ cinematicText }}</h1>
          <div class="loader-bar">
            <div class="loader-progress" :style="{ width: progressWidth }" />
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/authStore.js';
import api from '../services/api.js';
import { initHeroParticles } from '../js/heroParticles.js';
import { initParallax } from '../js/parallax.js';

const router = useRouter();
const authStore = useAuthStore();

const servers = ref([]);
const serverId = ref('');
const pseudo = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);
const particlesCanvas = ref(null);
const bgImageRef = ref(null);
const authLeftRef = ref(null);
const authCardRef = ref(null);
const imgNatural = ref({ width: null, height: null });
const viewport = ref({ width: 0, height: 0 });
const muted = ref(true);
const ambientRef = ref(null);
let stopParticles = null;
let stopParallax = null;

const hasAmbientSound = ref(false);

const cinematicActive = ref(false);
const cinematicText = ref('');
const progressWidth = ref('0%');
const cinematicParticlesRef = ref(null);

const bgImageStyle = computed(() => {
  const nw = imgNatural.value.width;
  const nh = imgNatural.value.height;
  const vw = viewport.value.width;
  if (!nw || !nh || vw <= 0) {
    return { width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' };
  }
  if (vw >= nw) {
    return {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      objectPosition: 'top center',
    };
  }
  return {
    width: `${nw}px`,
    height: `${nh}px`,
    objectFit: 'none',
    objectPosition: 'top left',
  };
});

function updateViewport() {
  if (typeof window === 'undefined') return;
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
}

function toggleMute() {
  muted.value = !muted.value;
  const el = ambientRef.value;
  if (el) {
    el.muted = muted.value;
    if (!muted.value && el.paused) el.play().catch(() => {});
  }
}

const CINEMATIC_MESSAGES = [
  'Initialisation de votre Empire...',
  'Connexion aux marchés mondiaux...',
  'Chargement des actifs stratégiques...',
];

function triggerCinematic() {
  progressWidth.value = '0%';
  cinematicText.value = '';

  const userPseudo = authStore.userPseudo || authStore.userEmail || '';
  const welcomeMsg = userPseudo ? `Bienvenue, ${userPseudo}.` : 'Bienvenue, PDG.';
  const messages = [...CINEMATIC_MESSAGES, welcomeMsg];

  document.body.style.transform = 'scale(1.05)';
  document.body.style.transition = 'transform 0.6s ease';

  cinematicActive.value = true;

  const particlesStop = initHeroParticles(cinematicParticlesRef.value);

  let index = 0;
  function nextMessage() {
    cinematicText.value = messages[index];
    index++;
    if (index < messages.length) {
      setTimeout(nextMessage, 700);
    }
  }
  nextMessage();

  setTimeout(() => {
    progressWidth.value = '100%';
  }, 500);

  setTimeout(() => {
    document.body.style.transform = '';
    document.body.style.transition = '';
    if (particlesStop) particlesStop();
    router.push('/');
  }, 3200);
}

onMounted(async () => {
  try {
    const { data } = await api.get('/servers');
    servers.value = data ?? [];
    if (servers.value.length && !serverId.value) {
      const online = servers.value.find((s) => s.status === 'online');
      if (online) serverId.value = online.id;
    }
  } catch {
    servers.value = [];
  }
  document.body.classList.add('auth-page-body');
  stopParticles = initHeroParticles(particlesCanvas.value);
  stopParallax = initParallax(authLeftRef.value, authCardRef.value);
  updateViewport();
  window.addEventListener('resize', updateViewport);
  const img = bgImageRef.value;
  if (img) {
    if (img.complete && img.naturalWidth) {
      imgNatural.value = { width: img.naturalWidth, height: img.naturalHeight };
    } else {
      img.addEventListener('load', () => {
        imgNatural.value = { width: img.naturalWidth, height: img.naturalHeight };
      });
    }
  }
});

onUnmounted(() => {
  document.body.classList.remove('auth-page-body');
  window.removeEventListener('resize', updateViewport);
  if (stopParticles) stopParticles();
  if (stopParallax) stopParallax();
});

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    await authStore.login(pseudo.value.trim(), password.value, serverId.value);
    triggerCinematic();
    return;
  } catch (err) {
    error.value = err.response?.data?.error ?? 'Erreur de connexion';
  }
  loading.value = false;
}
</script>

<style scoped>
.auth-page {
  min-height: 100vh;
  width: 100%;
  overflow: hidden;
  position: relative;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
}

.auth-bg-wrap {
  position: absolute;
  inset: 0;
  overflow: hidden;
  z-index: 0;
}

.auth-bg-wrap.auth-bg-zoom {
  animation: slowZoom 25s ease-in-out infinite alternate;
}

@keyframes slowZoom {
  from { transform: scale(1); }
  to { transform: scale(1.08); }
}

.auth-bg-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}

.auth-particles {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}

.auth-mute-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 10;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(0, 0, 0, 0.3);
  color: #fff;
  font-size: 1.25rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.auth-mute-btn:hover {
  background: rgba(0, 0, 0, 0.5);
  border-color: rgba(255, 215, 0, 0.5);
}

.auth-overlay {
  position: absolute;
  inset: 0;
  background: transparent;
  z-index: 1;
}

.auth-wrapper {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 8%;
  min-height: 100vh;
}

.auth-left {
  color: white;
  max-width: 500px;
}

.hero-title {
  font-size: clamp(2rem, 5vw, 60px);
  font-weight: 900;
  line-height: 1.1;
  margin: 0 0 20px 0;
  background: linear-gradient(90deg, #ffffff, #ffd700, #ffffff);
  background-size: 200% auto;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.9)) drop-shadow(0 4px 12px rgba(0, 0, 0, 0.8));
  animation: fadeInLeft 1s ease, shine 5s linear infinite;
}

@keyframes shine {
  to { background-position: 200% center; }
}

.hero-subtitle {
  font-size: clamp(1rem, 2vw, 20px);
  font-weight: 600;
  color: #fff;
  margin: 0 0 24px 0;
  text-shadow:
    0 1px 2px rgba(0, 0, 0, 0.95),
    0 2px 6px rgba(0, 0, 0, 0.9),
    0 4px 16px rgba(0, 0, 0, 0.85),
    0 0 24px rgba(0, 0, 0, 0.7);
  animation: fadeInLeft 1.2s ease;
}

.cta-button {
  margin-top: 20px;
  padding: 15px 25px;
  border-radius: 50px;
  border: none;
  font-weight: 700;
  font-size: 16px;
  cursor: pointer;
  background: linear-gradient(135deg, #ffd700, #ffa500);
  color: #1a1a1a;
  box-shadow: 0 10px 30px rgba(255, 215, 0, 0.5);
  transition: all 0.3s ease;
  animation: fadeInLeft 1.4s ease;
}

.cta-button:hover {
  transform: scale(1.05);
  box-shadow: 0 12px 35px rgba(255, 215, 0, 0.6);
}

.auth-card {
  position: relative;
  width: 100%;
  max-width: 420px;
  padding: 45px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.07);
  backdrop-filter: blur(25px);
  -webkit-backdrop-filter: blur(25px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.6);
  color: white;
  animation: fadeInRight 1s ease;
  overflow: hidden;
}

.auth-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 22px;
  background: linear-gradient(120deg, transparent, rgba(255, 255, 255, 0.1), transparent);
  animation: cardShine 6s ease-in-out infinite;
  pointer-events: none;
}

@keyframes cardShine {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}

.auth-card-title {
  margin: 0 0 28px 0;
  font-size: 1.75rem;
  font-weight: 700;
  text-align: center;
}

.auth-card form {
  display: flex;
  flex-direction: column;
}

.auth-card select.auth-select {
  width: 100%;
  padding: 14px 16px;
  margin-bottom: 18px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.35);
  color: #1a1a2e;
  font-size: 15px;
  font-weight: 600;
  box-sizing: border-box;
  cursor: pointer;
}

.auth-card select.auth-select option {
  background: #f5f5f5;
  color: #1a1a2e;
}

.auth-card input {
  width: 100%;
  padding: 14px 16px;
  margin-bottom: 18px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.35);
  color: #1a1a2e;
  font-size: 15px;
  font-weight: 600;
  box-sizing: border-box;
  transition: all 0.3s ease;
}

.auth-card input::placeholder {
  color: rgba(0, 0, 0, 0.6);
}

.auth-card input:focus {
  outline: none;
  border-color: #ffd700;
  box-shadow: 0 0 15px rgba(255, 215, 0, 0.6);
}

.auth-error {
  color: #f87171;
  font-size: 0.9rem;
  margin: -8px 0 12px 0;
}

.auth-card button {
  width: 100%;
  padding: 15px;
  border-radius: 14px;
  border: none;
  font-weight: 700;
  font-size: 16px;
  cursor: pointer;
  background: linear-gradient(135deg, #ffd700, #ffa500);
  color: #1a1a1a;
  transition: all 0.3s ease;
  margin-top: 8px;
}

.auth-card button:hover:not(:disabled) {
  transform: translateY(-4px);
  box-shadow: 0 15px 40px rgba(255, 215, 0, 0.6);
}

.auth-card button:disabled {
  opacity: 0.8;
  cursor: not-allowed;
}

.auth-footer {
  margin: 20px 0 0 0;
  font-size: 0.9rem;
  text-align: center;
  opacity: 0.9;
}

.auth-footer a {
  color: #ffd700;
  text-decoration: none;
  font-weight: 600;
}

.auth-footer a:hover {
  text-decoration: underline;
}

@keyframes fadeInLeft {
  from {
    opacity: 0;
    transform: translateX(-40px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes fadeInRight {
  from {
    opacity: 0;
    transform: translateX(40px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@media (max-width: 900px) {
  .auth-particles {
    display: none;
  }

  .auth-bg-zoom {
    animation: none;
  }

  .auth-wrapper {
    flex-direction: column;
    justify-content: center;
    text-align: center;
    padding: 2rem 5%;
  }

  .auth-left {
    margin-bottom: 40px;
  }

  .auth-card {
    padding: 32px 24px;
  }
}

@media (max-width: 899px) {
  .auth-particles {
    display: none;
  }
}

/* Transition cinématique après connexion */
.cinematic-transition {
  position: fixed;
  inset: 0;
  background: radial-gradient(circle at center, #0f172a, #020617);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 99999;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.6s ease;
}

.cinematic-transition.active {
  opacity: 1;
  pointer-events: all;
}

.cinematic-particles {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}

.cinematic-content {
  position: relative;
  z-index: 1;
  text-align: center;
  color: white;
  max-width: 600px;
  padding: 20px;
}

.cinematic-text {
  font-size: 42px;
  font-weight: 800;
  margin: 0 0 40px 0;
  background: linear-gradient(90deg, #ffd700, #ffa500);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.loader-bar {
  width: 100%;
  height: 6px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  overflow: hidden;
}

.loader-progress {
  height: 100%;
  background: linear-gradient(90deg, #ffd700, #ffa500);
  transition: width 2.5s ease;
}

@media (max-width: 768px) {
  .cinematic-text {
    font-size: 24px;
    margin-bottom: 30px;
  }

  .cinematic-content {
    padding: 30px;
  }
}
</style>
