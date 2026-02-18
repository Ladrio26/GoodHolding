import { defineStore } from 'pinia';
import api from '../services/api.js';

export const useHoldingChatStore = defineStore('holdingChat', {
  state: () => ({
    messages: [],
    loading: false,
    sending: false,
    error: null,
  }),

  actions: {
    async fetchMessages() {
      this.loading = true;
      this.error = null;
      try {
        const { data } = await api.get('/holding/chat/messages');
        this.messages = Array.isArray(data?.messages) ? data.messages : [];
        return this.messages;
      } catch (e) {
        this.error = e.response?.data?.error ?? 'Impossible de charger le chat holding';
        this.messages = [];
        return [];
      } finally {
        this.loading = false;
      }
    },

    async sendMessage(text) {
      const msg = String(text ?? '').trim();
      if (!msg) return null;
      this.sending = true;
      this.error = null;
      try {
        await api.post('/holding/chat/messages', { message: msg });
        await this.fetchMessages();
        return true;
      } catch (e) {
        this.error = e.response?.data?.error ?? 'Envoi impossible';
        return false;
      } finally {
        this.sending = false;
      }
    },

    clear() {
      this.messages = [];
      this.error = null;
    },
  },
});
