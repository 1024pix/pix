import { expect } from 'chai';

import { usecases } from '../../../../../../src/prescription/learner-management/domain/usecases/index.js';
import {
  MINIMUM_CERTIFIABLE_COMPETENCES_FOR_CERTIFIABILITY,
  PIX_COUNT_BY_LEVEL,
} from '../../../../../../src/shared/constants.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

describe('Integration | UseCase | compute-organization-learners-certificability', function () {
  const competenceIds = Array.from(
    { length: MINIMUM_CERTIFIABLE_COMPETENCES_FOR_CERTIFIABILITY },
    (_, index) => `competence${index}`,
  );

  beforeEach(function () {
    databaseBuilder.factory.learningContent.buildFramework({ id: 'framework' });
    databaseBuilder.factory.learningContent.buildArea({ id: 'area', frameworkId: 'framework', competenceIds });
    competenceIds.forEach((id, index) =>
      databaseBuilder.factory.learningContent.buildCompetence({
        id,
        areaId: 'area',
        index: `1.${index}`,
        origin: 'Pix',
      }),
    );
  });

  function buildUserWithLevelOneOn(assessedCompetenceIds) {
    const userId = databaseBuilder.factory.buildUser().id;
    assessedCompetenceIds.forEach((competenceId) =>
      databaseBuilder.factory.buildKnowledgeElement({
        userId,
        competenceId,
        skillId: `skill-${competenceId}`,
        earnedPix: PIX_COUNT_BY_LEVEL,
      }),
    );
    return userId;
  }

  function buildLearner(attributes) {
    return databaseBuilder.factory.buildOrganizationLearner({
      isCertifiable: null,
      certifiableAt: null,
      ...attributes,
    }).id;
  }

  it('should save the certificability of each learner', async function () {
    // given
    const certifiableUserId = buildUserWithLevelOneOn(competenceIds);
    const notCertifiableUserId = buildUserWithLevelOneOn(competenceIds.slice(1));
    const certifiableLearnerId = buildLearner({ userId: certifiableUserId });
    const sameUserLearnerId = buildLearner({ userId: certifiableUserId });
    const notCertifiableLearnerId = buildLearner({ userId: notCertifiableUserId, isCertifiable: true });
    const notReconciledLearnerId = buildLearner({ userId: null });
    await databaseBuilder.commit();
    const organizationLearnerIds = [
      certifiableLearnerId,
      sameUserLearnerId,
      notCertifiableLearnerId,
      notReconciledLearnerId,
    ];

    // when
    await usecases.computeOrganizationLearnersCertificability({ organizationLearnerIds });

    // then
    const learners = await knex('organization-learners')
      .select('id', 'isCertifiable', knex.raw('"certifiableAt" IS NOT NULL AS "isComputed"'))
      .whereIn('id', organizationLearnerIds)
      .orderBy('id');
    expect(learners).to.deep.equal([
      { id: certifiableLearnerId, isCertifiable: true, isComputed: true },
      { id: sameUserLearnerId, isCertifiable: true, isComputed: true },
      { id: notCertifiableLearnerId, isCertifiable: false, isComputed: true },
      { id: notReconciledLearnerId, isCertifiable: null, isComputed: false },
    ]);
  });

  it('should not fail when no learner is left to compute', async function () {
    // given
    const organizationLearnerId = buildLearner({ userId: null });
    await databaseBuilder.commit();

    // when
    await usecases.computeOrganizationLearnersCertificability({ organizationLearnerIds: [organizationLearnerId] });

    // then
    const { certifiableAt } = await knex('organization-learners').where({ id: organizationLearnerId }).first();
    expect(certifiableAt).to.be.null;
  });
});
