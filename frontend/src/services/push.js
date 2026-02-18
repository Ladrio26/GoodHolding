import api from './api.js';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return reg;
}

export async function getVapidPublicKey() {
  const { data } = await api.get('/notifications/vapidPublicKey');
  return data?.publicKey || null;
}

export async function subscribeUser() {
  if (!('Notification' in window) || !('PushManager' in window)) {
    throw new Error('Notifications non supportées');
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Permission refusée');
  }
  const publicKey = await getVapidPublicKey();
  if (!publicKey) {
    throw new Error('Clé VAPID non disponible');
  }
  let reg = await navigator.serviceWorker.getRegistration();
  if (!reg) {
    reg = await registerServiceWorker();
  }
  if (!reg) {
    throw new Error('Service Worker non enregistré');
  }
  const subscription = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  });
  const subJson = subscription.toJSON();
  await api.post('/notifications/subscribe', {
    endpoint: subJson.endpoint,
    keys: subJson.keys,
  });
  return { ok: true };
}

export async function unsubscribeUser() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return { ok: true };
  const subscription = await reg.pushManager.getSubscription();
  if (subscription) {
    await api.post('/notifications/unsubscribe', {
      endpoint: subscription.endpoint,
    });
    await subscription.unsubscribe();
  }
  return { ok: true };
}

export async function getSubscriptionStatus() {
  const browserPermission = Notification.permission;
  let hasSubscription = false;
  try {
    const { data } = await api.get('/notifications/status');
    hasSubscription = (data?.subscriptionsCount ?? 0) > 0;
  } catch {
    hasSubscription = false;
  }
  const swRegistration = await navigator.serviceWorker.getRegistration();
  const pushSubscription = swRegistration
    ? await swRegistration.pushManager.getSubscription()
    : null;
  const enabled = hasSubscription && !!pushSubscription && browserPermission === 'granted';
  return {
    permission: browserPermission,
    subscriptionsCount: hasSubscription ? 1 : 0,
    enabled,
    supported: 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator,
  };
}
