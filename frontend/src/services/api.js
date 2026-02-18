import axios from 'axios';

// En passant par le reverse proxy (port 80/443/8080) → même origine /api. Sinon → backend sur :3000
function getApiBase() {
  if (typeof window === 'undefined') return 'http://localhost:3000/api';
  const port = window.location.port || '';
  if (port === '80' || port === '443' || port === '8080' || port === '') return '/api';
  return `http://${window.location.hostname}:3000/api`;
}
const apiBase = getApiBase();

const TOKEN_KEY = 'token';

const api = axios.create({
  baseURL: apiBase,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && String(token).trim()) {
    config.headers.Authorization = `Bearer ${token.trim()}`;
  }
  return config;
});

const REFRESH_TOKEN_KEY = 'refresh_token';
const SERVER_ID_KEY = 'server_id';

let isRefreshing = false;
let failedQueue = [];

function processQueue(err, token = null) {
  failedQueue.forEach((prom) => (err ? prom.reject(err) : prom.resolve(token)));
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => {
    const newToken = response.headers['x-new-access-token'];
    if (newToken && typeof newToken === 'string' && newToken.trim()) {
      localStorage.setItem(TOKEN_KEY, newToken.trim());
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url?.endsWith('/auth/refresh')) {
      const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
      const serverId = localStorage.getItem(SERVER_ID_KEY);
      if (refreshToken && serverId) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          });
        }
        originalRequest._retry = true;
        isRefreshing = true;
        try {
          const { data } = await api.post('/auth/refresh', {
            refresh_token: refreshToken,
            server_id: serverId,
          });
          const newToken = data.accessToken;
          localStorage.setItem(TOKEN_KEY, newToken);
          if (data.refreshToken) {
            localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
          }
          processQueue(null, newToken);
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        } catch (refreshErr) {
          processQueue(refreshErr, null);
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(REFRESH_TOKEN_KEY);
          localStorage.removeItem(SERVER_ID_KEY);
          const event = new CustomEvent('auth:logout');
          window.dispatchEvent(event);
          return Promise.reject(refreshErr);
        } finally {
          isRefreshing = false;
        }
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(REFRESH_TOKEN_KEY);
        localStorage.removeItem(SERVER_ID_KEY);
        const event = new CustomEvent('auth:logout');
        window.dispatchEvent(event);
      }
    }
    if (error.response?.status === 403 && error.response?.data?.error === 'account_banned') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(SERVER_ID_KEY);
      localStorage.setItem('user_banned', '1');
      const event = new CustomEvent('auth:banned');
      window.dispatchEvent(event);
    }
    return Promise.reject(error);
  }
);

export default api;
