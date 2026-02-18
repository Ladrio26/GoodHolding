import { getDb } from '../lib/getDb.js';
export async function getByOutcome(fastify, outcome) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, outcome, title, description FROM space_events WHERE outcome = ? ORDER BY sort_order ASC, id ASC',
    [outcome]
  );
  return rows ?? [];
}

export async function getById(fastify, eventId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, outcome, title, description FROM space_events WHERE id = ? LIMIT 1',
    [eventId]
  );
  return rows[0] ?? null;
}
