import { createRouter, createWebHistory } from 'vue-router';
import Home from '../pages/Home.vue';
import Employees from '../pages/Employees.vue';
import Projects from '../pages/Projects.vue';
import TalentTree from '../pages/TalentTree.vue';
import Holding from '../pages/Holding.vue';
import HoldingCompany from '../pages/HoldingCompany.vue';
import HoldingEvent from '../pages/HoldingEvent.vue';
import Market from '../pages/Market.vue';
import Bureau from '../pages/Bureau.vue';
import Chat from '../pages/Chat.vue';
import ChatHolding from '../pages/ChatHolding.vue';
import News from '../pages/News.vue';
import Tuto from '../pages/Tuto.vue';
import Login from '../pages/Login.vue';
import Register from '../pages/Register.vue';
import { useAuthStore } from '../stores/authStore.js';

const routes = [
  { path: '/tuto', name: 'Tuto', component: Tuto, meta: { public: true } },
  { path: '/login', name: 'Login', component: Login, meta: { public: true } },
  { path: '/register', name: 'Register', component: Register, meta: { public: true } },
  { path: '/', name: 'Home', component: Home },
  { path: '/employees', name: 'Employees', component: Employees },
  { path: '/projects', name: 'Projects', component: Projects },
  { path: '/specializations', name: 'Specializations', component: TalentTree },
  { path: '/holding', name: 'Holding', component: Holding },
  { path: '/holding-admin', name: 'HoldingAdmin', component: () => import('@/pages/HoldingAdmin.vue') },
  { path: '/holding-company', name: 'HoldingCompany', component: HoldingCompany },
  { path: '/holding-event', name: 'HoldingEvent', component: HoldingEvent },
  { path: '/market', name: 'Market', component: Market },
  { path: '/bureau', name: 'Bureau', component: Bureau },
  { path: '/wheel', name: 'Wheel', component: () => import('@/pages/Wheel.vue') },
  { path: '/achievements', name: 'Achievements', component: () => import('@/pages/Achievements.vue') },
  { path: '/ranking', name: 'Ranking', component: () => import('@/pages/Ranking.vue') },
  { path: '/chat', name: 'Chat', component: Chat },
  { path: '/chat-holding', name: 'ChatHolding', component: ChatHolding },
  { path: '/news', name: 'News', component: News, meta: { public: true } },
  { path: '/space-conquest', name: 'SpaceConquest', component: () => import('../pages/SpaceConquest.vue') },
  { path: '/world-contract', name: 'WorldContract', component: () => import('../pages/WorldContract.vue') },
  { path: '/donations', name: 'Donations', component: () => import('../pages/Donations.vue') },
  { path: '/operations', name: 'Operations', component: () => import('../pages/Operations.vue') },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore();
  authStore.initFromStorage();
  if (to.meta.public) {
    next();
    return;
  }
  if (!authStore.token) {
    next({ name: 'Login' });
    return;
  }
  next();
});

export default router;
