import { defineStore } from 'pinia';
import api from '../services/api.js';
import { useGameStore } from './gameStore.js';

export const useProjectsStore = defineStore('projects', {
  state: () => ({
    projects: [],
  }),

  getters: {
    hasProjectInProgress() {
      return this.projects.some((p) => p.status === 'in_progress');
    },
    projectsInProgressCount() {
      return this.projects.filter((p) => p.status === 'in_progress').length;
    },
  },

  actions: {
    async fetchProjects() {
      const { data } = await api.get('/projects');
      this.projects = Array.isArray(data) ? data : [];
      return this.projects;
    },

    async startProject(projectId) {
      await api.post('/projects/start', { projectId });
      await this.fetchProjects();
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
    },

    async cancelProject(projectId) {
      await api.post('/projects/cancel', { projectId });
      await this.fetchProjects();
      const gameStore = useGameStore();
      await gameStore.fetchGameState();
    },
  },
});
