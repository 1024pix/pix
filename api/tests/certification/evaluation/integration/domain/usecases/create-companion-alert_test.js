import { expect } from 'chai';
import sinon from 'sinon';

import { usecases } from '../../../../../../src/certification/evaluation/domain/usecases/index.js';
import { CertificationCompanionLiveAlertStatus } from '../../../../../../src/certification/shared/domain/models/CertificationCompanionLiveAlert.js';
import * as certificationCompanionAlertRepository from '../../../../../../src/certification/shared/infrastructure/repositories/certification-companion-alert-repository.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

const { createCompanionAlert } = usecases;

describe('Certification | Evaluation | Integration | Domain | UseCase | create-companion-alert', function () {
  it('should create an alert', async function () {
    // given
    const { id: assessmentId } = databaseBuilder.factory.buildAssessment();
    await databaseBuilder.commit();

    // when
    const supervisingEventsRepository = { notifyAssessmentChanged: sinon.stub() };
    await createCompanionAlert({
      assessmentId,
      certificationCompanionAlertRepository,
      supervisingEventsRepository,
    });

    // then
    const companionAlert = await knex('certification-companion-live-alerts').select('status', 'assessmentId');
    expect(companionAlert).to.deep.equal([{ status: CertificationCompanionLiveAlertStatus.ONGOING, assessmentId }]);
    expect(supervisingEventsRepository.notifyAssessmentChanged).to.have.been.calledOnceWithExactly({ assessmentId });
  });

  describe('when an ongoing alert already exists for assessment', function () {
    it('should NOT create an alert', async function () {
      // given
      const { id: assessmentId } = databaseBuilder.factory.buildAssessment();
      databaseBuilder.factory.buildCertificationCompanionLiveAlert({ assessmentId });
      await databaseBuilder.commit();

      // when
      await createCompanionAlert({
        assessmentId,
        certificationCompanionAlertRepository,
      });

      // then
      const companionAlert = await knex('certification-companion-live-alerts').select('status', 'assessmentId');
      expect(companionAlert).to.deep.equal([{ status: CertificationCompanionLiveAlertStatus.ONGOING, assessmentId }]);
    });
  });
});
