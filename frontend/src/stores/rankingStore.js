import { defineStore } from 'pinia';
import api from '../services/api.js';

export const useRankingStore = defineStore('ranking', {
  state: () => ({
    ranking: [],
    rankingType: 'score',
    loading: false,
    error: null,
  }),

  actions: {
    async fetchRanking(type = 'score') {
      this.loading = true;
      this.error = null;
      try {
        const params = type && type !== 'score' ? { type } : {};
        const { data } = await api.get('/ranking', { params });
        this.ranking = data?.ranking ?? [];
        this.rankingType = data?.ranking_type ?? 'score';
        return this.ranking;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      } finally {
        this.loading = false;
      }
    },
  },
});
