import { defineStore } from 'pinia';
import api from '../services/api.js';

export const useHoldingStore = defineStore('holding', {
  state: () => ({
    holding: null,
    members: [],
    event: null,
    upgrades: [],
    loading: false,
    error: null,
    ranking: [],
    myJoinRequests: [],
    permissions: null,
    can_access_admin: false,
    roles: [],
  }),

  getters: {
    canManageJoinRequests: (state) =>
      state.permissions?.can_manage_join_requests === true,
    canBuyUpgrades: (state) =>
      state.permissions?.can_buy_upgrades === true,
    canExcludeMember: (state) =>
      state.permissions?.can_exclude_member === true,
    canChangeRoles: (state) =>
      state.permissions?.can_change_roles === true,
    canCreateRoles: (state) =>
      state.permissions?.can_create_roles === true,
    isOwner: (state) =>
      state.permissions?.is_owner === true,
  },

  actions: {
    async fetchMyHolding() {
      this.loading = true;
      this.error = null;
      try {
        const { data } = await api.get('/holding/me');
        const myRole = data.my_role ?? data.holding?.my_role ?? data.holding?.role ?? null;
        this.holding = data.holding
          ? { ...data.holding, my_role: myRole }
          : null;
        this.members = data.members ?? [];
        let event = data.event ?? null;
        const until = event?.visibleUntilMs ?? event?.visible_until_ms;
        if (event && until != null && Date.now() > until) {
          event = null;
        }
        this.event = event;
        this.permissions = data.permissions ?? null;
        this.can_access_admin = data.can_access_admin === true;
        return this.holding;
      } catch (err) {
        this.holding = null;
        this.members = [];
        this.event = null;
        this.permissions = null;
        this.can_access_admin = false;
        if (err.response?.status !== 404) {
          this.error = err.response?.data?.error ?? 'Erreur';
          throw err;
        }
        return null;
      } finally {
        this.loading = false;
      }
    },

    async createHolding(name) {
      await api.post('/holding/create', { name });
      await this.fetchMyHolding();
      this.error = null;
    },

    async joinHolding(id) {
      const payload = {};
      if (typeof id === 'number') {
        payload.holdingId = id;
      } else {
        payload.holdingName = id?.trim?.() ?? id;
      }
      await api.post('/holding/join', payload);
      await this.fetchMyHolding();
      this.error = null;
    },

    async leaveHolding() {
      await api.post('/holding/leave');
      this.holding = null;
      this.members = [];
      this.upgrades = [];
      this.error = null;
    },

    async renameHolding(name) {
      const { data } = await api.post('/holding/rename', { name: name?.trim?.() ?? name });
      if (data.holding && this.holding) {
        this.holding = { ...this.holding, ...data.holding, my_role: this.holding.my_role ?? data.holding.role };
      }
      return data;
    },

    async setContribution(percent) {
      const { data } = await api.post('/holding/contribution', { percent });
      if (this.holding) {
        this.holding.contribution_percent = data.contributionPercent ?? percent;
      }
    },

    async fetchUpgrades() {
      const { data } = await api.get('/holding/upgrades');
      this.upgrades = Array.isArray(data) ? data : [];
      return this.upgrades;
    },

    async buyUpgrade(id) {
      await api.post('/holding/upgrades/buy', { upgradeId: id });
      await this.fetchUpgrades();
      await this.fetchMyHolding();
    },

    async setMemberRole(targetUserId, role) {
      const { data } = await api.post('/holding/members/set-role', {
        targetUserId,
        role,
      });
      this.members = data.members ?? this.members;
    },

    async setMemberRoleId(targetUserId, roleId) {
      const { data } = await api.put(`/holding/members/${targetUserId}/role`, {
        roleId,
      });
      this.members = data.members ?? this.members;
    },

    async excludeMember(targetUserId) {
      const { data } = await api.post(`/holding/members/${targetUserId}/exclude`);
      this.members = data.members ?? this.members;
    },

    async fetchRoles() {
      const { data } = await api.get('/holding/roles');
      this.roles = data?.roles ?? [];
      return this.roles;
    },

    async createRole(payload) {
      const { data } = await api.post('/holding/roles', payload);
      await this.fetchRoles();
      return data?.role;
    },

    async updateRole(roleId, payload) {
      const { data } = await api.put(`/holding/roles/${roleId}`, payload);
      await this.fetchRoles();
      return data?.role;
    },

    async deleteRole(roleId) {
      await api.delete(`/holding/roles/${roleId}`);
      await this.fetchRoles();
    },

    async fetchHoldingRanking() {
      try {
        const { data } = await api.get('/holding/ranking');
        this.ranking = data?.ranking ?? [];
        return this.ranking;
      } catch (err) {
        // on ne casse pas la page si le classement échoue
        return [];
      }
    },

    async fetchEvent() {
      const { data } = await api.get('/holding/event');
      this.event = data?.event ?? null;
      return this.event;
    },

    async contributeToEvent(euros = 0, skill = 0, reputation = 0) {
      const { data } = await api.post('/holding/event/contribute', {
        euros,
        skill,
        reputation,
      });
      await this.fetchEvent();
      return data;
    },

    async fetchJoinRequests() {
      const { data } = await api.get('/holding/join-requests');
      return data?.requests ?? [];
    },

    async handleJoinRequest(requestId, action) {
      const { data } = await api.post('/holding/join-requests/handle', {
        requestId,
        action,
      });
      return data?.remaining ?? [];
    },

    async fetchMyJoinRequests() {
      try {
        const { data } = await api.get('/holding/join-requests/me');
        this.myJoinRequests = data?.requests ?? [];
        return this.myJoinRequests;
      } catch {
        this.myJoinRequests = [];
        return [];
      }
    },

    async fetchInfrastructures() {
      const { data } = await api.get('/holding/infrastructures');
      return data?.infrastructures ?? [];
    },

    async buyInfrastructure(keyName) {
      const { data } = await api.post('/holding/infrastructures/buy', { keyName });
      return data;
    },

    async fetchHoldingEmployees() {
      const { data } = await api.get('/holding/company/employees');
      return data;
    },

    async hireHoldingEmployee(employeeTypeId) {
      const { data } = await api.post('/holding/company/employees/hire', {
        employeeTypeId,
      });
      return data;
    },

    async fetchHoldingProjects() {
      const { data } = await api.get('/holding/company/projects');
      return data;
    },

    async startHoldingProject(projectId) {
      const { data } = await api.post('/holding/company/projects/start', {
        projectId,
      });
      return data;
    },

    async completeHoldingProject(projectId) {
      const { data } = await api.post('/holding/company/projects/complete', {
        projectId,
      });
      return data;
    },

    async cancelHoldingProject() {
      const { data } = await api.post('/holding/company/projects/cancel');
      return data;
    },

    async fetchHoldingOffices() {
      const { data } = await api.get('/holding/company/offices');
      return data;
    },

    async buyHoldingOffice(officeKey) {
      const { data } = await api.post('/holding/company/offices/buy', {
        officeKey,
      });
      return data;
    },

    async fetchHoldingShares() {
      const { data } = await api.get('/holding/shares');
      return data;
    },
  },
});