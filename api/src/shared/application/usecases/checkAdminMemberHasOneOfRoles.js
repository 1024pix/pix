import { adminMemberRepository } from '../../../shared/infrastructure/repositories/admin-member.repository.js';

const execute = async function (userId, roles, dependencies = { adminMemberRepository }) {
  const adminMember = await dependencies.adminMemberRepository.get({ userId });
  if (!adminMember?.hasAccessToAdminScope) return false;
  return roles.includes(adminMember.role);
};

export { execute };
