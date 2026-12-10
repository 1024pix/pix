import { expect } from 'chai';
import sinon from 'sinon';

import { anonymizeUser } from '../../../../../src/privacy/domain/usecases/anonymize-user.usecase.js';
import { UserAlreadyAnonymizedError } from '../../../../../src/shared/domain/errors.js';
import { AnonymizeUsersEvent } from '../../../../../src/shared/domain/events/AnonymizeUsersEvent.js';
import { AuditLoggingJob } from '../../../../../src/shared/domain/models/jobs/AuditLoggingJob.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Unit | Privacy | Domain | usecases | anonymize user', function () {
  let userRepository, eventJobPublisherService, auditLoggingJobRepository;
  let clock;
  const now = new Date('2026-12-02T10:00:00Z');

  beforeEach(function () {
    clock = sinon.useFakeTimers({ now, toFake: ['Date'] });

    userRepository = {
      get: sinon.stub(),
    };

    eventJobPublisherService = {
      publishEvent: sinon.stub(),
    };

    auditLoggingJobRepository = {
      performAsync: sinon.stub(),
    };
  });

  afterEach(function () {
    clock.restore();
  });

  it('publishes an event', async function () {
    // given
    const userId = 1234;
    const updatedByUserId = 456;
    userRepository.get.resolves({ id: userId, hasBeenAnonymised: false });
    const event = new AnonymizeUsersEvent({ userId, updatedByUserId });

    // when
    await anonymizeUser({
      userId,
      updatedByUserId,
      userRepository,
      eventJobPublisherService,
      auditLoggingJobRepository,
    });

    // then
    expect(eventJobPublisherService.publishEvent).to.have.been.calledOnceWithExactly(event);
  });

  it('logs anonymization through the AuditLoggingJob with SCRIPT client and SUPER_ADMIN role', async function () {
    // given
    const userId = 1234;
    const updatedByUserId = 456;
    userRepository.get.resolves({ id: userId, hasBeenAnonymised: false });

    // when
    await anonymizeUser({
      userId,
      updatedByUserId,
      userRepository,
      eventJobPublisherService,
      auditLoggingJobRepository,
    });

    // then
    expect(auditLoggingJobRepository.performAsync).to.have.been.calledOnceWithExactly(
      new AuditLoggingJob({
        client: 'SCRIPT',
        action: 'ANONYMIZATION',
        role: 'SUPER_ADMIN',
        userId: updatedByUserId,
        targetUserIds: [userId],
      }),
    );
  });

  context('when the user has already been anonymized', function () {
    it('throws a UserAlreadyAnonymizedError and does not publish an event', async function () {
      // given
      const userId = 1234;
      const updatedByUserId = 456;
      userRepository.get.resolves({ id: userId, hasBeenAnonymised: true });

      // when
      const error = await catchErr(anonymizeUser)({
        userId,
        updatedByUserId,
        userRepository,
        eventJobPublisherService,
        auditLoggingJobRepository,
      });

      // then
      expect(error).to.be.instanceOf(UserAlreadyAnonymizedError);
      expect(eventJobPublisherService.publishEvent).to.not.have.been.called;
      expect(auditLoggingJobRepository.performAsync).to.not.have.been.called;
    });
  });

  context('with the force option', function () {
    it('does not fetch the user and publishes an event', async function () {
      // given
      const userId = 1234;
      const updatedByUserId = 456;
      const event = new AnonymizeUsersEvent({ userId, updatedByUserId });

      // when
      await anonymizeUser({
        userId,
        updatedByUserId,
        force: true,
        userRepository,
        eventJobPublisherService,
        auditLoggingJobRepository,
      });

      // then
      expect(userRepository.get).to.not.have.been.called;
      expect(eventJobPublisherService.publishEvent).to.have.been.calledOnceWithExactly(event);
      expect(auditLoggingJobRepository.performAsync).to.have.been.calledOnce;
    });
  });
});
