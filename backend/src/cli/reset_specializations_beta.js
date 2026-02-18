#!/usr/bin/env node
/**
 * Reset l'arbre de spécialisation pour tous les joueurs d'un serveur (ex. Beta = s1).
 * Remet à zéro les talents achetés et rend les points de talents aux joueurs.
 * Usage: node src/cli/reset_specializations_beta.js [server_id]
 * Exemple: node src/cli/reset_specializations_beta.js s1
 */
import { getPoolForServer } from '../lib/DbFactory.js';

const SERVER_ID = process.argv[2] || 's1';

async function main() {
  console.log(`[reset_specializations] Connexion au serveur "${SERVER_ID}"...`);
  const pool = await getPoolForServer(SERVER_ID);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [countRows] = await connection.execute(
      'SELECT user_id, COUNT(*) AS spent FROM company_talent_nodes GROUP BY user_id'
    );
    const totalNodes = (countRows || []).reduce((acc, r) => acc + r.spent, 0);
    const affectedPlayers = (countRows || []).length;

    if (affectedPlayers === 0) {
      console.log('[reset_specializations] Aucun talent acheté sur ce serveur. Rien à faire.');
      await connection.rollback();
      return;
    }

    console.log(`[reset_specializations] ${affectedPlayers} joueur(s), ${totalNodes} talent(s) à rembourser.`);

    await connection.execute(
      `UPDATE companies c
       INNER JOIN (SELECT user_id, COUNT(*) AS spent FROM company_talent_nodes GROUP BY user_id) r ON c.user_id = r.user_id
       SET c.talent_points = COALESCE(c.talent_points, 0) + r.spent`
    );

    const [del] = await connection.execute('DELETE FROM company_talent_nodes');
    console.log(`[reset_specializations] ${del.affectedRows} ligne(s) supprimée(s) dans company_talent_nodes.`);

    await connection.commit();
    console.log('[reset_specializations] Terminé. Points de talents rendus, arbre réinitialisé.');
  } catch (e) {
    await connection.rollback();
    console.error('[reset_specializations] Erreur:', e.message);
    process.exit(1);
  } finally {
    connection.release();
    await pool.end();
  }
}

main();
