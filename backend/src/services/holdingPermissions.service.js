/**
 * Permissions holding : propriétaire a tout ; les autres selon leur rôle.
 */

import * as holdingRoleRepository from '../repositories/holdingRole.repository.js';

/**
 * @param {object} member - { user_id, role_id } (role_id null = owner)
 * @param {number} ownerUserId
 * @param {object|null} role - row holding_roles ou null
 * @returns {{ can_manage_join_requests, can_buy_upgrades, can_exclude_member, can_change_roles, can_create_roles, is_owner }}
 */
export function getPermissionsFromMemberAndRole(member, ownerUserId, role) {
  const isOwner = Number(member?.user_id) === Number(ownerUserId);
  if (isOwner) {
    return {
      can_manage_join_requests: true,
      can_buy_upgrades: true,
      can_exclude_member: true,
      can_change_roles: true,
      can_create_roles: true,
      is_owner: true,
    };
  }
  const r = role ?? {};
  return {
    can_manage_join_requests: !!r.can_manage_join_requests,
    can_buy_upgrades: !!r.can_buy_upgrades,
    can_exclude_member: !!r.can_exclude_member,
    can_change_roles: !!r.can_change_roles,
    can_create_roles: !!r.can_create_roles,
    is_owner: false,
  };
}

/**
 * Charge le membre + son rôle et retourne les permissions.
 * @param {object} fastify
 * @param {number} holdingId
 * @param {number} userId
 * @param {object} holding - { owner_user_id }
 * @param {object[]} members - liste avec user_id, role_id
 * @param {object[]} roles - liste holding_roles pour cette holding
 */
export function getPermissionsForUser(fastify, holdingId, userId, holding, members, roles) {
  const member = (members ?? []).find((m) => Number(m.user_id) === Number(userId));
  if (!member) return null;
  const isOwner = Number(holding?.owner_user_id) === Number(userId);
  if (isOwner) {
    return getPermissionsFromMemberAndRole(member, holding.owner_user_id, null);
  }
  const role = (roles ?? []).find((r) => r.id === member.role_id) ?? null;
  return getPermissionsFromMemberAndRole(member, holding.owner_user_id, role);
}

/**
 * Visible si owner ou can_create_roles ou can_change_roles.
 */
export function canAccessAdmin(permissions) {
  if (!permissions) return false;
  return (
    permissions.is_owner ||
    permissions.can_create_roles ||
    permissions.can_change_roles
  );
}
