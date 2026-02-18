/**
 * Lance initDb + tous les seeds puis quitte (sans Fastify, connexion mysql2 directe).
 * Usage : node src/runInit.js
 * En Docker : docker compose run --rm backend node src/runInit.js
 */
import 'dotenv/config';
import mysql from 'mysql2/promise';
import { initDb } from './database/initDb.js';
import { seedEmployees } from './database/seedEmployees.js';
import { seedProjects } from './database/seedProjects.js';
import { seedTalents } from './database/seedTalents.js';
import { seedTalentTree } from './database/seedTalentTree.js';
import { seedMilestones } from './database/seedMilestones.js';
import { seedTicketMilestones } from './database/seedTicketMilestones.js';
import { seedAchievements } from './database/seedAchievements.js';
import { seedHoldingUpgrades } from './database/seedHoldingUpgrades.js';

const host = process.env.MYSQL_HOST || 'host.docker.internal';
const user = process.env.MYSQL_USER || 'root';
const password = process.env.MYSQL_PASSWORD || 'root';
const database = process.env.MYSQL_DATABASE || 'goodholding';

async function run() {
  let pool;
  try {
    pool = mysql.createPool({ host, user, password, database });
    const query = (sql, params) => pool.query(sql, params || []);
    const fakeFastify = {
      mysql: { query },
      log: { info: (...args) => console.log(...args) },
    };

    console.log('Init DB...');
    await initDb(fakeFastify);
    console.log('Seed employees...');
    await seedEmployees(fakeFastify);
    console.log('Seed projects...');
    await seedProjects(fakeFastify);
    console.log('Seed talents...');
    await seedTalents(fakeFastify);
    console.log('Seed talent tree...');
    await seedTalentTree(fakeFastify);
    console.log('Seed milestones...');
    await seedMilestones(fakeFastify);
    console.log('Seed ticket milestones...');
    await seedTicketMilestones(fakeFastify);
    console.log('Seed achievements...');
    await seedAchievements(fakeFastify);
    console.log('Seed holding upgrades...');
    await seedHoldingUpgrades(fakeFastify);
    console.log('Init + seeds OK.');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  } finally {
    if (pool) await pool.end();
  }
}

run();
