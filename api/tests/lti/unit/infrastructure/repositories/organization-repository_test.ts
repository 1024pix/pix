import { expect } from 'chai';
import sinon from 'sinon';

import * as organizationRepository from '../../../../../src/lti/infrastructure/repositories/organization-repository.ts';
import type { OrganizationDTO } from '../../../../../src/organizational-entities/application/api/OrganizationDTO.js';

describe('Unit | LTI | Infrastructure | Repository | organization', function () {
  describe('#findOrganizationIdsByExternalIds', function () {
    it('calls the organization api and returns array of organization ids', async function () {
      // given
      const organizationExternalIds = ['toto1'];
      const organization: OrganizationDTO = {
        id: 1,
        name: 'name',
        type: 'type',
        logoUrl: 'url',
        isManagingStudents: true,
        identityProvider: null,
      };
      const organizationApi = { findOrganizationsByExternalIds: sinon.stub().resolves([organization]) };

      // when
      const organizations = await organizationRepository.findOrganizationIdsByExternalIds({
        organizationExternalIds,
        organizationApi,
      });

      // then
      expect(organizations).lengthOf(1);
      expect(organizationApi.findOrganizationsByExternalIds).calledOnceWithExactly(organizationExternalIds);
      expect(organizations).deep.equal([organization.id]);
    });

    it('returns empty array when no organization match given external ids', async function () {
      // given
      const organizationExternalIds = ['toto'];
      const organizationApi = { findOrganizationsByExternalIds: sinon.stub() };

      organizationApi.findOrganizationsByExternalIds.resolves([]);

      // when
      const organizations = await organizationRepository.findOrganizationIdsByExternalIds({
        organizationExternalIds,
        organizationApi,
      });

      // then
      expect(organizations).lengthOf(0);
    });
  });
});
