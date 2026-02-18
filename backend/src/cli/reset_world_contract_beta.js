#!/usr/bin/env node
/**
 * Supprime le contrat mondial actif et crée un nouveau contrat qui commence
 * à la prochaine 20h heure de Paris (aujourd'hui si avant 20h, sinon demain).
 * Usage: node src/cli/reset_world_contract_beta.js [server_id]
 */
import { getPoolForServer } from '../lib/DbFactory.js';
import { pickWeightedReward, rewardToSnapshotText, WORLD_CONTRACT_REWARD_POOL } from '../config/worldContractRewards.js';

const SERVER_ID = process.argv[2] || 's1';
const CONTRACT_DURATION_MS = 48 * 3600 * 1000;
const CONTRACT_NAMES = [
  'Projet Hyperloop Continental',
  'Alliance Luni-Solaire',
  'Réseau Orbital Global',
  'Mission Mars One',
  'Station Lagrange Alpha',
];

/** Prochaine 20:00 Europe/Paris en timestamp ms (UTC). */
function getNext20hParisMs() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const get = (t) => parseInt(parts.find((p) => p.type === t).value, 10);
  let y = get('year');
  let m = get('month');
  let d = get('day');
  const hour = get('hour');
  const min = get('minute');

  if (hour > 20 || (hour === 20 && min >= 0)) {
    d += 1;
    const lastDay = new Date(y, m, 0).getDate();
    if (d > lastDay) {
      d = 1;
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  let startMs = Date.UTC(y, m - 1, d, 19, 0, 0);
  const check = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(startMs));
  if (check.startsWith('21')) startMs = Date.UTC(y, m - 1, d, 18, 0, 0);
  return startMs;
}

async function main() {
  console.log(`[reset_world_contract] Connexion au serveur "${SERVER_ID}"...`);
  const pool = await getPoolForServer(SERVER_ID);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [activeRows] = await conn.execute(
      "SELECT id, name FROM world_contracts WHERE status = 'active' LIMIT 1"
    );
    const active = activeRows?.[0];

    if (active) {
      await conn.execute('DELETE FROM world_contract_bids WHERE contract_id = ?', [active.id]);
      await conn.execute('DELETE FROM world_contract_results WHERE contract_id = ?', [active.id]);
      await conn.execute('DELETE FROM world_contracts WHERE id = ?', [active.id]);
      console.log(`[reset_world_contract] Contrat actif supprimé (id=${active.id}, "${active.name}").`);
    } else {
      console.log('[reset_world_contract] Aucun contrat actif.');
    }

    const startAt = getNext20hParisMs();
    const endAt = startAt + CONTRACT_DURATION_MS;
    const name = CONTRACT_NAMES[Math.abs(Math.floor(startAt / 1000)) % CONTRACT_NAMES.length];
    const reward = pickWeightedReward(WORLD_CONTRACT_REWARD_POOL);
    const rewardTextSnapshot = rewardToSnapshotText(reward);

    await conn.execute(
      `INSERT INTO world_contracts (name, reward_type, reward_value, reward_text_snapshot, start_at, end_at, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [name, reward.type, reward.value, rewardTextSnapshot, startAt, endAt]
    );

    const startParis = new Date(startAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' });
    const endParis = new Date(endAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' });
    console.log(`[reset_world_contract] Nouveau contrat créé : "${name}"`);
    console.log(`[reset_world_contract] Début (Paris) : ${startParis}`);
    console.log(`[reset_world_contract] Fin (Paris)   : ${endParis}`);

    await conn.commit();
    console.log('[reset_world_contract] Terminé.');
  } catch (e) {
    await conn.rollback();
    console.error('[reset_world_contract] Erreur:', e.message);
    process.exit(1);
  } finally {
    conn.release();
    await pool.end();
  }
}

main();
