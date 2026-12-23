import { expect } from 'chai';
import sinon from 'sinon';

import {
  notifyAssessmentChanged,
  notifyCandidateChanged,
  notifySessionChanged,
  subscribeToSession,
} from '../../../../../../src/certification/shared/infrastructure/repositories/supervising-events-repository.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Certification | Shared | Integration | Infrastructure | Repositories | supervising-events', function () {
  let assessmentId: number;
  let sessionId: number;
  let otherSessionId: number;
  let unsubscribes: Array<() => void>;

  beforeEach(async function () {
    unsubscribes = [];
    sessionId = databaseBuilder.factory.buildSession().id;
    otherSessionId = databaseBuilder.factory.buildSession().id;
    const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId }).id;
    assessmentId = databaseBuilder.factory.buildAssessment({ certificationCourseId }).id;
    await databaseBuilder.commit();
  });

  afterEach(function () {
    unsubscribes.forEach((unsubscribe) => unsubscribe());
  });

  it('should only notify the subscribers of the session of the assessment', async function () {
    // given
    const { promise: notified, resolve: onSessionUpdated } = Promise.withResolvers<void>();
    const onOtherSessionUpdated = sinon.stub();
    unsubscribes.push(subscribeToSession({ sessionId, onSessionUpdated }));
    unsubscribes.push(subscribeToSession({ sessionId: otherSessionId, onSessionUpdated: onOtherSessionUpdated }));

    // when
    await notifyAssessmentChanged({ assessmentId });

    // then
    await notified;
    expect(onOtherSessionUpdated.callCount).to.equal(0);
  });

  it('should notify the subscribers of the session of the candidate', async function () {
    // given
    const candidateId = databaseBuilder.factory.buildCertificationCandidate({ sessionId }).id;
    await databaseBuilder.commit();
    const { promise: notified, resolve: onSessionUpdated } = Promise.withResolvers<void>();
    unsubscribes.push(subscribeToSession({ sessionId, onSessionUpdated }));

    // when
    await notifyCandidateChanged({ candidateId });

    // then
    await notified;
  });

  it('should notify the subscribers of the given session', async function () {
    // given
    const { promise: notified, resolve: onSessionUpdated } = Promise.withResolvers<void>();
    unsubscribes.push(subscribeToSession({ sessionId, onSessionUpdated }));

    // when
    notifySessionChanged({ sessionId });

    // then
    await notified;
  });

  it('should not notify anymore after unsubscribing', async function () {
    // given
    const { promise: notified, resolve: onSessionUpdated } = Promise.withResolvers<void>();
    const onUnsubscribed = sinon.stub();
    const unsubscribe = subscribeToSession({ sessionId, onSessionUpdated: onUnsubscribed });
    unsubscribes.push(subscribeToSession({ sessionId, onSessionUpdated }));

    // when
    unsubscribe();
    await notifyAssessmentChanged({ assessmentId });

    // then
    await notified;
    expect(onUnsubscribed.callCount).to.equal(0);
  });

  it('should not fail when the assessment is not a certification one', async function () {
    await expect(notifyAssessmentChanged({ assessmentId: 0 })).to.be.fulfilled;
  });
});
