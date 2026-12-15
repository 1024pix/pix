import { expect } from 'chai';
import sinon from 'sinon';

import { PlacesLotExtendsPlacesContractEnd } from '../../../../../../src/organizational-entities/domain/errors.js';
import { OrganizationPlacesLotForManagement } from '../../../../../../src/organizational-entities/domain/organization-places/models/OrganizationPlacesLotForManagement.js';
import { OrganizationPlacesLotManagement } from '../../../../../../src/organizational-entities/domain/organization-places/read-models/OrganizationPlacesLotManagement.js';
import { PlacesLot } from '../../../../../../src/organizational-entities/domain/organization-places/read-models/PlacesLot.js';
import { createOrganizationPlacesLot } from '../../../../../../src/organizational-entities/domain/organization-places/usecases/create-organization-places-lot.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | UseCase | create-organization-places-lot', function () {
  let organizationPlacesLotRepository, organizationRepository, organization;

  beforeEach(function () {
    sinon.useFakeTimers({ now: new Date('2026-12-07'), toFake: ['Date'] });
    organizationPlacesLotRepository = {
      create: sinon.stub(),
      get: sinon.stub(),
      findAllByOrganizationIds: sinon.stub().resolves([]),
    };
  });

  it('should create organization place lot with given data', async function () {
    organization = domainBuilder.buildOrganization();
    organizationRepository = {
      get: sinon.stub().resolves(organization),
    };

    //given
    const organizationId = organization.id;
    const createdBy = 666;
    const organizationPlacesLotData = {
      organizationId,
      createdBy,
      count: 10,
      category: OrganizationPlacesLotForManagement.categories.FREE_RATE,
      activationDate: '2022-01-02',
      expirationDate: '2023-01-01',
      reference: 'ABC123',
    };

    const organizationPlacesLotId = 12;

    const expectedOrganizationPlacesLotData = new OrganizationPlacesLotForManagement({
      ...organizationPlacesLotData,
      organizationId,
      createdBy,
    });

    const expectedOrganizatonPlacesLotManagement = new OrganizationPlacesLotManagement(
      expectedOrganizationPlacesLotData,
    );

    organizationPlacesLotRepository.create
      .withArgs(expectedOrganizationPlacesLotData)
      .resolves(organizationPlacesLotId);
    organizationRepository.get.withArgs(organizationId).resolves(organization);
    organizationPlacesLotRepository.get
      .withArgs(organizationPlacesLotId)
      .resolves(expectedOrganizatonPlacesLotManagement);

    //when
    const result = await createOrganizationPlacesLot({
      organizationPlacesLotData,
      organizationId,
      createdBy,
      organizationPlacesLotRepository,
      organizationRepository,
    });

    //then
    expect(result).to.equal(expectedOrganizatonPlacesLotManagement);
  });

  it('should throw when the new lot expires after the end of the places contract', async function () {
    // given
    organization = domainBuilder.buildOrganization();
    organizationRepository = {
      get: sinon.stub().resolves(organization),
    };
    const organizationId = organization.id;
    const existingLot = new PlacesLot({
      id: 1,
      count: 10,
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2027-08-31'),
      deletedAt: null,
    });
    organizationPlacesLotRepository.findAllByOrganizationIds
      .withArgs({ organizationIds: [organizationId] })
      .resolves([existingLot]);

    const organizationPlacesLotData = {
      count: 10,
      category: OrganizationPlacesLotForManagement.categories.FREE_RATE,
      activationDate: '2026-12-01',
      expirationDate: '2027-12-31',
      reference: 'ABC123',
    };

    // when
    const error = await catchErr(createOrganizationPlacesLot)({
      organizationPlacesLotData,
      organizationId,
      createdBy: 666,
      organizationPlacesLotRepository,
      organizationRepository,
    });

    // then
    expect(error).to.be.instanceOf(PlacesLotExtendsPlacesContractEnd);
    expect(error.meta).to.deep.equal({
      organizationId,
      placesContractEndDate: new Date('2027-08-31'),
    });
    expect(organizationPlacesLotRepository.create).to.not.have.been.called;
  });

  it('should create the new lot when it expires on the end of the places contract', async function () {
    // given
    organization = domainBuilder.buildOrganization();
    organizationRepository = {
      get: sinon.stub().resolves(organization),
    };
    const organizationId = organization.id;
    const existingLot = new PlacesLot({
      id: 1,
      count: 10,
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2027-08-31'),
      deletedAt: null,
    });
    organizationPlacesLotRepository.findAllByOrganizationIds
      .withArgs({ organizationIds: [organizationId] })
      .resolves([existingLot]);

    const organizationPlacesLotData = {
      count: 10,
      category: OrganizationPlacesLotForManagement.categories.FREE_RATE,
      activationDate: '2026-12-01',
      expirationDate: '2027-08-31',
      reference: 'ABC123',
    };
    organizationPlacesLotRepository.create.resolves(12);
    organizationPlacesLotRepository.get.withArgs(12).resolves(Symbol('createdLot'));

    // when
    await createOrganizationPlacesLot({
      organizationPlacesLotData,
      organizationId,
      createdBy: 666,
      organizationPlacesLotRepository,
      organizationRepository,
    });

    // then
    expect(organizationPlacesLotRepository.create).to.have.been.calledOnce;
  });
});
