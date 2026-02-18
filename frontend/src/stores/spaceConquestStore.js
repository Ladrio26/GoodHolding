import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '../services/api.js';

export const useSpaceConquestStore = defineStore('spaceConquest', () => {
  const summary = ref(null);
  const missionHistory = ref([]);
  const loading = ref(false);
  const error = ref('');

  const unlocked = computed(() => summary.value?.unlocked ?? false);
  const level = computed(() => summary.value?.level ?? 0);
  const maxDurationHours = computed(() => summary.value?.maxDurationHours ?? 1);
  const rockets = computed(() => summary.value?.rockets ?? []);
  const rocketCount = computed(() => summary.value?.rocketCount ?? rockets.value.length);
  const rocketCountMax = computed(() => summary.value?.rocketCountMax ?? 1);
  const astronautsAlive = computed(() => summary.value?.astronautsAlive ?? 0);
  const astronautsAvailable = computed(() => summary.value?.astronautsAvailable ?? 0);
  const astronauts = computed(() => summary.value?.astronauts ?? []);
  const activeMissions = computed(() => summary.value?.activeMissions ?? []);
  /** Nombre de fusées à quai (disponibles, pas en mission). */
  const rocketsAtDockCount = computed(() =>
    rockets.value.filter((r) => r.status === 'available').length
  );
  /** Fusées sélectionnables pour une mission : disponibles et niveau 1 à 10. */
  const availableRockets = computed(() =>
    rockets.value.filter(
      (r) =>
        r.status === 'available' &&
        (r.upgradeLevel ?? 0) >= 1 &&
        (r.upgradeLevel ?? 0) <= 10
    )
  );
  const zones = computed(() => summary.value?.zones ?? []);
  const shop = computed(() => summary.value?.shop ?? { refreshAt: 0, costMultiplier: 1, offerCostPerSlot: 10000, offers: [] });

  async function fetchSummary() {
    loading.value = true;
    error.value = '';
    try {
      const { data } = await api.get('/space-conquest/summary');
      summary.value = data;
      return data;
    } catch (err) {
      const msg = err.response?.data?.error ?? 'Erreur';
      error.value = msg;
      summary.value = { unlocked: false };
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function fetchMissionHistory() {
    try {
      const { data } = await api.get('/space-conquest/missions/history?limit=50');
      missionHistory.value = data;
      return data;
    } catch (err) {
      throw err;
    }
  }

  async function buildRocket() {
    const { data } = await api.post('/space-conquest/rockets/build');
    await fetchSummary();
    return data;
  }

  async function renameRocket(rocketId, name) {
    const { data } = await api.post('/space-conquest/rockets/rename', { rocketId, name });
    await fetchSummary();
    return data;
  }

  async function deleteRocket(rocketId) {
    const { data } = await api.post('/space-conquest/rockets/delete', { rocketId });
    await fetchSummary();
    return data;
  }

  async function upgradeRocket(rocketId) {
    const { data } = await api.post('/space-conquest/rockets/upgrade', { rocketId });
    await fetchSummary();
    return data;
  }

  async function getUpgradePreview() {
    const { data } = await api.get('/space-conquest/rockets/upgrade-preview');
    return data;
  }

  async function hireAstronaut() {
    const { data } = await api.post('/space-conquest/astronauts/hire');
    await fetchSummary();
    return data;
  }

  async function getHirePreview() {
    const { data } = await api.get('/space-conquest/astronauts/hire-preview');
    return data;
  }

  async function launchMission(rocketId, durationHours, astronautIds, zoneId = null) {
    const body = { rocketId, durationHours, astronautIds };
    if (zoneId) body.zoneId = zoneId;
    const { data } = await api.post('/space-conquest/missions/launch', body);
    await fetchSummary();
    return data;
  }

  async function cancelMission(missionId) {
    const { data } = await api.post('/space-conquest/missions/cancel', { missionId });
    await fetchSummary();
    return data;
  }

  async function getLaunchPreview(durationHours = 1, astronauts = 1, rocketId = null, zoneId = null, astronautIds = null) {
    const params = { durationHours };
    if (rocketId != null && rocketId !== '') params.rocketId = rocketId;
    if (zoneId) params.zoneId = zoneId;
    if (astronautIds?.length) params.astronautIds = astronautIds.join(',');
    else if (astronauts >= 1) params.astronauts = astronauts;
    const { data } = await api.get('/space-conquest/missions/launch-preview', { params });
    return data;
  }

  async function buyShopOffer(offerIndex) {
    const { data } = await api.post('/space-conquest/shop/buy', { offerIndex });
    await fetchSummary();
    return data;
  }

  return {
    summary,
    missionHistory,
    loading,
    error,
    unlocked,
    level,
    maxDurationHours,
    rockets,
    rocketCount,
    rocketCountMax,
    astronautsAlive,
    astronautsAvailable,
    astronauts,
    activeMissions,
    rocketsAtDockCount,
    availableRockets,
    zones,
    shop,
    fetchSummary,
    fetchMissionHistory,
    buildRocket,
    renameRocket,
    deleteRocket,
    upgradeRocket,
    getUpgradePreview,
    hireAstronaut,
    getHirePreview,
    launchMission,
    cancelMission,
    getLaunchPreview,
    buyShopOffer,
  };
});
