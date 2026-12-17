import { expect } from 'chai';
import sinon from 'sinon';

import { anonymizeUsers } from '../../../../../src/privacy/domain/usecases/anonymize-users.usecase.js';
import { AnonymizeUsersEvent } from '../../../../../src/shared/domain/events/AnonymizeUsersEvent.js';
import { AuditLoggingJob } from '../../../../../src/shared/domain/models/jobs/AuditLoggingJob.js';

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
    const anonymizedCount = await anonymizeUsers({
      userIds,
      updatedByUserId,
      userRepository,
      eventJobPublisherService,
      auditLoggingJobRepository,
    });

    // then
    expect(anonymizedCount).to.equal(2);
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
    it('skips this user and publishes an event with rest of users', async function () {
      // given
      const userIds = [1234, 7890];
      const updatedByUserId = 456;
      userRepository.getByIds.resolves([
        { id: 1234, hasBeenAnonymised: false },
        { id: 7890, hasBeenAnonymised: true },
      ]);
      const event = new AnonymizeUsersEvent({ userIds: [1234], updatedByUserId });

      // when
      const anonymizedCount = await anonymizeUsers({
        userIds,
        updatedByUserId,
        userRepository,
        eventJobPublisherService,
        auditLoggingJobRepository,
      });

      // then
      expect(anonymizedCount).to.equal(1);
      expect(eventJobPublisherService.publishEvent).to.have.been.calledOnceWithExactly(event);
      expect(auditLoggingJobRepository.performAsync).to.have.been.calledOnce;
    });

    context('with the force option', function () {
      it('publishes an event with all users', async function () {
        // given
        const userIds = [1234, 7890];
        const updatedByUserId = 456;
        userRepository.getByIds.resolves([
          { id: 1234, hasBeenAnonymised: false },
          { id: 7890, hasBeenAnonymised: true },
        ]);
        const event = new AnonymizeUsersEvent({ userIds, updatedByUserId });

        // when
        const anonymizedCount = await anonymizeUsers({
          userIds,
          updatedByUserId,
          force: true,
          userRepository,
          eventJobPublisherService,
          auditLoggingJobRepository,
        });

        // then
        expect(anonymizedCount).to.equal(2);
        expect(eventJobPublisherService.publishEvent).to.have.been.calledOnceWithExactly(event);
        expect(auditLoggingJobRepository.performAsync).to.have.been.calledOnce;
      });
    });
  });

  context('when all users are already anonymized', function () {
    it('does not publish an event', async function () {
      // given
      const userIds = [1234, 7890];
      const updatedByUserId = 456;
      userRepository.getByIds.resolves([
        { id: 1234, hasBeenAnonymised: true },
        { id: 7890, hasBeenAnonymised: true },
      ]);

      // when
      const anonymizedCount = await anonymizeUsers({
        userIds,
        updatedByUserId,
        userRepository,
        eventJobPublisherService,
        auditLoggingJobRepository,
      });

      // then
      expect(anonymizedCount).to.equal(0);
      expect(eventJobPublisherService.publishEvent).not.to.have.been.called;
      expect(auditLoggingJobRepository.performAsync).not.to.have.been.called;
    });
  });
});
