/**
 * Supprime tous les utilisateurs (et en cascade : companies, employés, objectifs, etc.).
 * Ne touche pas à la config du jeu (types d'employés, projets, objectifs, arbre de talents, holdings…).
 *
 * SÉCURITÉ : exige RESET_PLAYERS_CONFIRM=yes pour exécuter (évite lancement accidentel).
 *
 * Usage :
 *   RESET_PLAYERS_CONFIRM=yes node src/runResetPlayers.js
 *   docker compose run --rm -e RESET_PLAYERS_CONFIRM=yes backend node src/runResetPlayers.js
 */
import 'dotenv/config';
import mysql from 'mysql2/promise';

const host = process.env.MYSQL_HOST || 'host.docker.internal';
const user = process.env.MYSQL_USER || 'root';
const password = process.env.MYSQL_PASSWORD || 'root';
const database = process.env.MYSQL_DATABASE || 'goodholding';

const CONFIRM = process.env.RESET_PLAYERS_CONFIRM === 'yes';

async function run() {
  if (!CONFIRM) {
    console.error(
      'runResetPlayers.js : suppression de TOUS les joueurs désactivée par défaut.\n' +
        'Pour exécuter vraiment, définir la variable d’environnement : RESET_PLAYERS_CONFIRM=yes'
    );
    process.exit(1);
  }

  let pool;
  try {
    pool = mysql.createPool({ host, user, password, database });
    const [result] = await pool.query('DELETE FROM users');
    const deleted = result.affectedRows ?? 0;
    console.log(`Réinitialisation joueurs : ${deleted} utilisateur(s) supprimé(s).`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  } finally {
    if (pool) await pool.end();
  }
}

run();
