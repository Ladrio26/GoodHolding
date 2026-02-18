import * as companyRepository from '../repositories/company.repository.js';
import * as companiesOwnedRepository from '../repositories/companiesOwned.repository.js';
import { getActiveCompany } from '../services/activeCompany.service.js';
import { getCompanyCap } from '../services/companyCap.service.js';
import { getRentabilityUpdatesForNewCompany } from '../services/rentability.service.js';

export async function list(request, reply) {
  const { userId, activeCompanyId } = request.user ?? {};

  const resources = await companyRepository.getCompanyByUserId(request, userId);
  if (!resources) return reply.status(404).send({ error: 'company not found' });

  const companies = await companiesOwnedRepository.getByUserId(request, userId);
  const { companyId: resolvedActiveId } = await getActiveCompany(
    request,
    userId,
    activeCompanyId
  );

  const companyCap = await getCompanyCap(request, userId);

  return reply.send({
    companies: companies.map((c) => ({
      id: c.id,
      name: c.name,
      profitability_multiplier: c.profitability_multiplier,
      created_at: c.created_at,
    })),
    activeCompanyId: resolvedActiveId,
    companyCap,
    canCreateMore: companies.length < companyCap,
  });
}

export async function create(request, reply) {
  const { userId } = request.user;

  const resources = await companyRepository.getCompanyByUserId(request, userId);
  if (!resources) return reply.status(404).send({ error: 'company not found' });

  const companies = await companiesOwnedRepository.getByUserId(request, userId);
  const companyCap = await getCompanyCap(request, userId);
  if (companies.length >= companyCap) {
    return reply.status(400).send({ error: 'max_companies_reached' });
  }

  // Création gratuite et instantanée, sans déduction de ressources
  const name = `Entreprise ${companies.length + 1}`;
  const newId = await companiesOwnedRepository.create(
    request,
    userId,
    name,
    0.7
  );

  // Mise à jour des rentabilités des entreprises existantes
  const updates = getRentabilityUpdatesForNewCompany(companies);
  for (const u of updates) {
    await companiesOwnedRepository.updateProfitability(
      request,
      u.id,
      u.profitability_multiplier
    );
  }

  const payload = {
    userId: request.user.userId,
    email: request.user.email,
    pseudo: request.user.pseudo,
    activeCompanyId: newId,
    serverId: request.user.serverId,
    serverSig: request.user.serverSig,
  };
  return reply.send({
    company: {
      id: newId,
      name,
      profitability_multiplier: 0.7,
    },
    newAccessToken: request.server.jwt.sign(payload, { expiresIn: '3h' }),
  });
}

export async function rename(request, reply) {
  const { userId } = request.user;
  const companyId = Number(request.params?.companyId ?? 0);
  const { name } = request.body ?? {};

  if (!companyId) return reply.status(400).send({ error: 'company_id_required' });
  if (typeof name !== 'string' || !name.trim()) {
    return reply.status(400).send({ error: 'name_required' });
  }

  const updated = await companiesOwnedRepository.updateName(
    request,
    companyId,
    userId,
    name
  );
  if (!updated) return reply.status(404).send({ error: 'company_not_found' });

  return reply.send({ name: String(name).trim().slice(0, 100) || 'Entreprise' });
}

export async function switchCompany(request, reply) {
  const { userId } = request.user;
  const { companyId } = request.body ?? {};

  const id = Number(companyId);
  if (!id) return reply.status(400).send({ error: 'company_id_required' });

  const company = await companiesOwnedRepository.getByIdAndUserId(request, id, userId);
  if (!company) return reply.status(404).send({ error: 'company_not_found' });

  const payload = {
    userId: request.user.userId,
    email: request.user.email,
    pseudo: request.user.pseudo,
    activeCompanyId: id,
    serverId: request.user.serverId,
    serverSig: request.user.serverSig,
  };
  const newToken = request.server.jwt.sign(payload, { expiresIn: '3h' });

  return reply.send({
    activeCompanyId: id,
    newAccessToken: newToken,
  });
}
