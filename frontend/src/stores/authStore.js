import { defineStore } from 'pinia';
import api from '../services/api.js';

const TOKEN_KEY = 'token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const SERVER_ID_KEY = 'server_id';

function parseJwtPayload(token) {
  try {
    const base64 = token.split('.')[1];
    if (!base64) return null;
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

const BANNED_KEY = 'user_banned';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY),
    userEmail: null,
    userId: null,
    userPseudo: null,
    userBanned: false,
  }),

  getters: {
    isAuthenticated: (state) => !!state.token,
  },

  actions: {
    initFromStorage() {
      this.userBanned = !!localStorage.getItem(BANNED_KEY);
      this.token = localStorage.getItem(TOKEN_KEY);
      if (this.token) {
        const payload = parseJwtPayload(this.token);
        this.userEmail = payload?.email ?? null;
        this.userId = payload?.userId ?? null;
        this.userPseudo = payload?.pseudo ?? null;
        if (payload?.serverId && !localStorage.getItem(SERVER_ID_KEY)) {
          localStorage.setItem(SERVER_ID_KEY, payload.serverId);
        }
      } else {
        this.userEmail = null;
        this.userId = null;
        this.userPseudo = null;
      }
    },

    async login(pseudo, password, serverId) {
      if (!serverId) throw new Error('server_id required');
      const { data } = await api.post('/auth/login', {
        pseudo: pseudo?.trim?.() ?? pseudo,
        password,
        server_id: serverId,
      });
      this.token = data.accessToken;
      const payload = parseJwtPayload(data.accessToken);
      this.userEmail = payload?.email ?? null;
      this.userId = payload?.userId ?? null;
      this.userPseudo = payload?.pseudo ?? null;
      localStorage.setItem(TOKEN_KEY, data.accessToken);
      if (data.refreshToken) {
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
        localStorage.setItem(SERVER_ID_KEY, serverId);
      }
    },

    async register(email, password, pseudo, serverId) {
      if (!serverId) throw new Error('server_id required');
      const { data } = await api.post('/auth/register', {
        email,
        password,
        pseudo: pseudo ? String(pseudo).trim() : '',
        server_id: serverId,
      });
      this.token = data.accessToken;
      this.userEmail = email;
      const payload = parseJwtPayload(data.accessToken);
      this.userId = payload?.userId ?? null;
      this.userPseudo = payload?.pseudo ?? null;
      localStorage.setItem(TOKEN_KEY, data.accessToken);
      if (data.refreshToken) {
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
        localStorage.setItem(SERVER_ID_KEY, serverId);
      }
    },

    setPseudo(pseudo) {
      this.userPseudo = pseudo ? String(pseudo).trim() : null;
    },

    logout() {
      this.token = null;
      this.userEmail = null;
      this.userId = null;
      this.userPseudo = null;
      this.userBanned = false;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(SERVER_ID_KEY);
      localStorage.removeItem(BANNED_KEY);
    },

    /** Appelé quand l'API retourne 403 account_banned : déconnecte mais affiche le bandeau banni */
    handleBanned() {
      this.token = null;
      this.userEmail = null;
      this.userId = null;
      this.userPseudo = null;
      this.userBanned = true;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(SERVER_ID_KEY);
      localStorage.setItem(BANNED_KEY, '1');
    },

    setBanned(banned) {
      this.userBanned = !!banned;
      if (banned) localStorage.setItem(BANNED_KEY, '1');
      else localStorage.removeItem(BANNED_KEY);
    },

    clearBanned() {
      this.userBanned = false;
      localStorage.removeItem(BANNED_KEY);
    },
  },
});
