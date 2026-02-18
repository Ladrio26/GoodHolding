import { defineStore } from 'pinia';
import api from '../services/api.js';
import { useAuthStore } from './authStore.js';
import { useGameStore } from './gameStore.js';
import { useOfficesStore } from './officesStore.js';
import { useEmployeesStore } from './employeesStore.js';

const TOKEN_KEY = 'token';

export const useCompanyStore = defineStore('company', {
  state: () => ({
    companies: [],
    activeCompanyId: null,
    companyCap: 1,
    canCreateMore: false,
    loading: false,
    error: null,
  }),

  actions: {
    async fetchCompanies() {
      this.loading = true;
      this.error = null;
      try {
        const { data } = await api.get('/companies');
        this.companies = data.companies ?? [];
        this.activeCompanyId = data.activeCompanyId ?? (this.companies[0]?.id ?? null);
        this.companyCap = data.companyCap ?? 1;
        this.canCreateMore = data.canCreateMore ?? false;
        return data;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      } finally {
        this.loading = false;
      }
    },

    async switchCompany(companyId) {
      this.error = null;
      try {
        const { data } = await api.post('/companies/switch', { companyId });
        if (data.newAccessToken) {
          localStorage.setItem(TOKEN_KEY, data.newAccessToken);
          useAuthStore().initFromStorage();
        }
        this.activeCompanyId = data.activeCompanyId ?? companyId;
        const gameStore = useGameStore();
        await gameStore.fetchGameState();
        await this.fetchCompanies();
        await useOfficesStore().fetchOffices();
        await useEmployeesStore().fetchEmployees();
        return data;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      }
    },

    async renameCompany(companyId, name) {
      this.error = null;
      try {
        const { data } = await api.patch(`/companies/${companyId}/rename`, { name });
        const c = this.companies.find((x) => x.id === companyId);
        if (c) c.name = data.name ?? name;
        return data;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      }
    },

    async createCompany() {
      this.error = null;
      try {
        const { data } = await api.post('/companies/create');
        if (data.newAccessToken) {
          localStorage.setItem(TOKEN_KEY, data.newAccessToken);
          useAuthStore().initFromStorage();
        }
        this.activeCompanyId = data.company?.id ?? null;
        const gameStore = useGameStore();
        await gameStore.fetchGameState();
        await this.fetchCompanies();
        await useOfficesStore().fetchOffices();
        await useEmployeesStore().fetchEmployees();
        return data;
      } catch (err) {
        this.error = err.response?.data?.error ?? 'Erreur';
        throw err;
      }
    },
  },
});
