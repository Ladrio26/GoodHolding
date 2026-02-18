import { defineStore } from 'pinia';
import api from '../services/api.js';

export const useAchievementsStore = defineStore('achievements', {
  state: () => ({
    achievements: [],
    loading: false,
    error: null,
  }),

  getters: {
    claimableCount() {
      return (this.achievements ?? []).filter((a) => a.completed_but_not_claimed).length;
    },
  },

  actions: {
    async fetchAchievements(opts = {}) {
      const silent = opts.silent === true;
      if (!silent) {
        this.loading = true;
        this.error = null;
      }
      try {
        const { data } = await api.get('/achievements');
        this.achievements = Array.isArray(data) ? data : [];
        return this.achievements;
      } catch (err) {
        if (!silent) this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      } finally {
        if (!silent) this.loading = false;
      }
    },

    async claimAchievement(achievementId) {
      await api.post('/achievements/claim', { achievementId });
      await this.fetchAchievements({ silent: true });
    },
  },
});
