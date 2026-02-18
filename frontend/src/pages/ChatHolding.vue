<template>
  <div class="page chat-page chat-holding-page">
    <h1>Chat Holding{{ holdingName ? ` – ${holdingName}` : '' }}</h1>
    <p v-if="holdingChatStore.error" class="error">{{ holdingChatStore.error }}</p>
    <div v-if="!authStore.isAuthenticated" class="auth-required">
      <p>Connectez-vous pour accéder au chat.</p>
    </div>
    <div v-else-if="!isInHolding" class="auth-required">
      <p>Vous devez rejoindre une holding pour accéder au chat holding.</p>
    </div>
    <template v-else>
      <div class="chat-messages-wrap" ref="messagesWrapRef">
        <p v-if="holdingChatStore.loading && holdingChatStore.messages.length === 0" class="loading">Chargement…</p>
        <ul v-else class="chat-messages" aria-live="polite">
          <li
            v-for="m in holdingChatStore.messages"
            :key="m.id"
            class="chat-message"
            :class="{ 'is-self': m.user_id === authStore.userId }"
          >
            <span class="chat-message-meta">
              <span class="chat-message-author">{{ displayAuthor(m) }}</span>
              <span class="chat-message-time">{{ formatTime(m.created_at) }}</span>
            </span>
            <span class="chat-message-text">{{ m.message }}</span>
          </li>
        </ul>
      </div>
      <form class="chat-send-form" @submit.prevent="onSend">
        <input
          ref="chatInputRef"
          v-model="inputText"
          type="text"
          class="chat-input"
          placeholder="Votre message…"
          maxlength="500"
          autocomplete="off"
          :disabled="holdingChatStore.sending"
        />
        <button type="submit" class="chat-send-btn" :disabled="!inputText.trim() || holdingChatStore.sending">
          {{ holdingChatStore.sending ? '…' : 'Envoyer' }}
        </button>
      </form>
      <p class="chat-hint">Max 500 caractères. Rafraîchissement automatique toutes les 5 secondes.</p>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { useHoldingChatStore } from '../stores/holdingChatStore.js';
import { useAuthStore } from '../stores/authStore.js';
import { useGameStore } from '../stores/gameStore.js';

const holdingChatStore = useHoldingChatStore();
const authStore = useAuthStore();
const gameStore = useGameStore();
const inputText = ref('');
const messagesWrapRef = ref(null);
const chatInputRef = ref(null);

const POLL_INTERVAL_MS = 5000;

const isInHolding = computed(() => !!gameStore.holding);
const holdingName = computed(() => gameStore.holding?.name ?? '');

let pollTimer = null;

function displayAuthor(m) {
  if (m.user_id === authStore.userId) return 'Vous';
  return m.pseudo || `Joueur #${m.user_id}`;
}

function formatTime(createdAt) {
  if (!createdAt) return '';
  const d = new Date(createdAt);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

async function onSend() {
  const text = inputText.value.trim();
  if (!text) return;
  const ok = await holdingChatStore.sendMessage(text);
  if (ok) inputText.value = '';
  await nextTick();
  scrollToBottom();
  chatInputRef.value?.focus();
}

function scrollToBottom() {
  const el = messagesWrapRef.value;
  if (el) el.scrollTop = el.scrollHeight;
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    if (authStore.isAuthenticated && isInHolding.value) holdingChatStore.fetchMessages();
  }, POLL_INTERVAL_MS);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

onMounted(async () => {
  authStore.initFromStorage();
  if (authStore.isAuthenticated && isInHolding.value) {
    await holdingChatStore.fetchMessages();
    await nextTick();
    scrollToBottom();
    startPolling();
  } else {
    holdingChatStore.clear();
  }
});

onUnmounted(() => {
  stopPolling();
});

watch(() => holdingChatStore.messages.length, () => nextTick().then(scrollToBottom));
watch(
  () => [authStore.isAuthenticated, isInHolding.value],
  ([isAuth, inHolding]) => {
    if (isAuth && inHolding) {
      holdingChatStore.fetchMessages();
      startPolling();
    } else {
      stopPolling();
      if (!inHolding) holdingChatStore.clear();
    }
  }
);
</script>

<style scoped>
.page.chat-page.chat-holding-page {
  max-width: 640px;
  margin: 0 auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 8rem);
  min-height: 320px;
}

h1 {
  margin: 0 0 0.5rem 0;
  font-size: 1.25rem;
}

.error {
  color: var(--danger, #c00);
  margin-bottom: 0.5rem;
}

.auth-required {
  padding: 1rem;
  background: var(--bg-card);
  border-radius: 8px;
  color: var(--text-muted);
}

.chat-messages-wrap {
  flex: 1;
  overflow-y: auto;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  margin-bottom: 0.5rem;
  min-height: 200px;
}

.loading {
  color: var(--text-muted);
  margin: 0.5rem 0;
}

.chat-messages {
  list-style: none;
  margin: 0;
  padding: 0;
}

.chat-message {
  margin-bottom: 0.6rem;
  padding: 0.35rem 0;
  border-bottom: 1px solid var(--border);
}

.chat-message:last-child {
  border-bottom: none;
}

.chat-message.is-self .chat-message-author {
  color: var(--accent-hover);
}

.chat-message-meta {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  margin-bottom: 0.15rem;
}

.chat-message-author {
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--text);
}

.chat-message-time {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.chat-message-text {
  font-size: 0.95rem;
  color: var(--text);
  word-break: break-word;
  white-space: pre-wrap;
}

.chat-send-form {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.chat-input {
  flex: 1;
  padding: 0.5rem 0.65rem;
  font-size: 0.95rem;
  border: 2px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
}

.chat-input:focus {
  outline: none;
  border-color: var(--accent);
}

.chat-send-btn {
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
  border: 2px solid var(--accent);
  border-radius: 6px;
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
}

.chat-send-btn:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.chat-send-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.chat-hint {
  font-size: 0.75rem;
  color: var(--text-muted);
  margin: 0;
}
</style>
