/**
 * Script one-off : affiche la production holding et la part d'un utilisateur.
 * Usage: node scripts/checkHoldingShare.js <holdingId> <userId>
 */
import app from '../src/app.js';
import { initDb } from '../src/database/initDb.js';
import {
  computeHoldingProduction,
  getHoldingShareForUser,
} from '../src/services/holdingProduction.service.js';

const holdingId = parseInt(process.argv[2], 10) || 1;
const userId = parseInt(process.argv[3], 10) || 18;

const run = async () => {
  await app.ready();
  await initDb(app);
  const prod = await computeHoldingProduction(app, holdingId);
  const share = await getHoldingShareForUser(app, holdingId, userId);
  console.log('--- Production totale holding ---');
  console.log('totalEurosPerSec:', prod.totalEurosPerSec);
  console.log('totalSkillPerSec:', prod.totalSkillPerSec);
  console.log('totalReputationPerSec:', prod.totalReputationPerSec);
  console.log('totalInvestmentValue:', prod.totalInvestmentValue);
  console.log('\n--- Part utilisateur (userId=%s) ---', userId);
  console.log('sharePercent:', share.sharePercent);
  console.log('effectivePercent:', share.effectivePercent);
  console.log('eurosPerSec:', share.eurosPerSec);
  console.log('skillPerSec:', share.skillPerSec);
  console.log('reputationPerSec:', share.reputationPerSec);
  console.log('\n--- Par heure ---');
  console.log(
    'euros/h:',
    (share.eurosPerSec ?? 0) * 3600,
    '| skill/h:',
    (share.skillPerSec ?? 0) * 3600,
    '| rep/h:',
    (share.reputationPerSec ?? 0) * 3600
  );
  process.exit(0);
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
