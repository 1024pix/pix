import { expect } from 'chai';
import sinon from 'sinon';

import {
  scoreV3Certification,
  scoreV3Certifications,
} from '../../../../../../src/certification/evaluation/domain/usecases/score-v3-certification.js';
import { SessionAlreadyPublishedError } from '../../../../../../src/certification/session-management/domain/errors.js';
import { NotFinalizedSessionError, NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';
import { generateAnswersForChallenges, generateChallengeList } from '../../../../shared/fixtures/challenges.js';

const SESSION_ID = 5;

describe('Unit | Certification | Evaluation | Domain | UseCase | Score V3 Certification', function () {
  beforeEach(function () {
    sinon.stub(knex, 'transaction').callsFake(async (callback) => {
      return callback(knex);
    });
  });

  context('when certification course does not exist', function () {
    it('should throw an error', async function () {
      const dependencies = createDependencies({
        assessmentSheetRepository: { findByCertificationCourseIds: sinon.stub().withArgs([1]).resolves([]) },
        certificationCourseId: 1,
      });

      const error = await catchErr(scoreV3Certification)(dependencies);
      expect(error).to.deepEqualInstance(new NotFoundError('No AssessmentSheet found for certificationCourseId 1'));
    });
  });

  context('when session does not exist', function () {
    it('should throw a NotFoundError', async function () {
      const dependencies = createDependencies({
        sessionRepository: { findByIds: sinon.stub().resolves([]) },
      });

      const error = await catchErr(scoreV3Certification)(dependencies);
      expect(error).to.deepEqualInstance(new NotFoundError('Session does not exist'));
    });
  });

  context('when candidate is not scorable', function () {
    context('when session is already published', function () {
      it('should throw a SessionAlreadyPublishedError', async function () {
        const dependencies = createDependencies({
          sessionRepository: stubSessionRepository({ isFinalized: true, isPublished: true }),
        });

        const error = await catchErr(scoreV3Certification)(dependencies);
        expect(error).to.deepEqualInstance(new SessionAlreadyPublishedError());
        expect(dependencies.certificationAssessmentHistoryRepository.saveMany).not.to.have.been.called;
      });
    });

    context('when session is not finalized ', function () {
      context('when candidate has not seen the test end screen', function () {
        it('should throw a NotFinalizedSessionError', async function () {
          const dependencies = createDependencies({
            sessionRepository: stubSessionRepository({ isFinalized: false, isPublished: false }),
            assessmentSheetRepository: stubAssessmentSheetRepository({ hasCandidateFinishedTest: false }),
          });

          const error = await catchErr(scoreV3Certification)(dependencies);
          expect(error).to.deepEqualInstance(new NotFinalizedSessionError());
        });
      });
    });
  });

  context('when candidate is scorable', function () {
    context('when session is only finalized', function () {
      it('should score the certification', async function () {
        const dependencies = createDependencies({
          sessionRepository: stubSessionRepository({ isFinalized: true, isPublished: false }),
        });

        await scoreV3Certification(dependencies);
        expect(dependencies.certificationAssessmentHistoryRepository.saveMany).to.have.been.calledOnce;
        expect(dependencies.assessmentResultRepository.saveMany).to.have.been.calledOnce;
      });
    });

    context('when session is not finalized', function () {
      context('when candidate has seen the test end screen', function () {
        it('should score the certification', async function () {
          const dependencies = createDependencies({
            sessionRepository: stubSessionRepository({ isFinalized: false, isPublished: false }),
            assessmentSheetRepository: stubAssessmentSheetRepository({ hasCandidateFinishedTest: true }),
          });

          await scoreV3Certification(dependencies);
          expect(dependencies.certificationAssessmentHistoryRepository.saveMany).to.have.been.calledOnce;
        });
      });
    });

    context('when scoring a Pix+ certification', function () {
      it('should only persist certification assessment history', async function () {
        const dependencies = createDependencies({
          services: stubServices({ hasPixPlusSubscription: true }),
        });

        await scoreV3Certification(dependencies);

        expect(dependencies.certificationAssessmentHistoryRepository.saveMany).to.have.been.calledOnce;
        expect(dependencies.assessmentResultRepository.saveMany).to.have.been.calledOnceWithExactly([]);
        expect(dependencies.sharedCompetenceMarkRepository.saveMany).to.have.been.calledOnceWithExactly({
          competenceMarks: [],
        });
        expect(
          dependencies.complementaryCertificationCourseResultRepository.saveMany,
        ).to.have.been.calledOnceWithExactly([]);
      });
    });
  });
});

describe('Unit | Certification | Evaluation | Domain | UseCase | Score V3 Certifications', function () {
  beforeEach(function () {
    sinon.stub(knex, 'transaction').callsFake(async (callback) => {
      return callback(knex);
    });
  });

  it('reads once, loads the data of a certification version once per version, and writes once', async function () {
    // given
    const answers = _buildAnswerList(true);
    const assessmentSheets = [
      domainBuilder.certification.evaluation.buildAssessmentSheet({
        certificationCourseId: 1,
        assessmentId: 11,
        versionId: 10,
        answers,
      }),
      domainBuilder.certification.evaluation.buildAssessmentSheet({
        certificationCourseId: 2,
        assessmentId: 12,
        versionId: 10,
        answers,
      }),
      domainBuilder.certification.evaluation.buildAssessmentSheet({
        certificationCourseId: 3,
        assessmentId: 13,
        versionId: 20,
        answers,
      }),
    ];
    const services = stubServices();
    services.handleV3CertificationScoring.callsFake(({ assessmentSheet }) => ({
      coreAssessmentResult: domainBuilder.buildAssessmentResult({
        id: undefined,
        assessmentId: assessmentSheet.assessmentId,
        competenceMarks: [domainBuilder.buildCompetenceMark({ competence_code: `${assessmentSheet.assessmentId}` })],
      }),
      doubleCertificationScoring: null,
    }));
    const assessmentResultRepository = {
      saveMany: sinon.stub().callsFake(async (assessmentResultsToSave) =>
        assessmentResultsToSave.map(({ assessmentResult }) =>
          domainBuilder.buildAssessmentResult({
            id: assessmentResult.assessmentId * 100,
            assessmentId: assessmentResult.assessmentId,
          }),
        ),
      ),
    };
    const dependencies = createDependencies({
      assessmentSheetRepository: {
        findByCertificationCourseIds: sinon.stub().withArgs([1, 2, 3]).resolves(assessmentSheets),
      },
      services,
      assessmentResultRepository,
    });

    // when
    await scoreV3Certifications({
      ...dependencies,
      certifications: [{ certificationCourseId: 1 }, { certificationCourseId: 2 }, { certificationCourseId: 3 }],
    });

    // then
    expect(dependencies.sessionRepository.findByIds).to.have.been.calledOnceWithExactly({ ids: [SESSION_ID] });
    expect(dependencies.versionApi.getById).to.have.been.calledTwice;
    expect(dependencies.versionApi.getById).to.have.been.calledWithExactly({ id: 10 });
    expect(dependencies.versionApi.getById).to.have.been.calledWithExactly({ id: 20 });
    expect(dependencies.calibratedChallengeRepository.getAllCalibratedChallenges).to.have.been.calledTwice;
    expect(dependencies.scoringConfigurationRepository.getLatestByVersion).to.have.been.calledTwice;
    expect(dependencies.challengeCalibrationRepository.findByCertificationCourseIds).to.have.been.calledOnceWithExactly(
      { certificationCourseIds: [1, 2, 3] },
    );
    expect(
      dependencies.certificationChallengeLiveAlertRepository.findValidatedChallengeIdsByAssessmentIds,
    ).to.have.been.calledOnceWithExactly({ assessmentIds: [11, 12, 13] });
    expect(dependencies.certificationAssessmentHistoryRepository.saveMany).to.have.been.calledOnce;
    expect(dependencies.certificationAssessmentHistoryRepository.saveMany.firstCall.args[0]).to.have.lengthOf(3);
    expect(assessmentResultRepository.saveMany).to.have.been.calledOnce;
    expect(
      assessmentResultRepository.saveMany.firstCall.args[0].map(({ certificationCourseId }) => certificationCourseId),
    ).to.deep.equal([1, 2, 3]);
    const { competenceMarks } = dependencies.sharedCompetenceMarkRepository.saveMany.firstCall.args[0];
    expect(
      competenceMarks.map(({ competence_code, assessmentResultId }) => ({ competence_code, assessmentResultId })),
    ).to.deep.equal([
      { competence_code: '11', assessmentResultId: 1100 },
      { competence_code: '12', assessmentResultId: 1200 },
      { competence_code: '13', assessmentResultId: 1300 },
    ]);
  });

  it('writes nothing when one of the certifications cannot be scored', async function () {
    // given
    const answers = _buildAnswerList(false);
    const dependencies = createDependencies({
      assessmentSheetRepository: {
        findByCertificationCourseIds: sinon.stub().resolves([
          domainBuilder.certification.evaluation.buildAssessmentSheet({
            certificationCourseId: 1,
            sessionId: 1,
            answers,
          }),
          domainBuilder.certification.evaluation.buildAssessmentSheet({
            certificationCourseId: 2,
            sessionId: 2,
            answers,
          }),
        ]),
      },
      sessionRepository: {
        findByIds: sinon
          .stub()
          .resolves([
            domainBuilder.certification.evaluation.buildSession.finalized({ id: 1 }),
            domainBuilder.certification.evaluation.buildSession.published({ id: 2 }),
          ]),
      },
    });

    // when
    const error = await catchErr(scoreV3Certifications)({
      ...dependencies,
      certifications: [{ certificationCourseId: 1 }, { certificationCourseId: 2 }],
    });

    // then
    expect(error).to.be.instanceOf(SessionAlreadyPublishedError);
    expect(dependencies.certificationAssessmentHistoryRepository.saveMany).not.to.have.been.called;
    expect(dependencies.assessmentResultRepository.saveMany).not.to.have.been.called;
  });
});

function _buildAnswerList(hasCandidateFinishedTest) {
  const NUMBER_OF_QUESTIONS_IN_FINISHED_TEST = 32;
  const NUMBER_OF_QUESTIONS_IN_UNFINISHED_TEST = 25;
  const challenges = generateChallengeList({
    length: hasCandidateFinishedTest ? NUMBER_OF_QUESTIONS_IN_FINISHED_TEST : NUMBER_OF_QUESTIONS_IN_UNFINISHED_TEST,
  });
  return generateAnswersForChallenges({ challenges });
}

function stubAssessmentSheetRepository({ hasCandidateFinishedTest = true } = {}) {
  const assessmentSheet = domainBuilder.certification.evaluation.buildAssessmentSheet({
    sessionId: SESSION_ID,
    answers: _buildAnswerList(hasCandidateFinishedTest),
  });
  return { findByCertificationCourseIds: sinon.stub().resolves([assessmentSheet]) };
}

function stubVersionApi() {
  const version = domainBuilder.certification.configuration.versionBuilder().withParameters({ id: 1 }).build();
  return { getById: sinon.stub().resolves(version) };
}

function stubServices({ hasPixPlusSubscription = false } = {}) {
  const assessmentResultId = 123;
  const services = {
    selectCalibratedChallenges: sinon.stub().returns({
      allChallenges: [],
      askedChallengesWithoutLiveAlerts: [],
      challengeCalibrationsWithoutLiveAlerts: [],
    }),
    handleV3CertificationScoring: sinon.stub().returns({
      coreAssessmentResult: !hasPixPlusSubscription
        ? domainBuilder.buildAssessmentResult({
            id: assessmentResultId,
            competenceMarks: [domainBuilder.buildCompetenceMark({ assessmentResultId })],
          })
        : null,
      doubleCertificationScoring: null,
    }),
    flashAlgorithmService: {
      getCapacityAndErrorRateHistory: sinon.stub().returns([]),
    },
  };
  return services;
}

function stubSessionRepository({ isFinalized = false, isPublished = false }) {
  const session = domainBuilder.certification.evaluation.buildSession({ id: SESSION_ID, isFinalized, isPublished });
  return { findByIds: sinon.stub().resolves([session]) };
}

function createDependencies(overrides = {}) {
  return {
    certificationCourseId: 1,
    assessmentSheetRepository: stubAssessmentSheetRepository(),
    versionApi: stubVersionApi(),
    calibratedChallengeRepository: { getAllCalibratedChallenges: sinon.stub().resolves([]) },
    challengeCalibrationRepository: { findByCertificationCourseIds: sinon.stub().resolves(new Map()) },
    certificationChallengeLiveAlertRepository: {
      findValidatedChallengeIdsByAssessmentIds: sinon.stub().resolves(new Map()),
    },
    complementaryCertificationScoringCriteriaRepository: {
      findByCertificationCourseIds: sinon.stub().resolves(new Map()),
    },
    services: stubServices(),
    scoringConfigurationRepository: {
      getLatestByVersion: sinon.stub().resolves(domainBuilder.buildV3CertificationScoring()),
    },
    certificationAssessmentHistoryRepository: { saveMany: sinon.stub().resolves() },
    assessmentResultRepository: { saveMany: sinon.stub().resolves([domainBuilder.buildAssessmentResult()]) },
    sharedCompetenceMarkRepository: { saveMany: sinon.stub().resolves() },
    complementaryCertificationCourseResultRepository: { saveMany: sinon.stub().resolves() },
    sessionRepository: stubSessionRepository({ isFinalized: true, isPublished: false }),
    ...overrides,
  };
}
