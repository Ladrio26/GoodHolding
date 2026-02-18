import 'dotenv/config';
import app from './app.js';
import env from './config/env.js';
import { initDb } from './database/initDb.js';
import { seedEmployees } from './database/seedEmployees.js';
import { seedProjects } from './database/seedProjects.js';
import { seedTalents } from './database/seedTalents.js';
import { seedTalentTree } from './database/seedTalentTree.js';
import { seedMilestones } from './database/seedMilestones.js';
import { seedTicketMilestones } from './database/seedTicketMilestones.js';
import { seedAchievements } from './database/seedAchievements.js';
import { seedHoldingUpgrades } from './database/seedHoldingUpgrades.js';
import { seedSpaceEvents } from './database/seedSpaceEvents.js';
import { resolveDueMissions } from './services/missionResolution.service.js';
import { runDaily18hSpawn } from './services/holdingEvent.service.js';
import { resolveDuePvpAttacks } from './services/pvpResolution.service.js';

const MISSION_RESOLUTION_INTERVAL_MS = 60_000;
const PVP_RESOLUTION_INTERVAL_MS = 60_000;
const HOLDING_EVENT_18H_CHECK_MS = 60_000; // toutes les minutes pour détecter 18h Paris

const start = async () => {
  try {
    await app.ready();
    await initDb(app);
    await seedEmployees(app);
    await seedProjects(app);
    await seedSpaceEvents(app);
    await seedTalents(app);
    await seedTalentTree(app);
    await seedMilestones(app);
    await seedTicketMilestones(app);
    await seedAchievements(app);
    await seedHoldingUpgrades(app);
    await app.listen({ port: env.port, host: '0.0.0.0' });
    console.log('Fastify running');

    setInterval(async () => {
      try {
        const resolved = await resolveDueMissions(app);
        if (resolved.length > 0) app.log.info({ count: resolved.length }, 'missions resolved');
      } catch (e) {
        app.log.error(e, 'mission resolution scheduler error');
      }
    }, MISSION_RESOLUTION_INTERVAL_MS);

    setInterval(async () => {
      try {
        await runDaily18hSpawn(app);
      } catch (e) {
        app.log.error(e, 'holding daily 18h spawn error');
      }
    }, HOLDING_EVENT_18H_CHECK_MS);

    setInterval(async () => {
      try {
        const { resolved } = await resolveDuePvpAttacks(app);
        if (resolved.length > 0) app.log.info({ count: resolved.length }, 'pvp attacks resolved');
      } catch (e) {
        app.log.error(e, 'pvp resolution scheduler error');
      }
    }, PVP_RESOLUTION_INTERVAL_MS);
    try {
      await app.mysql.query('SELECT 1');
      console.log('MySQL connected');
    } catch (e) {
      app.log.warn(e, 'MySQL connection check failed');
    }
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
