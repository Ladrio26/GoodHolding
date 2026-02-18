import { defineStore } from 'pinia';
import api from '../services/api.js';

export const useGameStore = defineStore('game', {
  state: () => ({
    euros: 0,
    skill: 0,
    reputation: 0,
    talentPoints: 0,
    tickets: 0,
    nextTicketInSec: null,
    activeCompanyId: null,
    production: {
      eurosPerSec: 0,
      skillPerSec: 0,
      reputationPerSec: 0,
      eurosPerHour: 0,
      skillPerHour: 0,
      reputationPerHour: 0,
    },
    bonuses: null,
    holdingBonuses: null,
    holding: null,
    productionBreakdown: null,
    employeeCap: 20,
    employeeCount: 0,
    totalEmployeeCount: 0,
  }),

  actions: {
    async fetchGameState() {
      const { data } = await api.get('/game/state');
      this.euros = data.euros ?? 0;
      this.skill = data.skill ?? 0;
      this.reputation = data.reputation ?? 0;
      this.talentPoints = data.talent_points ?? 0;
      this.tickets = data.tickets ?? 0;
      this.nextTicketInSec = data.nextTicketInSec ?? null;
      this.production = data.production ?? {
        eurosPerSec: 0,
        skillPerSec: 0,
        reputationPerSec: 0,
        eurosPerHour: 0,
        skillPerHour: 0,
        reputationPerHour: 0,
      };
      this.bonuses = data.bonuses ?? null;
      this.holdingBonuses = data.holdingBonuses ?? null;
      this.holding = data.holding ?? null;
      this.productionBreakdown = data.productionBreakdown ?? null;
      this.activeCompanyId = data.activeCompanyId ?? null;
      this.employeeCap = data.employeeCap ?? 20;
      this.employeeCount = data.employeeCount ?? 0;
      this.totalEmployeeCount = data.totalEmployeeCount ?? data.employeeCount ?? 0;
      return data;
    },

    /** Rafraîchissement automatique toutes les 60 secondes */
    startAutoRefresh() {
      if (this._refreshIntervalId) return;
      const REFRESH_INTERVAL_MS = 60000; // 1 minute
      this._refreshIntervalId = setInterval(() => this.fetchGameState(), REFRESH_INTERVAL_MS);
    },

    stopAutoRefresh() {
      if (this._refreshIntervalId) {
        clearInterval(this._refreshIntervalId);
        this._refreshIntervalId = null;
      }
    },
  },
});
