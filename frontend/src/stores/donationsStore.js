import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '../services/api.js';

export const useDonationsStore = defineStore('donations', () => {
  const searchResults = ref([]);
  const limits = ref(null);
  const loading = ref(false);
  const error = ref('');

  async function searchReceivers(query) {
    if (!query || String(query).trim().length < 2) {
      searchResults.value = [];
      return [];
    }
    try {
      const { data } = await api.get('/donations/search', {
        params: { q: String(query).trim() },
      });
      searchResults.value = data.users ?? [];
      return searchResults.value;
    } catch (err) {
      searchResults.value = [];
      throw err;
    }
  }

  async function fetchLimits(receiverId) {
    if (!receiverId) {
      limits.value = null;
      return null;
    }
    loading.value = true;
    error.value = '';
    try {
      const { data } = await api.get('/donations/limits', {
        params: { receiverId },
      });
      limits.value = data;
      return data;
    } catch (err) {
      error.value = err.response?.data?.error ?? 'Erreur';
      limits.value = null;
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function executeDonation(receiverId, euros, comp, rep) {
    const { data } = await api.post('/donations/execute', {
      receiverId,
      euros: Number(euros) || 0,
      comp: Number(comp) || 0,
      rep: Number(rep) || 0,
    });
    return data;
  }

  return {
    searchResults,
    limits,
    loading,
    error,
    searchReceivers,
    fetchLimits,
    executeDonation,
  };
});
