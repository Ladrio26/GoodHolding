/**
 * Whitelist des serveurs - anti-injection.
 * server_id accepté uniquement si présent dans ce fichier.
 * Ne jamais construire dbname depuis input utilisateur.
 */

const SERVERS = {
  s1: {
    name: 'Serveur Beta',
    db: {
      host: process.env.MYSQL_HOST || 'mysql',
      name: process.env.MYSQL_DATABASE || 'goodholding',
      user: process.env.MYSQL_USER || 'root',
      pass: process.env.MYSQL_PASSWORD || 'root',
    },
    status: 'online', // online | maintenance | offline
  },
  // s2 : ajouter après création de la DB holding_s2 et user dédié
  // s2: {
  //   name: 'Serveur 2 (Speed)',
  //   db: {
  //     host: process.env.MYSQL_HOST_S2 || process.env.MYSQL_HOST || 'mysql',
  //     name: process.env.MYSQL_DATABASE_S2 || 'holding_s2',
  //     user: process.env.MYSQL_USER_S2 || 'root',
  //     pass: process.env.MYSQL_PASSWORD_S2 || process.env.MYSQL_PASSWORD || 'root',
  //   },
  //   status: 'online',
  // },
};

export default SERVERS;

/** Retourne les serveurs avec id, name, status uniquement (pour l'API publique) - config uniquement. */
export function getServersList() {
  return Object.entries(SERVERS).map(([id, s]) => ({
    id,
    name: s.name,
    status: s.status,
  }));
}

/** Retourne la liste fusionnée config + platform_servers (async). */
export async function getServersListAsync() {
  const list = [...getServersList()];
  try {
    const { getMasterPool } = await import('../lib/MasterDb.js');
    const [rows] = await (await getMasterPool()).execute(
      'SELECT server_id, name, status FROM platform_servers'
    );
    for (const r of rows || []) {
      if (!(r.server_id in SERVERS)) {
        list.push({
          id: r.server_id,
          name: r.name,
          status: r.status ?? 'online',
        });
      }
    }
  } catch {
    // ignore
  }
  return list;
}

/** Vérifie que serverId est dans la whitelist */
export function isServerIdValid(serverId) {
  return typeof serverId === 'string' && serverId in SERVERS;
}

/** Retourne la config complète d'un serveur */
export function getServerConfig(serverId) {
  return isServerIdValid(serverId) ? SERVERS[serverId] : null;
}
