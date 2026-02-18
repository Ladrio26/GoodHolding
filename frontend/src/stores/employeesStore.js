import { defineStore } from 'pinia';
import api from '../services/api.js';
import { useGameStore } from './gameStore.js';

export const useEmployeesStore = defineStore('employees', {
  state: () => ({
    employees: [],
    employeeCap: 20,
    employeeCount: 0,
  }),

  getters: {
    atCap: (state) => state.employeeCount >= state.employeeCap,
  },

  actions: {
    async fetchEmployees() {
      const { data } = await api.get('/employees');
      this.employees = Array.isArray(data?.employees) ? data.employees : (Array.isArray(data) ? data : []);
      this.employeeCap = data?.employeeCap ?? 20;
      this.employeeCount = data?.employeeCount ?? 0;
      return this.employees;
    },

    async hireEmployee(employeeId) {
      await api.post('/employees/hire', { employeeTypeId: employeeId });
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
      await this.fetchEmployees();
    },
  },
});
