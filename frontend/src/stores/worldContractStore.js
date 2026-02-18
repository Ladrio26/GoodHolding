import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '../services/api.js';

export const useWorldContractStore = defineStore('worldContract', () => {
  const current = ref(null);
  const history = ref([]);
  const loading = ref(false);
  const error = ref('');

  const unlocked = computed(() => current.value != null && current.value.error !== 'feature_not_unlocked');
  const contract = computed(() => current.value?.contract ?? null);
  const phase = computed(() => current.value?.phase ?? 'BLACKOUT');
  const publicData = computed(() => current.value?.public ?? null);
  const me = computed(() => current.value?.me ?? null);
  const rewardText = computed(() => current.value?.reward ?? '');

  async function fetchCurrent() {
    loading.value = true;
    error.value = '';
    try {
      const { data } = await api.get('/world-contract/current');
      current.value = data;
      if (data?.error === 'feature_not_unlocked') current.value = { ...data };
      return data;
    } catch (err) {
      const msg = err.response?.data?.error ?? 'Erreur';
      error.value = msg;
      if (err.response?.status === 403) current.value = { error: 'feature_not_unlocked' };
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function invest(euros, skills, reputation) {
    const { data } = await api.post('/world-contract/invest', { euros, skills, reputation });
    current.value = { ...current.value, ...data, contract: data.contract, phase: data.phase, me: data.me, reward: data.reward };
    return data;
  }

  async function fetchHistory(limit = 30, offset = 0) {
    try {
      const { data } = await api.get('/world-contract/history', { params: { limit, offset } });
      history.value = data ?? [];
      return data;
    } catch (err) {
      throw err;
    }
  }

  return {
    current,
    history,
    loading,
    error,
    unlocked,
    contract,
    phase,
    publicData,
    me,
    rewardText,
    fetchCurrent,
    invest,
    fetchHistory,
  };
});
