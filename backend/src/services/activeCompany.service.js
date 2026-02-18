import * as companiesOwnedRepository from '../repositories/companiesOwned.repository.js';

/**
 * Retourne l'entreprise active du joueur : celle dans le JWT si valide, sinon la première.
 */
export async function getActiveCompany(fastify, userId, activeCompanyIdFromPayload = null) {
  const list = await companiesOwnedRepository.getByUserId(fastify, userId);
  if (!list.length) return { companyId: null, company: null };
  if (activeCompanyIdFromPayload) {
    const company = list.find((c) => Number(c.id) === Number(activeCompanyIdFromPayload));
    if (company) return { companyId: company.id, company };
  }
  const first = list[0];
  return { companyId: first.id, company: first };
}
