/**
 * Calcule le cap d'entreprises pour un joueur.
 * Cap = 1 + niveau GAFA (1 par niveau du projet GAFA complété).
 */

import * as projectRepository from '../repositories/project.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import { computeGlobalBonuses } from './bonus.service.js';

export async function getCompanyCap(fastify, userId) {
  const projectBonuses = await projectRepository.getCompletedProjectBonuses(fastify, userId);
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(fastify, userId);
  const globalBonuses = computeGlobalBonuses(projectBonuses, talentTreeBonuses);
  const companyCapBonus = globalBonuses.companyCapBonus ?? 0;
  return 1 + companyCapBonus;
}
