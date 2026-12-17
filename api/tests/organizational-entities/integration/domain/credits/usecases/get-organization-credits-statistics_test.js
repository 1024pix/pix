import { expect } from 'chai';
import dayjs from 'dayjs';

import { ActiveCredits } from '../../../../../../src/organizational-entities/domain/credits/models/ActiveCredits.js';
import { usecases } from '../../../../../../src/organizational-entities/domain/usecases/index.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Integration | Domain | Use Cases | Credits | get-organization-credits-statistics', function () {
  it('counts the credits of the active lots of the organization', async function () {
    // given
    const { organization, structure } = databaseBuilder.factory.buildOrganizationWithStructure();

    const creditsLotActive = databaseBuilder.factory.buildCreditsLot({
      structureId: structure.id,
      count: 10,
      activationDate: dayjs().subtract(2, 'month').toDate(),
      expirationDate: dayjs().add(1, 'month').toDate(),
      reference: 'ActiveLot',
    });
    databaseBuilder.factory.buildCreditsLot({
      structureId: structure.id,
      count: 10,
      activationDate: dayjs().subtract(2, 'month').toDate(),
      expirationDate: dayjs().subtract(1, 'month').toDate(),
      reference: 'ExpiredLot',
    });
    databaseBuilder.factory.buildCreditsConsumption({
      creditsLotId: creditsLotActive.id,
      organizationLearnerId: databaseBuilder.factory.buildOrganizationLearner({ organizationId: organization.id }).id,
    });
    databaseBuilder.factory.buildCreditsConsumption({
      creditsLotId: creditsLotActive.id,
      organizationLearnerId: databaseBuilder.factory.buildOrganizationLearner({ organizationId: organization.id }).id,
    });

    await databaseBuilder.commit();

    // when
    const statistics = await usecases.getOrganizationCreditsStatistics({
      organizationId: organization.id,
    });

    // then
    expect(statistics).to.be.instanceOf(ActiveCredits);
    expect(statistics.total).to.equal(10);
    expect(statistics.consumed).to.equal(2);
    expect(statistics.available).to.equal(8);
  });
});
