<template>
  <aside class="sidebar">
    <p v-if="companyStore.companies.length > 0 || gameStore.holding" class="sidebar-cap">
      {{ companyStore.companies.length }} / {{ companyStore.companyCap }} entreprise{{ companyStore.companyCap > 1 ? 's' : '' }}
    </p>
    <ul class="company-list">
      <li
        v-for="c in companyStore.companies"
        :key="c.id"
        class="company-item"
        :class="{ active: c.id === companyStore.activeCompanyId && route.name !== 'HoldingCompany' }"
      >
        <button
          type="button"
          class="company-btn"
          @click="onSwitch(c.id)"
          :title="rentabilityTooltip"
        >
          <div class="company-name-row">
            <span v-if="editingId !== c.id" class="company-name">🏢 {{ c.name }}</span>
            <input
              v-else
              ref="renameInput"
              v-model="editingName"
              type="text"
              class="company-name-input"
              maxlength="100"
              placeholder="Nom de l'entreprise"
              @keydown.enter="onRenameSubmit(c.id)"
              @keydown.esc="cancelEdit"
            />
            <button
              v-if="editingId !== c.id"
              type="button"
              class="btn-rename"
              title="Renommer l'entreprise"
              @click.stop="startEdit(c)"
            >
              ✏️
            </button>
          </div>
          <span class="company-rent">Rentabilité : {{ Math.round((c.profitability_multiplier ?? 1) * 100) }} %</span>
        </button>
      </li>
      <li
        v-if="gameStore.holding"
        class="company-item"
        :class="{ active: route.name === 'HoldingCompany' }"
      >
        <router-link to="/holding-company" class="company-btn company-btn-link" @click="emit('close')">
          <div class="company-name-row">
            <span class="company-name">🏛 Entreprise Holding</span>
          </div>
          <span class="company-rent">Rentabilité : {{ gameStore.holding?.rentabilityPercent ?? 100 }} %</span>
        </router-link>
      </li>
    </ul>

    <button
      v-if="companyStore.canCreateMore"
      type="button"
      class="btn-new-company"
      :disabled="companyStore.loading"
      @click="onCreate"
    >
      Nouvelle entreprise
    </button>
  </aside>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useCompanyStore } from '../stores/companyStore.js';
import { useGameStore } from '../stores/gameStore.js';

import { nextTick } from 'vue';

const emit = defineEmits(['close']);
const route = useRoute();
const router = useRouter();
const companyStore = useCompanyStore();
const gameStore = useGameStore();
const creating = ref(false);
const editingId = ref(null);
const editingName = ref('');
const renameInput = ref(null);

const rentabilityTooltip = 'Les nouvelles entreprises démarrent avec une rentabilité réduite, qui augmente automatiquement à mesure que vous vous développez.';

function startEdit(c) {
  editingId.value = c.id;
  editingName.value = c.name ?? '';
  nextTick(() => {
    const r = renameInput.value;
    const el = Array.isArray(r) ? r.find(Boolean) : r;
    el?.focus?.();
  });
}

function cancelEdit() {
  editingId.value = null;
  editingName.value = '';
}

async function onRenameSubmit(companyId) {
  const trimmed = editingName.value?.trim();
  const name = trimmed || (companyStore.companies.find((x) => x.id === companyId)?.name ?? 'Entreprise');
  cancelEdit();
  try {
    await companyStore.renameCompany(companyId, name);
  } catch {
    // erreur gérée par le store
  }
}

async function onSwitch(companyId) {
  if (companyId === companyStore.activeCompanyId && route.name !== 'HoldingCompany') return;
  await companyStore.switchCompany(companyId);
  if (route.name === 'HoldingCompany') {
    router.push('/employees');
  }
  emit('close');
}

async function onCreate() {
  creating.value = true;
  companyStore.error = null;
  try {
    await companyStore.createCompany();
  } finally {
    creating.value = false;
  }
}
</script>

<style scoped>
.sidebar {
  width: 220px;
  min-width: 0;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.5rem 0.25rem 0.5rem 0.5rem;
  background: rgba(15, 23, 42, 0.6);
  border-radius: 0 8px 8px 0;
  border: 1px solid var(--border);
  border-left: none;
  box-sizing: border-box;
  overflow: hidden;
}

.company-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.company-item {
  margin: 0;
  min-width: 0;
}

.company-btn,
.company-btn-link {
  width: 100%;
  min-width: 0;
  text-align: left;
  padding: 0.4rem 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(30, 41, 59, 0.5);
  color: var(--text);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  box-sizing: border-box;
}

.company-btn:hover,
.company-btn-link:hover {
  background: rgba(51, 65, 85, 0.8);
}

.company-btn-link {
  text-decoration: none;
}

.company-item.active .company-btn,
.company-item.active .company-btn-link {
  border-color: var(--accent);
  background: rgba(129, 140, 248, 0.2);
  color: var(--accent-hover);
}

.company-name-row {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  width: 100%;
  min-width: 0;
  overflow: hidden;
}

.company-name-row .company-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.company-name {
  font-size: 0.85rem;
  font-weight: 600;
}

.company-name-input {
  flex: 1;
  min-width: 0;
  padding: 0.2rem 0.35rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text);
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid var(--accent);
  border-radius: 4px;
}

.company-name-input:focus {
  outline: none;
}

.btn-rename {
  flex-shrink: 0;
  padding: 0.15rem 0.25rem;
  font-size: 0.75rem;
  background: transparent;
  border: none;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.15s;
}

.btn-rename:hover {
  opacity: 1;
}

.company-rent {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.company-item.active .company-btn-link .company-rent,
.company-item.active .company-rent {
  color: var(--accent-hover);
  opacity: 0.9;
}

.btn-new-company {
  padding: 0.4rem 0.6rem;
  font-size: 0.8rem;
  border-radius: 6px;
  border: 2px solid var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
  cursor: pointer;
  font-weight: 600;
}

.btn-new-company:hover:not(:disabled) {
  background: rgba(129, 140, 248, 0.35);
}

.btn-new-company:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.sidebar-cap {
  margin: 0 0 0.5rem 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}
</style>
