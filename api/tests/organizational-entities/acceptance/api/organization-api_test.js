import { expect } from 'chai';

import * as organizationApi from '../../../../src/organizational-entities/application/api/organization-api.js';
import { OrganizationDTO } from '../../../../src/organizational-entities/application/api/OrganizationDTO.js';
import { databaseBuilder } from '../../../tooling/databases.js';

describe('Acceptance | Organizational Entities | Application | organizations-api', function () {
  describe('getOrganization', function () {
    it('should return organization by id', async function () {
      //given
      const organization = databaseBuilder.factory.buildOrganization();
      await databaseBuilder.commit();

      // when
      const result = await organizationApi.getOrganization(organization.id);

      // then
      expect(result).to.be.instanceOf(OrganizationDTO);
      expect(result).to.deep.equal({
        id: organization.id,
        name: organization.name,
        type: organization.type,
        logoUrl: organization.logoUrl,
        isManagingStudents: organization.isManagingStudents,
        identityProvider: organization.identityProviderForCampaigns,
      });
    });
  });

  describe('findOrganizationsByExternalIds', function () {
    it('should return active organizations matching given external ids', async function () {
      //given
      const organization1 = databaseBuilder.factory.buildOrganization({ externalId: 'ORGA_1' });
      const organization2 = databaseBuilder.factory.buildOrganization({ externalId: 'ORGA_2' });
      databaseBuilder.factory.buildOrganization({
        externalId: 'ORGA_ARCHIVED',
        archivedAt: new Date(),
      });
      await databaseBuilder.commit();

      // when
      const result = await organizationApi.findOrganizationsByExternalIds(['ORGA_1', 'ORGA_2', 'ORGA_ARCHIVED']);

      // then
      expect(result).lengthOf(2);
      expect(result[0]).instanceOf(OrganizationDTO);
      expect(result).deep.members([
        {
          id: organization1.id,
          name: organization1.name,
          type: organization1.type,
          logoUrl: organization1.logoUrl,
          isManagingStudents: organization1.isManagingStudents,
          identityProvider: organization1.identityProviderForCampaigns,
        },
        {
          id: organization2.id,
          name: organization2.name,
          type: organization2.type,
          logoUrl: organization2.logoUrl,
          isManagingStudents: organization2.isManagingStudents,
          identityProvider: organization2.identityProviderForCampaigns,
        },
      ]);
    });
  });
});
