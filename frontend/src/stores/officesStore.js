import { defineStore } from 'pinia';
import api from '../services/api.js';
import { useGameStore } from './gameStore.js';

export const useOfficesStore = defineStore('offices', {
  state: () => ({
    employeeCap: 20,
    offices: [],
    loading: false,
    error: null,
  }),

  actions: {
    async fetchOffices() {
      this.loading = true;
      this.error = null;
      try {
        const { data } = await api.get('/offices');
        this.employeeCap = data?.employeeCap ?? 20;
        this.offices = Array.isArray(data?.offices) ? data.offices : [];
        return data;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      } finally {
        this.loading = false;
      }
    },

    async buyOffice(officeKey) {
      const { data } = await api.post('/offices/buy', { officeKey });
      this.employeeCap = data?.employeeCap ?? this.employeeCap;
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
      await this.fetchOffices();
      return data;
    },
  },
});
