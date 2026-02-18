<template>
  <div class="page">
    <h1>🎡 Roue des événements</h1>

    <button
      type="button"
      class="btn-spin"
      :disabled="wheelStore.spinning || gameStore.tickets === 0"
      @click="onSpin"
    >
      {{ wheelStore.spinning ? '...' : `SPIN (${gameStore.tickets})` }}
    </button>
    <p v-if="gameStore.tickets === 0 && gameStore.nextTicketInSec != null" class="next-ticket">
      Prochain ticket à : {{ formatNextTicketTime(nextTicketAtMs) }}
    </p>

    <p v-if="wheelStore.error" class="error">{{ wheelStore.error }}</p>

    <div class="canvas-wrap">
      <canvas ref="wheelCanvas" width="630" height="630" />
    </div>

    <Teleport to="body">
      <div
        v-if="popupVisible"
        class="wheel-popup-overlay"
        role="dialog"
        aria-modal="true"
        @click.self="closePopup"
      >
        <div
          class="wheel-popup"
          :style="{ borderColor: popupColor }"
        >
          <h2 class="popup-title">{{ popupTitle }}</h2>
          <p class="popup-message">{{ popupMessage }}</p>
          <button type="button" class="popup-btn" @click="closePopup">Fermer</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useWheelStore } from '../stores/wheelStore.js';
import { useGameStore } from '../stores/gameStore.js';
import {
  buildWheelSegments,
  getPopupMessage,
  WHEEL_COLORS,
} from '../wheelSystem.js';

const SEGMENTS = buildWheelSegments();
const SEGMENT_ANGLE = 360 / SEGMENTS.length;

const wheelStore = useWheelStore();
const gameStore = useGameStore();
const wheelCanvas = ref(null);
const popupVisible = ref(false);
const popupTitle = ref('');
const popupMessage = ref('');
const popupColor = ref(WHEEL_COLORS.gray);
const currentAngle = ref(0);
let animId = null;

const nextTicketAtMs = computed(() => {
  const sec = gameStore.nextTicketInSec;
  if (sec == null || sec <= 0) return null;
  return Date.now() + sec * 1000;
});

function formatNextTicketTime(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${h}:${m}:${s}`;
}

function drawWheel(angleRad) {
  const canvas = wheelCanvas.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(w, h) / 2 - 18;

  ctx.clearRect(0, 0, w, h);

  const segStep = (2 * Math.PI) / SEGMENTS.length;
  for (let i = 0; i < SEGMENTS.length; i++) {
    const seg = SEGMENTS[i];
    const start = angleRad + i * segStep;
    const end = start + segStep;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();

    const baseColor = seg.hex;
    const gradient = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius);
    gradient.addColorStop(0, lightenColor(baseColor, 20));
    gradient.addColorStop(1, baseColor);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const midAngle = start + segStep / 2;
    const textRadius = radius * 0.72;
    const tx = cx + Math.cos(midAngle) * textRadius;
    const ty = cy + Math.sin(midAngle) * textRadius;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(midAngle + Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px sans-serif';
    if (seg.rewardId === 'jackpot') {
      ctx.fillStyle = '#1a1a1a';
      ctx.shadowColor = 'rgba(255,255,255,0.3)';
      ctx.shadowBlur = 1;
    } else {
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 2;
    }
    ctx.fillText(seg.label, 0, 5);
    ctx.restore();
  }

  const centerRadius = 21;
  ctx.beginPath();
  ctx.arc(cx, cy, centerRadius, 0, 2 * Math.PI);
  const centerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, centerRadius);
  centerGrad.addColorStop(0, '#fff');
  centerGrad.addColorStop(1, '#888');
  ctx.fillStyle = centerGrad;
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.stroke();

  const ptrY = 24;
  ctx.beginPath();
  ctx.moveTo(cx, ptrY + 24);
  ctx.lineTo(cx - 18, ptrY - 12);
  ctx.lineTo(cx + 18, ptrY - 12);
  ctx.closePath();
  ctx.fillStyle = '#c62828';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function lightenColor(hex, percent) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((num >> 16) & 0xff) + percent);
  const g = Math.min(255, ((num >> 8) & 0xff) + percent);
  const b = Math.min(255, (num & 0xff) + percent);
  return `rgb(${r},${g},${b})`;
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function showPopup(data) {
  const pm = getPopupMessage(data);
  popupTitle.value = pm.title;
  popupMessage.value = pm.message;
  popupColor.value = pm.color;
  popupVisible.value = true;
}

function closePopup() {
  popupVisible.value = false;
}

async function onSpin() {
  if (wheelStore.spinning || gameStore.tickets === 0) return;
  wheelStore.spinning = true;
  wheelStore.error = null;

  let data;
  try {
    data = await wheelStore.spinWheel();
  } catch {
    wheelStore.spinning = false;
    return;
  }

  const index = data.segmentIndex ?? 0;
  const pointerTopDeg = 270;
  const segmentCenterDeg = (index + 0.5) * SEGMENT_ANGLE;
  const randomOffset = (Math.random() - 0.5) * (SEGMENT_ANGLE * 0.5);
  const targetDeg = 360 * 6 + (pointerTopDeg - segmentCenterDeg) + randomOffset;
  const targetRad = (targetDeg * Math.PI) / 180;

  const duration = 4500;
  const startTime = performance.now();
  const startAngle = currentAngle.value;

  function tick(now) {
    const elapsed = now - startTime;
    const t = Math.min(elapsed / duration, 1);
    const eased = easeOutCubic(t);
    currentAngle.value = startAngle + (targetRad - startAngle) * eased;
    drawWheel(currentAngle.value);
    if (t < 1) {
      animId = requestAnimationFrame(tick);
    } else {
      animId = null;
      showPopup(data);
      gameStore.fetchGameState();
      wheelStore.spinning = false;
    }
  }
  animId = requestAnimationFrame(tick);
}

onMounted(() => {
  drawWheel(currentAngle.value);
});

watch(currentAngle, () => {
  drawWheel(currentAngle.value);
});

onUnmounted(() => {
  if (animId) cancelAnimationFrame(animId);
});
</script>

<style scoped>
.page {
  max-width: 560px;
  margin: 0 auto;
  padding: 1rem;
  text-align: center;
}

h1 {
  margin-bottom: 0.5rem;
}

.next-ticket {
  font-size: 0.95rem;
  color: var(--text-muted, #94a3b8);
  margin-bottom: 1rem;
}

.error {
  color: #c00;
  margin-bottom: 1rem;
}

.canvas-wrap {
  margin: 1.5rem 0;
  display: flex;
  justify-content: center;
}

.canvas-wrap canvas {
  border-radius: 50%;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.2);
}

.btn-spin {
  display: inline-block;
  padding: 1rem 3rem;
  font-size: 1.5rem;
  font-weight: bold;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #2e7d32, #1b5e20);
  color: #fff;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(46, 125, 50, 0.4);
  transition: transform 0.2s, box-shadow 0.2s;
}

.btn-spin:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(46, 125, 50, 0.5);
}

.btn-spin:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
</style>

<style>
.wheel-popup-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  animation: popup-overlay-in 0.25s ease-out;
}

@keyframes popup-overlay-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.wheel-popup {
  background: var(--card-bg, #1e1e2e);
  border-radius: 16px;
  padding: 1.75rem 2rem;
  max-width: 360px;
  width: 90%;
  border: 4px solid;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
  animation: popup-card-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes popup-card-in {
  from {
    opacity: 0;
    transform: scale(0.8) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.wheel-popup .popup-title {
  margin: 0 0 0.75rem;
  font-size: 1.5rem;
}

.wheel-popup .popup-message {
  margin: 0 0 1.25rem;
  font-size: 1.1rem;
  line-height: 1.5;
  color: var(--text-muted, #94a3b8);
}

.wheel-popup .popup-btn {
  padding: 0.6rem 1.5rem;
  font-size: 1rem;
  font-weight: 600;
  border: none;
  border-radius: 10px;
  background: var(--accent, #3498db);
  color: #fff;
  cursor: pointer;
}

.wheel-popup .popup-btn:hover {
  filter: brightness(1.1);
}
</style>
