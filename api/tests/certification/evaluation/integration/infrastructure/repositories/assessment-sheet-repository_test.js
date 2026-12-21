import { expect } from 'chai';

import * as assessmentSheetRepository from '../../../../../../src/certification/evaluation/infrastructure/repositories/assessment-sheet-repository.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Integration | Certification | Evaluation | Infrastructure | Repositories | AssessmentSheetRepository', function () {
  let certificationCourseId, sessionId, assessmentId, userId, versionId, answer1;

  beforeEach(async function () {
    userId = databaseBuilder.factory.buildUser().id;
    versionId = domainBuilder.certification.configuration
      .versionBuilder()
      .withParameters({ scope: Frameworks.CORE, tubeIds: [] })
      .insertToDB({ databaseBuilder }).id;
    sessionId = databaseBuilder.factory.buildSession().id;
    const certificationCandidate = databaseBuilder.factory.buildCertificationCandidate({
      firstName: 'a',
      lastName: 'b',
      birthdate: '01/01/2000',
      sessionId,
      userId,
      accessibilityAdjustmentNeeded: true,
    });
    certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
      abortReason: 'candidate',
      maxReachableLevelOnCertificationDate: 6,
      isRejectedForFraud: true,
      userId,
      sessionId,
      createdAt: new Date('2022-02-20'),
      updatedAt: new Date('2022-02-22'),
      lastAnswerAt: new Date('2022-01-11'),
      versionId,
      framework: Frameworks.EDU_1ER_DEGRE,
      lang: 'fr',
      candidateId: certificationCandidate.id,
    }).id;
    assessmentId = databaseBuilder.factory.buildAssessment({
      certificationCourseId,
      state: Assessment.states.COMPLETED,
      updatedAt: new Date('2023-10-05'),
      userId,
      lastChallengeId: 'nextChallengeIdToAnswer',
      lastQuestionDate: new Date('2024-11-07'),
      lastQuestionState: Assessment.statesOfLastQuestion.TIMEOUT,
    }).id;
    answer1 = databaseBuilder.factory.buildAnswer({
      assessmentId,
      challengeId: 'challenge1',
      result: 'ok',
      createdAt: new Date('2022-02-22'),
    });
    await databaseBuilder.commit();
  });

  describe('#findByCertificationCourseId', function () {
    context('when the certification course exists', function () {
      it('should return the assessment sheet', async function () {
        // when
        const assessmentSheet = await assessmentSheetRepository.findByCertificationCourseId(certificationCourseId);

        // then
        expect(assessmentSheet).to.deepEqualInstance(
          domainBuilder.certification.evaluation.buildAssessmentSheet({
            certificationCourseId,
            sessionId,
            assessmentId,
            userId,
            startedAt: new Date('2022-02-20'),
            abortReason: 'candidate',
            isRejectedForFraud: true,
            state: Assessment.states.COMPLETED,
            assessmentUpdatedAt: new Date('2023-10-05'),
            answers: [domainBuilder.buildAnswer(answer1)],
            lastChallengeId: 'nextChallengeIdToAnswer',
            lastQuestionDate: new Date('2024-11-07'),
            lastQuestionState: Assessment.statesOfLastQuestion.TIMEOUT,
            certificationCourseUpdatedAt: new Date('2022-02-22'),
            lastAnswerAt: new Date('2022-01-11'),
            versionId,
            lang: 'fr',
            accessibilityAdjustmentNeeded: true,
            certificationFramework: Frameworks.EDU_1ER_DEGRE,
          }),
        );
      });
    });

    context('when the certification course does not exist', function () {
      it('should return null', async function () {
        // when
        const assessmentSheet = await assessmentSheetRepository.findByCertificationCourseId(certificationCourseId + 1);

        // then
        expect(assessmentSheet).to.be.null;
      });
    });
  });

  describe('#findByCertificationCourseIds', function () {
    it('returns the assessment sheets found, each with its own answers', async function () {
      // given
      const otherCertificationCourseId = databaseBuilder.factory.buildCertificationCourse({
        sessionId,
        versionId,
        candidateId: databaseBuilder.factory.buildCertificationCandidate({ sessionId }).id,
      }).id;
      const otherAssessmentId = databaseBuilder.factory.buildAssessment({
        certificationCourseId: otherCertificationCourseId,
      }).id;
      const otherAnswer = databaseBuilder.factory.buildAnswer({ assessmentId: otherAssessmentId, result: 'ok' });
      await databaseBuilder.commit();

      // when
      const assessmentSheets = await assessmentSheetRepository.findByCertificationCourseIds([
        certificationCourseId,
        otherCertificationCourseId,
        otherCertificationCourseId + 1,
      ]);

      // then
      const assessmentSheetsSummary = assessmentSheets
        .map(({ certificationCourseId, sessionId, answers }) => ({
          certificationCourseId,
          sessionId,
          answerIds: answers.map(({ id }) => id),
        }))
        .toSorted((a, b) => a.certificationCourseId - b.certificationCourseId);
      expect(assessmentSheetsSummary).to.deep.equal([
        { certificationCourseId, sessionId, answerIds: [answer1.id] },
        { certificationCourseId: otherCertificationCourseId, sessionId, answerIds: [otherAnswer.id] },
      ]);
    });
  });

  describe('#getByAssessmentId', function () {
    context('when the assessment exists', function () {
      it('should return the assessment sheet', async function () {
        // given
        const answer3 = databaseBuilder.factory.buildAnswer({
          assessmentId,
          challengeId: 'challenge3',
          result: 'ok',
          createdAt: new Date('2022-02-24'),
        });
        const answer2 = databaseBuilder.factory.buildAnswer({
          assessmentId,
          challengeId: 'challenge2',
          result: 'ok',
          createdAt: new Date('2022-02-23'),
        });
        await databaseBuilder.commit();

        // when
        const assessmentSheet = await assessmentSheetRepository.getByAssessmentId(assessmentId);

        // then
        expect(assessmentSheet).to.deepEqualInstance(
          domainBuilder.certification.evaluation.buildAssessmentSheet({
            certificationCourseId,
            sessionId,
            assessmentId,
            userId,
            startedAt: new Date('2022-02-20'),
            abortReason: 'candidate',
            isRejectedForFraud: true,
            state: Assessment.states.COMPLETED,
            assessmentUpdatedAt: new Date('2023-10-05'),
            answers: [
              domainBuilder.buildAnswer(answer1),
              domainBuilder.buildAnswer(answer2),
              domainBuilder.buildAnswer(answer3),
            ],
            lastChallengeId: 'nextChallengeIdToAnswer',
            lastQuestionDate: new Date('2024-11-07'),
            lastQuestionState: Assessment.statesOfLastQuestion.TIMEOUT,
            certificationCourseUpdatedAt: new Date('2022-02-22'),
            lastAnswerAt: new Date('2022-01-11'),
            versionId,
            certificationFramework: Frameworks.EDU_1ER_DEGRE,
            lang: 'fr',
            accessibilityAdjustmentNeeded: true,
          }),
        );
      });
    });

    context('when the assessment does not exist', function () {
      it('returns null', async function () {
        // given
        const unknownAssessmentId = 123;

        // when
        const assessmentSheet = await assessmentSheetRepository.getByAssessmentId(unknownAssessmentId);

        // then
        expect(assessmentSheet).to.be.null;
      });
    });
  });

  describe('#update', function () {
    it('should update only allowed fields of the assessment the assessment sheet', async function () {
      // given
      const assessmentSheetToUpdate = domainBuilder.certification.evaluation.buildAssessmentSheet({
        certificationCourseId,
        assessmentId,
        abortReason: 'technical',
        isRejectedForFraud: false,
        state: Assessment.states.STARTED,
        assessmentUpdatedAt: new Date('2024-05-11'),
        answers: [],
        lastChallengeId: 'somethingElse',
        lastQuestionDate: new Date('2033-10-07'),
        lastQuestionState: Assessment.statesOfLastQuestion.ASKED,
        certificationCourseUpdatedAt: new Date('2044-02-22'),
        lastAnswerAt: new Date('2044-01-11'),
        versionId: 'somethingElse',
      });

      // when
      await assessmentSheetRepository.update(assessmentSheetToUpdate);

      // then
      const updatedAssessmentSheet = await assessmentSheetRepository.findByCertificationCourseId(certificationCourseId);
      expect(updatedAssessmentSheet).to.deepEqualInstance(
        domainBuilder.certification.evaluation.buildAssessmentSheet({
          certificationCourseId,
          sessionId,
          assessmentId,
          userId,
          startedAt: new Date('2022-02-20'),
          abortReason: 'candidate',
          isRejectedForFraud: true,
          state: Assessment.states.STARTED, // updated
          assessmentUpdatedAt: new Date('2024-05-11'), // updated
          answers: [domainBuilder.buildAnswer(answer1)],
          lastChallengeId: 'nextChallengeIdToAnswer',
          lastQuestionDate: new Date('2024-11-07'),
          lastQuestionState: Assessment.statesOfLastQuestion.TIMEOUT,
          certificationCourseUpdatedAt: new Date('2044-02-22'), // updated
          lastAnswerAt: new Date('2044-01-11'), // updated
          versionId,
          lang: 'fr',
          accessibilityAdjustmentNeeded: true,
          certificationFramework: Frameworks.EDU_1ER_DEGRE,
        }),
      );
    });
  });

  describe('#updateStateIfStarted', function () {
    it('should update the state and the update date of a started assessment, and nothing on the certification course', async function () {
      // given
      const startedCertificationCourse = databaseBuilder.factory.buildCertificationCourse({
        updatedAt: new Date('2022-02-22'),
        lastAnswerAt: new Date('2022-01-11'),
      });
      const startedAssessmentId = databaseBuilder.factory.buildAssessment({
        certificationCourseId: startedCertificationCourse.id,
        state: Assessment.states.STARTED,
        updatedAt: new Date('2023-10-05'),
      }).id;
      await databaseBuilder.commit();
      const assessmentSheet = domainBuilder.certification.evaluation.buildAssessmentSheet({
        certificationCourseId: startedCertificationCourse.id,
        assessmentId: startedAssessmentId,
        state: Assessment.states.ENDED_BY_INVIGILATOR,
        lastAnswerAt: new Date('2044-01-11'),
      });

      // when
      await assessmentSheetRepository.updateStateIfStarted(assessmentSheet);

      // then
      const assessment = await knex('assessments')
        .select('state', 'updatedAt')
        .where({ id: startedAssessmentId })
        .first();
      expect(assessment.state).to.equal(Assessment.states.ENDED_BY_INVIGILATOR);
      expect(assessment.updatedAt).to.be.above(new Date('2023-10-05'));
      const certificationCourse = await knex('certification-courses')
        .select('updatedAt', 'lastAnswerAt')
        .where({ id: startedCertificationCourse.id })
        .first();
      expect(certificationCourse).to.deep.equal({
        updatedAt: new Date('2022-02-22'),
        lastAnswerAt: new Date('2022-01-11'),
      });
    });

    it('should not update an assessment which is no longer started', async function () {
      // given
      const assessmentSheet = domainBuilder.certification.evaluation.buildAssessmentSheet({
        certificationCourseId,
        assessmentId,
        state: Assessment.states.ENDED_BY_INVIGILATOR,
      });

      // when
      await assessmentSheetRepository.updateStateIfStarted(assessmentSheet);

      // then
      const assessment = await knex('assessments').select('state', 'updatedAt').where({ id: assessmentId }).first();
      expect(assessment).to.deep.equal({ state: Assessment.states.COMPLETED, updatedAt: new Date('2023-10-05') });
    });
  });
});
