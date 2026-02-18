import { defineStore } from 'pinia';
import api from '../services/api.js';

export const useWheelStore = defineStore('wheel', {
  state: () => ({
    spinning: false,
    lastResult: null,
    error: null,
  }),

  actions: {
    async spinWheel() {
      this.error = null;
      this.lastResult = null;
      const { data } = await api.post('/game/spin');
      this.lastResult = data;
      return data;
    },
  },
});
