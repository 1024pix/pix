import { expect } from 'chai';
import sinon from 'sinon';

import { usecases } from '../../../../../../src/certification/evaluation/domain/usecases/index.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { EMPTY_CORRELATION_INFO } from '../../../../../../src/shared/infrastructure/execution-context-manager.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const { completeCertificationAssessment } = usecases;

describe('Certification | Evaluation | Integration | Domain | UseCase | complete-certification-assessment', function () {
  const locale = 'someLocale';
  let certificationCourseId, assessmentId, args, supervisingEventsRepository;
  const now = new Date();

  beforeEach(async function () {
    sinon.useFakeTimers({ now, toFake: ['Date'] });
    const certificationCandidate = databaseBuilder.factory.buildCertificationCandidate({
      firstName: 'A',
      lastName: 'B',
      birthdate: '01/01/1999',
    });

    certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
      abortReason: 'candidate',
      maxReachableLevelOnCertificationDate: 6,
      isRejectedForFraud: true,
      candidateId: certificationCandidate.id,
    }).id;
    await databaseBuilder.commit();

    supervisingEventsRepository = { notifyAssessmentChanged: sinon.stub() };
    args = {
      certificationCourseId,
      locale,
      supervisingEventsRepository,
    };
  });

  context('when certification does not exist', function () {
    it('should throw a NotFound error', async function () {
      const err = await catchErr(completeCertificationAssessment)({
        ...args,
        certificationCourseId: certificationCourseId + 1,
      });

      expect(err).to.deepEqualInstance(new NotFoundError('Assessment not found'));
    });
  });

  context(`when assessment is ${Assessment.states.STARTED}`, function () {
    it('should complete the certification test and add job to the queue', async function () {
      // given
      assessmentId = databaseBuilder.factory.buildAssessment({
        certificationCourseId,
        state: Assessment.states.STARTED,
        updatedAt: new Date('2023-10-05'),
      }).id;
      await databaseBuilder.commit();

      // when
      await completeCertificationAssessment(args);

      // then
      const assessmentStateAndUpdatedAt = await knex('assessments')
        .select('state', 'updatedAt')
        .where({ id: assessmentId })
        .first();
      expect(assessmentStateAndUpdatedAt).to.deep.equal({ state: Assessment.states.COMPLETED, updatedAt: now });
      expect(supervisingEventsRepository.notifyAssessmentChanged).to.have.been.calledOnceWithExactly({ assessmentId });
      await expect('CertificationCompletedJob').to.have.been.schedule.withJob({
        data: {
          certificationCourseId,
          locale,
          correlationContext: EMPTY_CORRELATION_INFO,
        },
      });
    });
  });

  it('should only notify the invigilators once the transaction is committed', async function () {
    // given
    databaseBuilder.factory.buildAssessment({ certificationCourseId, state: Assessment.states.STARTED });
    await databaseBuilder.commit();

    // when
    await DomainTransaction.execute(async () => {
      await completeCertificationAssessment(args);
      expect(supervisingEventsRepository.notifyAssessmentChanged).to.not.have.been.called;
    });

    // then
    expect(supervisingEventsRepository.notifyAssessmentChanged).to.have.been.calledOnce;
  });

  Object.values(Assessment.states)
    .filter((state) => state !== Assessment.states.STARTED)
    .forEach((state) => {
      it(`should not complete assessment nor launch scoring job when state is ${state}`, async function () {
        assessmentId = databaseBuilder.factory.buildAssessment({
          certificationCourseId,
          state,
          updatedAt: new Date('2023-10-05'),
        }).id;
        await databaseBuilder.commit();

        // when
        await completeCertificationAssessment(args);

        // then
        const assessmentStateAndUpdatedAt = await knex('assessments')
          .select('state', 'updatedAt')
          .where({ id: assessmentId })
          .first();
        expect(assessmentStateAndUpdatedAt).to.deep.equal({ state, updatedAt: new Date('2023-10-05') });
        await expect('CertificationCompletedJob').to.have.been.schedule.withJobsCount(0);
        expect(supervisingEventsRepository.notifyAssessmentChanged).to.not.have.been.called;
      });
    });
});
