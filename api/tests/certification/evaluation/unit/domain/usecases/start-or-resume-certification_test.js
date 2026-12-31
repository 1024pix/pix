import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationDurationExceededError } from '../../../../../../src/certification/evaluation/domain/errors.js';
import { startOrResumeCertification } from '../../../../../../src/certification/evaluation/domain/usecases/start-or-resume-certification.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import {
  LanguageNotSupportedError,
  NotFoundError,
  UnexpectedUserAccountError,
} from '../../../../../../src/shared/domain/errors.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr, preventStubsToBeCalledUnexpectedly } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Evaluation | Unit | UseCase | start-or-resume-certification', function () {
  let assessmentRepository,
    candidateRepository,
    certificationCourseRepository,
    certificationCourseInfoRepository,
    assessmentSheetRepository,
    candidateAuthorizationAdapter,
    sessionAdapter,
    versionApi,
    certificationBadgesService,
    verifyCertificateCodeService,
    supervisingEventsRepository,
    isTransactionCommitted,
    dependencies;
  const now = new Date('2026-01-01');
  const clientTimezone = 'Europe/London';

  beforeEach(function () {
    sinon.useFakeTimers({ now, toFake: ['Date'] });
    assessmentRepository = {
      save: sinon.stub(),
    };
    candidateRepository = {
      findByUserIdAndSessionId: sinon.stub(),
    };
    certificationCourseRepository = {
      save: sinon.stub(),
    };
    certificationCourseInfoRepository = {
      findByUserIdAndSessionId: sinon.stub(),
      find: sinon.stub(),
    };
    versionApi = {
      getByFrameworkAndDate: sinon.stub(),
    };
    assessmentSheetRepository = {
      findByCertificationCourseId: sinon.stub(),
      update: sinon.stub(),
    };
    candidateAuthorizationAdapter = {
      find: sinon.stub(),
    };
    sessionAdapter = {
      onCertificationStartedOrResumed: sinon.stub(),
    };
    verifyCertificateCodeService = {
      generateCertificateVerificationCode: sinon.fake.returns('FAKECODE'),
    };
    certificationBadgesService = { findStillValidBadgeAcquisitions: sinon.stub() };
    supervisingEventsRepository = { notifySessionChanged: sinon.stub() };
    preventStubsToBeCalledUnexpectedly([
      assessmentRepository.save,
      candidateRepository.findByUserIdAndSessionId,
      certificationCourseRepository.save,
      certificationCourseInfoRepository.findByUserIdAndSessionId,
      certificationCourseInfoRepository.find,
      assessmentSheetRepository.findByCertificationCourseId,
      assessmentSheetRepository.update,
      candidateAuthorizationAdapter.find,
      sessionAdapter.onCertificationStartedOrResumed,
      versionApi.getByFrameworkAndDate,
      certificationBadgesService.findStillValidBadgeAcquisitions,
    ]);
    sinon.stub(DomainTransaction, 'execute').callsFake(async (callback) => {
      const result = await callback();
      isTransactionCommitted = true;
      return result;
    });
    isTransactionCommitted = false;
    dependencies = {
      supervisingEventsRepository,
      assessmentRepository,
      candidateRepository,
      certificationCourseRepository,
      certificationCourseInfoRepository,
      assessmentSheetRepository,
      candidateAuthorizationAdapter,
      sessionAdapter,
      versionApi,
      certificationBadgesService,
      verifyCertificateCodeService,
    };
  });

  context('when no candidate found for given user and session', function () {
    it('should throw a UnexpectedUserAccountError', async function () {
      // given
      candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(null);

      // when
      const error = await catchErr(startOrResumeCertification)({
        accessCode: 'RIGHTCODE',
        sessionId: 1,
        userId: 2,
        clientTimezone,
        ...dependencies,
      });

      // then
      expect(error).to.be.instanceOf(UnexpectedUserAccountError);
    });
  });

  context('when candidate exists but is not authorized to start or resume the test', function () {
    it('should throw a UnexpectedUserAccountError', async function () {
      // given
      const candidateAuthorization = domainBuilder.certification.evaluation
        .candidateAuthorizationBuilder()
        .reconciled({ userId: 2 })
        .withSession({ sessionId: 1, accessCode: 'WRONG' })
        .asAuthorizedToStart()
        .subscribedTo({ framework: Frameworks.CORE, isCenterHabilitated: true })
        .build();
      candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(candidateAuthorization);

      // when
      const error = await catchErr(startOrResumeCertification)({
        accessCode: 'RIGHTCODE',
        sessionId: 1,
        userId: 2,
        clientTimezone,
        ...dependencies,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
    });
  });

  context('when candidate is authorized but has exceeded test duration for their ongoing test', function () {
    it('throws a CertificationDurationExceededError and force finishes the ongoing test', async function () {
      // given
      const candidateAuthorization = domainBuilder.certification.evaluation
        .candidateAuthorizationBuilder()
        .reconciled({ userId: 2 })
        .withSession({ sessionId: 1, accessCode: 'RIGHTCODE' })
        .asAuthorizedToStart()
        .subscribedTo({ framework: Frameworks.CORE, isCenterHabilitated: true })
        .hasACertification({ certificationId: 3, hasExceededCertificationDuration: true })
        .build();
      const assessmentSheetBeforeUpdate = domainBuilder.certification.evaluation.buildAssessmentSheet({
        certificationCourseId: 3,
        assessmentId: 4,
        userId: 2,
        state: Assessment.states.STARTED,
        assessmentUpdatedAt: new Date('2021-01-01'),
      });
      candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(candidateAuthorization);
      assessmentSheetRepository.findByCertificationCourseId.withArgs(3).resolves(assessmentSheetBeforeUpdate);
      assessmentSheetRepository.update.resolves();

      // when
      const error = await catchErr(startOrResumeCertification)({
        accessCode: 'RIGHTCODE',
        sessionId: 1,
        userId: 2,
        clientTimezone,
        ...dependencies,
      });

      // then
      expect(error).to.be.instanceOf(CertificationDurationExceededError);
      sinon.assert.calledWith(
        assessmentSheetRepository.update,
        domainBuilder.certification.evaluation.buildAssessmentSheet({
          certificationCourseId: 3,
          assessmentId: 4,
          userId: 2,
          state: Assessment.states.ENDED_DUE_TO_DURATION_EXCEEDED,
          assessmentUpdatedAt: now,
        }),
      );
    });
  });

  context('when candidate has already a test started', function () {
    it('returns the existing test and tells the session API that candidate resumed', async function () {
      // given
      const candidateAuthorization = domainBuilder.certification.evaluation
        .candidateAuthorizationBuilder()
        .reconciled({ userId: 2, at: new Date('2022-02-02') })
        .withSession({ sessionId: 1, accessCode: 'RIGHTCODE' })
        .asAuthorizedToStart()
        .subscribedTo({ framework: Frameworks.CORE, isCenterHabilitated: true })
        .hasACertification({ certificationId: 3, hasExceededCertificationDuration: false })
        .build();
      candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(candidateAuthorization);
      const expectedCertificationCourseInfo = domainBuilder.certification.evaluation
        .certificationCourseInfoBuilder()
        .withNbChallenges(99)
        .asAdjustedForAccessibility()
        .withParameters({ id: 3, candidateId: 4 })
        .build();
      certificationCourseInfoRepository.findByUserIdAndSessionId
        .withArgs({
          userId: 2,
          sessionId: 1,
        })
        .resolves(expectedCertificationCourseInfo);
      sessionAdapter.onCertificationStartedOrResumed.resolves();

      // when
      const result = await startOrResumeCertification({
        accessCode: 'RIGHTCODE',
        sessionId: 1,
        userId: 2,
        clientTimezone,
        ...dependencies,
      });

      // then
      const expectedCertificationCourse = domainBuilder.buildCertificationCourse({ id: 3 });
      expectedCertificationCourse._isAdjustedForAccessibility = true;
      expectedCertificationCourse._numberOfChallenges = 99;
      expect(result.hasResumed).to.be.true;
      sinon.assert.calledOnceWithExactly(supervisingEventsRepository.notifySessionChanged, { sessionId: 1 });
      expect(result.certificationCourseInfo).to.deep.equal(expectedCertificationCourseInfo);
      sinon.assert.calledWith(sessionAdapter.onCertificationStartedOrResumed, {
        candidateId: 4,
        certificationId: 3,
        sessionId: 1,
        timezone: clientTimezone,
      });
    });
  });

  context('when candidate is about to start a test chosing a locale not supported', function () {
    it('throws a LanguageNotSupportedError', async function () {
      // given
      const candidateAuthorization = domainBuilder.certification.evaluation
        .candidateAuthorizationBuilder()
        .reconciled({ userId: 2, at: new Date('2022-02-02') })
        .withSession({ sessionId: 1, accessCode: 'RIGHTCODE' })
        .asAuthorizedToStart()
        .subscribedTo({ framework: Frameworks.CORE, isCenterHabilitated: true })
        .build();
      candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(candidateAuthorization);
      versionApi.getByFrameworkAndDate
        .withArgs({ framework: Frameworks.CORE, date: new Date('2022-02-02') })
        .resolves({ id: 5, challengesConfiguration: { maximumAssessmentLength: 99 } });
      certificationCourseInfoRepository.findByUserIdAndSessionId
        .withArgs({
          userId: 2,
          sessionId: 1,
        })
        .resolves(null);

      // when
      const err = await catchErr(startOrResumeCertification)({
        accessCode: 'RIGHTCODE',
        sessionId: 1,
        userId: 2,
        locale: 'es-ES',
        clientTimezone,
        ...dependencies,
      });

      // then
      expect(err).to.be.instanceOf(LanguageNotSupportedError);
    });
  });

  context('when candidate starts the test successfully', function () {
    it('returns the created test', async function () {
      // given
      const candidateAuthorization = domainBuilder.certification.evaluation
        .candidateAuthorizationBuilder()
        .reconciled({ userId: 2, at: new Date('2022-02-02') })
        .withSession({ sessionId: 1, accessCode: 'RIGHTCODE' })
        .asAuthorizedToStart()
        .subscribedTo({ framework: Frameworks.CORE, isCenterHabilitated: true })
        .build();
      candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(candidateAuthorization);
      const candidate = domainBuilder.certification.evaluation.buildCandidate({
        id: 4,
        firstName: 'Lolo',
        accessibilityAdjustmentNeeded: true,
      });
      candidateRepository.findByUserIdAndSessionId.withArgs({ userId: 2, sessionId: 1 }).resolves(candidate);
      versionApi.getByFrameworkAndDate
        .withArgs({ framework: Frameworks.CORE, date: new Date('2022-02-02') })
        .resolves({ id: 5, challengesConfiguration: { maximumAssessmentLength: 99 } });
      certificationCourseInfoRepository.findByUserIdAndSessionId
        .withArgs({
          userId: 2,
          sessionId: 1,
        })
        .resolves(null);
      const savedCertificationCourse = domainBuilder.buildCertificationCourse({
        id: 10,
      });
      certificationCourseRepository.save.resolves(savedCertificationCourse);
      const savedAssessment = domainBuilder.buildAssessment({ id: 11 });
      assessmentRepository.save.resolves(savedAssessment);
      sessionAdapter.onCertificationStartedOrResumed.resolves();
      const expectedCertificationCourseInfo = domainBuilder.certification.evaluation
        .certificationCourseInfoBuilder()
        .withNbChallenges(99)
        .asAdjustedForAccessibility()
        .withParameters({ id: 10, candidateId: 4 })
        .build();
      certificationCourseInfoRepository.find.withArgs(10).resolves(expectedCertificationCourseInfo);

      let wasCommittedWhenNotified;
      supervisingEventsRepository.notifySessionChanged.callsFake(() => {
        wasCommittedWhenNotified = isTransactionCommitted;
      });

      // when
      const result = await startOrResumeCertification({
        accessCode: 'RIGHTCODE',
        sessionId: 1,
        userId: 2,
        clientTimezone,
        ...dependencies,
      });

      // then
      sinon.assert.calledOnceWithExactly(supervisingEventsRepository.notifySessionChanged, { sessionId: 1 });
      expect(wasCommittedWhenNotified).to.be.true;
      expect(result.hasResumed).to.be.false;
      expect(result.certificationCourseInfo).to.deep.equal(expectedCertificationCourseInfo);
      sinon.assert.calledWith(sessionAdapter.onCertificationStartedOrResumed, {
        candidateId: 4,
        certificationId: 10,
        sessionId: 1,
        timezone: clientTimezone,
      });
      sinon.assert.calledWith(
        certificationCourseRepository.save,
        sinon.match({
          certificationCourse: sinon.match({
            _isAdjustedForAccessibility: true,
            _firstName: 'Lolo',
            versionId: 5,
            _version: AlgorithmEngineVersion.V3,
            framework: Frameworks.CORE,
            _lang: 'fr-fr',
            _verificationCode: 'FAKECODE',
          }),
        }),
      );
    });
  });

  context('CLEA', function () {
    context('when candidate starts CLEA test but was not eligible', function () {
      it('returns the created test on CORE framework', async function () {
        // given
        const candidateAuthorization = domainBuilder.certification.evaluation
          .candidateAuthorizationBuilder()
          .reconciled({ userId: 2, at: new Date('2022-02-02') })
          .withSession({ sessionId: 1, accessCode: 'RIGHTCODE' })
          .asAuthorizedToStart()
          .subscribedTo({ framework: Frameworks.CLEA, isCenterHabilitated: true })
          .build();
        candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(candidateAuthorization);
        const candidate = domainBuilder.certification.evaluation.buildCandidate({
          id: 4,
          firstName: 'Lolo',
          accessibilityAdjustmentNeeded: true,
        });
        candidateRepository.findByUserIdAndSessionId.withArgs({ userId: 2, sessionId: 1 }).resolves(candidate);
        versionApi.getByFrameworkAndDate
          .withArgs({ framework: Frameworks.CLEA, date: new Date('2022-02-02') })
          .resolves({ id: 5, challengesConfiguration: { maximumAssessmentLength: 99 } });
        certificationCourseInfoRepository.findByUserIdAndSessionId
          .withArgs({
            userId: 2,
            sessionId: 1,
          })
          .resolves(null);
        const savedCertificationCourse = domainBuilder.buildCertificationCourse({
          id: 10,
        });
        certificationCourseRepository.save.resolves(savedCertificationCourse);
        const savedAssessment = domainBuilder.buildAssessment({ id: 11 });
        assessmentRepository.save.resolves(savedAssessment);
        sessionAdapter.onCertificationStartedOrResumed.resolves();
        certificationBadgesService.findStillValidBadgeAcquisitions.withArgs({ userId: 2 }).resolves([]);
        const expectedCertificationCourseInfo = domainBuilder.certification.evaluation
          .certificationCourseInfoBuilder()
          .withNbChallenges(99)
          .asAdjustedForAccessibility()
          .withParameters({ id: 10, candidateId: 4 })
          .build();
        certificationCourseInfoRepository.find.withArgs(10).resolves(expectedCertificationCourseInfo);

        // when
        const result = await startOrResumeCertification({
          accessCode: 'RIGHTCODE',
          sessionId: 1,
          userId: 2,
          clientTimezone,
          ...dependencies,
        });

        // then
        expect(result.hasResumed).to.be.false;
        expect(result.certificationCourseInfo).to.deep.equal(expectedCertificationCourseInfo);
        sinon.assert.calledWith(sessionAdapter.onCertificationStartedOrResumed, {
          candidateId: 4,
          certificationId: 10,
          sessionId: 1,
          timezone: clientTimezone,
        });
        sinon.assert.calledWith(
          certificationCourseRepository.save,
          sinon.match({
            certificationCourse: sinon.match({
              _isAdjustedForAccessibility: true,
              _firstName: 'Lolo',
              versionId: 5,
              _version: AlgorithmEngineVersion.V3,
              framework: Frameworks.CORE,
              _lang: 'fr-fr',
              _verificationCode: 'FAKECODE',
            }),
          }),
        );
      });
    });

    context('when candidate starts CLEA test and is eligible', function () {
      it('returns the created test on CLEA framework', async function () {
        // given
        const candidateAuthorization = domainBuilder.certification.evaluation
          .candidateAuthorizationBuilder()
          .reconciled({ userId: 2, at: new Date('2022-02-02') })
          .withSession({ sessionId: 1, accessCode: 'RIGHTCODE' })
          .asAuthorizedToStart()
          .subscribedTo({ framework: Frameworks.CLEA, isCenterHabilitated: true })
          .build();
        candidateAuthorizationAdapter.find.withArgs({ userId: 2, sessionId: 1 }).resolves(candidateAuthorization);
        const candidate = domainBuilder.certification.evaluation.buildCandidate({
          id: 4,
          firstName: 'Lolo',
          accessibilityAdjustmentNeeded: true,
        });
        candidateRepository.findByUserIdAndSessionId.withArgs({ userId: 2, sessionId: 1 }).resolves(candidate);
        versionApi.getByFrameworkAndDate
          .withArgs({ framework: Frameworks.CLEA, date: new Date('2022-02-02') })
          .resolves({ id: 5, challengesConfiguration: { maximumAssessmentLength: 99 } });
        certificationCourseInfoRepository.findByUserIdAndSessionId
          .withArgs({
            userId: 2,
            sessionId: 1,
          })
          .resolves(null);
        const savedCertificationCourse = domainBuilder.buildCertificationCourse({
          id: 10,
        });
        certificationCourseRepository.save.resolves(savedCertificationCourse);
        const savedAssessment = domainBuilder.buildAssessment({ id: 11 });
        assessmentRepository.save.resolves(savedAssessment);
        sessionAdapter.onCertificationStartedOrResumed.resolves();
        certificationBadgesService.findStillValidBadgeAcquisitions.withArgs({ userId: 2 }).resolves([
          {
            complementaryCertificationId: 'CLEA CERTIF ID',
            complementaryCertificationBadgeId: 'CLEA BADGE ID',
            complementaryCertificationKey: Frameworks.CLEA,
          },
        ]);
        const expectedCertificationCourseInfo = domainBuilder.certification.evaluation
          .certificationCourseInfoBuilder()
          .withNbChallenges(99)
          .asAdjustedForAccessibility()
          .withParameters({ id: 10, candidateId: 4 })
          .build();
        certificationCourseInfoRepository.find.withArgs(10).resolves(expectedCertificationCourseInfo);

        // when
        const result = await startOrResumeCertification({
          accessCode: 'RIGHTCODE',
          sessionId: 1,
          userId: 2,
          clientTimezone,
          ...dependencies,
        });

        // then
        expect(result.hasResumed).to.be.false;
        expect(result.certificationCourseInfo).to.deep.equal(expectedCertificationCourseInfo);
        sinon.assert.calledWith(sessionAdapter.onCertificationStartedOrResumed, {
          candidateId: 4,
          certificationId: 10,
          sessionId: 1,
          timezone: clientTimezone,
        });
        sinon.assert.calledWith(
          certificationCourseRepository.save,
          sinon.match({
            certificationCourse: sinon.match({
              _isAdjustedForAccessibility: true,
              _firstName: 'Lolo',
              versionId: 5,
              _version: AlgorithmEngineVersion.V3,
              framework: Frameworks.CLEA,
              _lang: 'fr-fr',
              _verificationCode: 'FAKECODE',
              _complementaryCertificationCourse: sinon.match({
                complementaryCertificationId: 'CLEA CERTIF ID',
                complementaryCertificationBadgeId: 'CLEA BADGE ID',
              }),
            }),
          }),
        );
      });
    });
  });
});
