import { expect } from 'chai';

import { NON_OIDC_IDENTITY_PROVIDERS } from '../../../../../src/identity-access-management/domain/constants/identity-providers.js';
import { Organization } from '../../../../../src/organizational-entities/domain/models/Organization.js';
import * as organizationRepository from '../../../../../src/organizational-entities/infrastructure/repositories/organization-repository.js';
import { NotFoundError } from '../../../../../src/shared/domain/errors.js';
import { databaseBuilder } from '../../../../tooling/databases.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Integration | Repository | Organization', function () {
  describe('#get', function () {
    describe('success management', function () {
      it('should return an organization by provided id', async function () {
        // given
        const superAdminUserId = databaseBuilder.factory.buildUser().id;

        const insertedOrganization = databaseBuilder.factory.buildOrganization({
          type: 'SCO',
          name: 'Organization of the dark side',
          logoUrl: 'some logo url',
          externalId: '100',
          provinceCode: '75',
          identityProviderForCampaigns: NON_OIDC_IDENTITY_PROVIDERS.GAR.code,
          isManagingStudents: 'true',
          email: 'sco.generic.account@example.net',
          documentationUrl: 'https://pix.fr/',
          createdBy: superAdminUserId,
          showNPS: true,
          formNPSUrl: 'https://pix.fr/',
          showSkills: false,
        });

        const tag = databaseBuilder.factory.buildTag({ name: 'SUPER-TAG' });
        databaseBuilder.factory.buildTag({ name: 'OTHER-TAG' });
        databaseBuilder.factory.buildOrganizationTag({ organizationId: insertedOrganization.id, tagId: tag.id });

        await databaseBuilder.commit();

        // when
        const foundOrganization = await organizationRepository.get(insertedOrganization.id);

        // then
        expect(foundOrganization).to.deep.equal({
          id: insertedOrganization.id,
          type: 'SCO',
          name: 'Organization of the dark side',
          logoUrl: 'some logo url',
          externalId: '100',
          provinceCode: '75',
          isManagingStudents: true,
          email: 'sco.generic.account@example.net',
          targetProfileShares: [],
          organizationInvitations: [],
          identityProviderForCampaigns: NON_OIDC_IDENTITY_PROVIDERS.GAR.code,
          tags: [{ id: tag.id, name: 'SUPER-TAG' }],
          documentationUrl: 'https://pix.fr/',
          createdBy: insertedOrganization.createdBy,
          showNPS: true,
          formNPSUrl: 'https://pix.fr/',
          showSkills: false,
          archivedAt: null,
          schoolCode: undefined,
          sessionExpirationDate: undefined,
        });
      });

      it('should return a rejection when organization id is not found', async function () {
        // given
        const nonExistentId = 10083;

        // when
        const error = await catchErr(organizationRepository.get)(nonExistentId);

        // then
        expect(error).to.be.an.instanceof(NotFoundError);
        expect(error.message).to.equal('Not found organization for ID 10083');
      });
    });
  });

  describe('#findActiveOrganizationsByExternalIds', function () {
    let orgaPro, orgaSco, orgaSup, archivedOrga;

    beforeEach(async function () {
      orgaPro = databaseBuilder.factory.buildOrganization({
        type: 'PRO',
        name: 'organization pro',
        externalId: '0587996a',
        email: 'pro.generic.account@example.net',
      });
      orgaSco = databaseBuilder.factory.buildOrganization({
        type: 'SCO',
        name: 'organization sco',
        externalId: '0587996a',
        email: 'sco.generic.account@example.net',
      });
      orgaSup = databaseBuilder.factory.buildOrganization({
        type: 'SUP',
        name: 'organization sup',
        externalId: '0587996a',
        email: 'sup.generic.account@example.net',
      });
      archivedOrga = databaseBuilder.factory.buildOrganization({
        type: 'SCO',
        name: 'organization archivée',
        externalId: 'other-uai',
        email: 'sco2.generic.account@example.net',
        archivedAt: new Date(),
      });

      await databaseBuilder.commit();
    });

    it('returns active organizations matching given UAI', async function () {
      // when
      const organizations = await organizationRepository.findActiveOrganizationsByExternalIds([
        orgaPro.externalId,
        orgaSco.externalId,
        orgaSup.externalId,
      ]);

      // then
      expect(organizations).lengthOf(3);
      expect(organizations[0]).instanceOf(Organization);
      expect(organizations[0]).deep.equal(new Organization(orgaPro));
      expect(organizations[1]).deep.equal(new Organization(orgaSco));
      expect(organizations[2]).deep.equal(new Organization(orgaSup));
    });

    it('does not return archived organizations matching given UAI', async function () {
      // when
      const organizations = await organizationRepository.findActiveOrganizationsByExternalIds([
        archivedOrga.externalId,
      ]);

      // then
      expect(organizations).lengthOf(0);
    });

    context('when no organization match given UAI', function () {
      it('returns an empty array', async function () {
        // when
        const activeOrganizations = await organizationRepository.findActiveOrganizationsByExternalIds(['given_uai']);

        // then
        expect(activeOrganizations).to.have.lengthOf(0);
      });
    });
  });
});
