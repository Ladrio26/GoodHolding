import { defineStore } from 'pinia';
import { NEWS_ITEMS } from '../data/news.js';

const STORAGE_KEY = 'goodholding_last_news_visit';
const BANNER_DISMISSED_KEY = 'goodholding_news_banner_dismissed';

export const useNewsStore = defineStore('news', {
  state: () => ({
    lastVisitedAt: null,
    bannerDismissed: false,
  }),

  getters: {
    unreadCount() {
      const last = this.lastVisitedAt ?? 0;
      return NEWS_ITEMS.filter((n) => new Date(n.publishedAt).getTime() > last).length;
    },
  },

  actions: {
    initFromStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        this.lastVisitedAt = raw ? parseInt(raw, 10) : null;
        const dismissed = localStorage.getItem(BANNER_DISMISSED_KEY);
        this.bannerDismissed = dismissed === '1';
      } catch {
        this.lastVisitedAt = null;
        this.bannerDismissed = false;
      }
    },

    /** Marque la page news comme visitée : toutes les news actuelles sont considérées lues. */
    markAsVisited() {
      const now = Date.now();
      const maxPublished = NEWS_ITEMS.length
        ? Math.max(...NEWS_ITEMS.map((n) => new Date(n.publishedAt).getTime()))
        : now;
      this.lastVisitedAt = Math.max(now, maxPublished);
      this.bannerDismissed = false;
      try {
        localStorage.setItem(STORAGE_KEY, String(this.lastVisitedAt));
        localStorage.removeItem(BANNER_DISMISSED_KEY);
      } catch {
        // ignore
      }
    },

    dismissBanner() {
      this.bannerDismissed = true;
      try {
        localStorage.setItem(BANNER_DISMISSED_KEY, '1');
      } catch {
        // ignore
      }
    },
  },
});
