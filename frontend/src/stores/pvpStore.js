import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '../services/api.js';

export const usePvpStore = defineStore('pvp', () => {
  const status = ref(null);
  const targets = ref([]);
  const historyAttacks = ref([]);
  const historyDefenses = ref([]);
  const loading = ref(false);
  const error = ref('');

  const unlocked = computed(() => status.value?.unlocked === true && status.value?.enablePvp === true);
  const hackingLevel = computed(() => status.value?.hackingLevel ?? 0);
  const cyberLevel = computed(() => status.value?.cyberLevel ?? 0);
  const powerAttack = computed(() => status.value?.powerAttack ?? 0);
  const powerDefense = computed(() => status.value?.powerDefense ?? 0);
  const cooldownRemainingMs = computed(() => status.value?.cooldownRemainingMs ?? 0);
  const protectionRemainingMs = computed(() => status.value?.protectionRemainingMs ?? 0);
  const activeAttack = computed(() => status.value?.activeAttack ?? null);
  const activeDefense = computed(() => status.value?.activeDefense ?? null);

  async function fetchStatus() {
    loading.value = true;
    error.value = '';
    try {
      const { data } = await api.get('/pvp/status');
      status.value = data;
      return data;
    } catch (err) {
      status.value = null;
      error.value = err.response?.data?.error ?? 'Erreur';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function fetchTargets() {
    try {
      const { data } = await api.get('/pvp/targets');
      targets.value = data?.targets ?? [];
      return data?.targets ?? [];
    } catch (err) {
      targets.value = [];
      throw err;
    }
  }

  async function fetchHistory() {
    try {
      const { data } = await api.get('/pvp/history');
      historyAttacks.value = data?.attacks ?? [];
      historyDefenses.value = data?.defenses ?? [];
      return data;
    } catch (err) {
      historyAttacks.value = [];
      historyDefenses.value = [];
      throw err;
    }
  }

  async function launchAttack(defenderId) {
    const { data } = await api.post('/pvp/attack', { defender_id: defenderId });
    await fetchStatus();
    return data;
  }

  async function invest(attackId, amount) {
    const { data } = await api.post(`/pvp/attack/${attackId}/invest`, { amount });
    await fetchStatus();
    return data;
  }

  return {
    status,
    targets,
    loading,
    error,
    unlocked,
    hackingLevel,
    cyberLevel,
    powerAttack,
    powerDefense,
    cooldownRemainingMs,
    protectionRemainingMs,
    activeAttack,
    activeDefense,
    fetchStatus,
    fetchTargets,
    fetchHistory,
    launchAttack,
    invest,
    historyAttacks,
    historyDefenses,
  };
});
