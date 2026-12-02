import { expect } from 'chai';

import { usecases } from '../../../../../../src/organizational-entities/domain/usecases/index.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Integration | Domain | Use Cases | Credits | find-organization-credits-lots-with-consumptions', function () {
  it('returns the organization credits lots with their consumptions', async function () {
    // given
    const { structure, organization } = databaseBuilder.factory.buildOrganizationWithStructure();

    const secondLot = {
      structureId: structure.id,
      count: 4,
      reference: 'SECOND_LOT',
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2026-12-31'),
    };
    const firstLot = {
      structureId: structure.id,
      count: 3,
      reference: 'FIRST_LOT',
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2027-12-31'),
    };

    const secondLotId = databaseBuilder.factory.buildCreditsLot(secondLot).id;
    const firstLotId = databaseBuilder.factory.buildCreditsLot(firstLot).id;

    const learner = databaseBuilder.factory.buildOrganizationLearner({
      organizationId: organization.id,
      firstName: 'Lucie',
      lastName: 'Fer',
    });
    const consumption = databaseBuilder.factory.buildCreditsConsumption({
      creditsLotId: firstLotId,
      organizationLearnerId: learner.id,
      consumedAt: new Date('2026-02-01'),
    });

    await databaseBuilder.commit();

    // when
    const creditsLots = await usecases.findOrganizationCreditsLotsWithConsumptions({ organizationId: organization.id });

    // then
    expect(creditsLots).to.deep.equal([
      domainBuilder.acquisition.buildOrganizationCreditsLot({
        ...firstLot,
        id: firstLotId,
        consumptions: [
          domainBuilder.acquisition.buildCreditsLotConsumption({
            id: consumption.id,
            organizationLearnerId: learner.id,
            firstName: 'Lucie',
            lastName: 'Fer',
            consumedAt: new Date('2026-02-01'),
          }),
        ],
      }),
      domainBuilder.acquisition.buildOrganizationCreditsLot({ ...secondLot, id: secondLotId }),
    ]);
  });
});
