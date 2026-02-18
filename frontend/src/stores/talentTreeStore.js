import { defineStore } from 'pinia';
import api from '../services/api.js';
import { useGameStore } from './gameStore.js';

export const useTalentTreeStore = defineStore('talentTree', {
  state: () => ({
    nodes: [],
    talentPoints: 0,
    resetCost: { euros_cents: 0, skill: 0 },
    resetCount: 0,
    loading: false,
    error: null,
  }),

  actions: {
    async fetchTree() {
      this.loading = true;
      this.error = null;
      try {
        const { data } = await api.get('/talent-tree');
        this.nodes = Array.isArray(data?.nodes) ? data.nodes : [];
        this.talentPoints = data?.talentPoints ?? 0;
        this.resetCost = data?.resetCost ?? { euros_cents: 0, skill: 0 };
        this.resetCount = data?.resetCount ?? 0;
        return this.nodes;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      } finally {
        this.loading = false;
      }
    },

    async buyNode(talentId) {
      await api.post('/talent-tree/buy', { talentId });
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
      await this.fetchTree();
    },

    async resetTree() {
      await api.post('/talent-tree/reset');
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
      await this.fetchTree();
    },
  },

  getters: {
    nodesByBranch: (state) => (branch) =>
      state.nodes.filter((n) => n.branch === branch),
  },
});
