import { defineStore } from 'pinia';
import api from '../services/api.js';

export const useMarketStore = defineStore('market', {
  state: () => ({
    offers: [],
    loading: false,
    error: null,
    history: [],
    loadingHistory: false,
  }),

  actions: {
    async fetchHistory() {
      this.loadingHistory = true;
      try {
        const { data } = await api.get('/market/history');
        this.history = data.transactions ?? [];
        return this.history;
      } catch (err) {
        this.history = [];
        throw err;
      } finally {
        this.loadingHistory = false;
      }
    },

    async fetchOffers() {
      this.loading = true;
      this.error = null;
      try {
        const { data } = await api.get('/market');
        this.offers = data.offers ?? [];
        return this.offers;
      } catch (err) {
        this.offers = [];
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      } finally {
        this.loading = false;
      }
    },

    async createOffer({ type, amount, price }) {
      const { data } = await api.post('/market/create', { type, amount, price });
      await this.fetchOffers();
      return data.offerId;
    },

    async buyOffer(offerId) {
      await api.post('/market/buy', { offerId });
      await this.fetchOffers();
      await this.fetchHistory();
    },

    async cancelOffer(offerId) {
      await api.post('/market/cancel', { offerId });
      await this.fetchOffers();
    },
  },
});
