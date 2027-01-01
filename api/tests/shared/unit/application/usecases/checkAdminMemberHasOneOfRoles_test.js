import { expect } from 'chai';
import sinon from 'sinon';

import * as useCase from '../../../../../src/shared/application/usecases/checkAdminMemberHasOneOfRoles.js';
import { PIX_ADMIN } from '../../../../../src/shared/constants.js';
import { AdminMember } from '../../../../../src/team/domain/models/AdminMember.js';

const { ROLES } = PIX_ADMIN;

describe('Unit | Application | Use Case | checkAdminMemberHasOneOfRoles', function () {
  const userId = 1234;
  let adminMemberRepository;

  beforeEach(function () {
    adminMemberRepository = { get: sinon.stub() };
  });

  it('resolves true when the admin member has one of the roles, reading it only once', async function () {
    // given
    adminMemberRepository.get.withArgs({ userId }).resolves(new AdminMember({ id: 1, role: ROLES.SUPPORT }));

    // when
    const result = await useCase.execute(userId, [ROLES.SUPER_ADMIN, ROLES.SUPPORT], { adminMemberRepository });

    // then
    expect(result).to.be.true;
    expect(adminMemberRepository.get).to.have.been.calledOnce;
  });

  it('resolves false when the admin member has none of the roles', async function () {
    // given
    adminMemberRepository.get.resolves(new AdminMember({ id: 1, role: ROLES.METIER }));

    // when
    const result = await useCase.execute(userId, [ROLES.SUPER_ADMIN, ROLES.SUPPORT], { adminMemberRepository });

    // then
    expect(result).to.be.false;
  });

  it('resolves false when the admin member is disabled', async function () {
    // given
    adminMemberRepository.get.resolves(
      new AdminMember({ id: 1, role: ROLES.SUPPORT, disabledAt: new Date('2024-01-01') }),
    );

    // when
    const result = await useCase.execute(userId, [ROLES.SUPER_ADMIN, ROLES.SUPPORT], { adminMemberRepository });

    // then
    expect(result).to.be.false;
  });

  it('resolves false when the user is not an admin member', async function () {
    // given
    adminMemberRepository.get.resolves(undefined);

    // when
    const result = await useCase.execute(userId, [ROLES.SUPER_ADMIN, ROLES.SUPPORT], { adminMemberRepository });

    // then
    expect(result).to.be.false;
  });
});
