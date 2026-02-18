import { defineStore } from 'pinia';
import api from '../services/api.js';
import { useGameStore } from './gameStore.js';

export const useTalentsStore = defineStore('talents', {
  state: () => ({
    talents: [],
    loading: false,
    error: null,
  }),

  actions: {
    async fetchTalents() {
      this.loading = true;
      this.error = null;
      try {
        const { data } = await api.get('/talents');
        this.talents = Array.isArray(data) ? data : [];
        return this.talents;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      } finally {
        this.loading = false;
      }
    },

    async buyTalent(talentId) {
      await api.post('/talents/buy', { talentId });
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
      await this.fetchTalents();
    },

    async resetTalents() {
      await api.post('/talents/reset');
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
      await this.fetchTalents();
    },
  },
});
