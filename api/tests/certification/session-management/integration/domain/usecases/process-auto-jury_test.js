import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationJuryDone } from '../../../../../../src/certification/session-management/domain/events/CertificationJuryDone.js';
import { usecases } from '../../../../../../src/certification/session-management/domain/usecases/index.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Session Management | Integration | Domain | UseCase | process-auto-jury_test ', function () {
  context('when it is a V3 certification', function () {
    let certificationEvaluationRepository;
    const oldDate = new Date('2021-01-01');

    beforeEach(function () {
      certificationEvaluationRepository = {
        rescoreV3Certification: sinon.stub(),
      };
    });

    context('when certification is started', function () {
      it('should trigger a scoring and update by finalization certification course and assessment accordingly', async function () {
        // given
        const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
          updatedAt: oldDate,
        }).id;
        const assessmentId = databaseBuilder.factory.buildAssessment({
          updatedAt: new Date('2022-01-01'),
          state: Assessment.states.STARTED,
        }).id;
        await databaseBuilder.commit();

        const certificationCourse = domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          version: 3,
          assessmentId,
          assessmentState: Assessment.states.STARTED,
        });
        const session = domainBuilder.certification.sessionManagement.buildSession({
          certificationCourses: [certificationCourse],
        });

        // when
        await usecases.processAutoJury({ session, certificationEvaluationRepository });

        // then
        const certificationCourseData = await knex('certification-courses')
          .select('updatedAt')
          .where({ id: certificationCourseId })
          .first();
        const assessmentData = await knex('assessments').select(['state']).where({ id: assessmentId }).first();
        expect(certificationCourseData.updatedAt).to.be.above(oldDate);
        expect(assessmentData).to.deep.equal({
          state: Assessment.states.ENDED_DUE_TO_FINALIZATION,
        });
        expect(certificationEvaluationRepository.rescoreV3Certification).to.have.been.calledOnceWithExactly({
          event: new CertificationJuryDone({
            certificationCourseId: certificationCourse.id,
          }),
        });
      });
    });

    context('when certification was ended by invigilator', function () {
      it('should trigger a scoring and not change the assessment state', async function () {
        // given
        const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
          updatedAt: oldDate,
        }).id;
        const assessmentId = databaseBuilder.factory.buildAssessment({
          updatedAt: new Date('2022-01-01'),
          state: Assessment.states.ENDED_BY_INVIGILATOR,
        }).id;
        await databaseBuilder.commit();

        const certificationCourse = domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          version: 3,
          assessmentId,
          assessmentState: Assessment.states.ENDED_BY_INVIGILATOR,
        });
        const session = domainBuilder.certification.sessionManagement.buildSession({
          certificationCourses: [certificationCourse],
        });

        // when
        await usecases.processAutoJury({ session, certificationEvaluationRepository });

        // then
        const certificationCourseData = await knex('certification-courses')
          .select('updatedAt')
          .where({ id: certificationCourseId })
          .first();
        const assessmentData = await knex('assessments').select(['state']).where({ id: assessmentId }).first();
        expect(certificationCourseData.updatedAt).to.be.above(oldDate);
        expect(assessmentData).to.deep.equal({
          state: Assessment.states.ENDED_BY_INVIGILATOR,
        });
        expect(certificationEvaluationRepository.rescoreV3Certification).to.have.been.calledOnceWith({
          event: new CertificationJuryDone({
            certificationCourseId: certificationCourse.id,
          }),
        });
      });
    });

    context('when certification is completed', function () {
      it('should not trigger a scoring', async function () {
        // given
        const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
          updatedAt: oldDate,
        }).id;
        const assessmentId = databaseBuilder.factory.buildAssessment({
          updatedAt: new Date('2022-01-01'),
          state: Assessment.states.COMPLETED,
        }).id;
        await databaseBuilder.commit();

        const certificationCourse = domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          version: 3,
          assessmentId,
          assessmentState: Assessment.states.COMPLETED,
        });
        const session = domainBuilder.certification.sessionManagement.buildSession({
          certificationCourses: [certificationCourse],
        });

        // when
        await usecases.processAutoJury({ session, certificationEvaluationRepository });

        // then
        const certificationCourseData = await knex('certification-courses')
          .select('updatedAt')
          .where({ id: certificationCourseId })
          .first();
        const assessmentData = await knex('assessments').select(['state']).where({ id: assessmentId }).first();
        expect(certificationCourseData).to.deep.equal({
          updatedAt: oldDate,
        });
        expect(assessmentData).to.deep.equal({
          state: Assessment.states.COMPLETED,
        });
        expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
      });
    });
  });
});
