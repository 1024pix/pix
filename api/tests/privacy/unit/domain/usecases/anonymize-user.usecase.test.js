import { expect } from 'chai';
import sinon from 'sinon';

import { anonymizeUsers } from '../../../../../src/privacy/domain/usecases/anonymize-users.usecase.js';
import { UserAlreadyAnonymizedError } from '../../../../../src/shared/domain/errors.js';
import { AnonymizeUsersEvent } from '../../../../../src/shared/domain/events/AnonymizeUsersEvent.js';
import { AuditLoggingJob } from '../../../../../src/shared/domain/models/jobs/AuditLoggingJob.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Unit | Privacy | Domain | usecases | anonymize users', function () {
  let userRepository, eventJobPublisherService, auditLoggingJobRepository;
  let clock;
  const now = new Date('2026-12-02T10:00:00Z');

  beforeEach(function () {
    clock = sinon.useFakeTimers({ now, toFake: ['Date'] });

    userRepository = {
      getByIds: sinon.stub(),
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
    const userIds = [1234, 7890];
    const updatedByUserId = 456;
    userRepository.getByIds.resolves([
      { id: 1234, hasBeenAnonymised: false },
      { id: 7890, hasBeenAnonymised: false },
    ]);
    const event = new AnonymizeUsersEvent({ userIds, updatedByUserId });

    // when
    await anonymizeUsers({
      userIds,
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
    const userIds = [1234, 7890];
    const updatedByUserId = 456;
    userRepository.getByIds.resolves([
      { id: 1234, hasBeenAnonymised: false },
      { id: 7890, hasBeenAnonymised: false },
    ]);

    // when
    await anonymizeUsers({
      userIds,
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
        targetUserIds: userIds,
      }),
    );
  });

  context('when a user has already been anonymized', function () {
    it('throws a UserAlreadyAnonymizedError and does not publish an event', async function () {
      // given
      const userIds = [1234, 7890];
      const updatedByUserId = 456;
      userRepository.getByIds.resolves([
        { id: 1234, hasBeenAnonymised: false },
        { id: 7890, hasBeenAnonymised: true },
      ]);

      // when
      const error = await catchErr(anonymizeUsers)({
        userIds,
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
      const userIds = [1234, 7890];
      const updatedByUserId = 456;
      const event = new AnonymizeUsersEvent({ userIds, updatedByUserId });

      // when
      await anonymizeUsers({
        userIds,
        updatedByUserId,
        force: true,
        userRepository,
        eventJobPublisherService,
        auditLoggingJobRepository,
      });

      // then
      expect(userRepository.getByIds).to.not.have.been.called;
      expect(eventJobPublisherService.publishEvent).to.have.been.calledOnceWithExactly(event);
      expect(auditLoggingJobRepository.performAsync).to.have.been.calledOnce;
    });
  });
});
