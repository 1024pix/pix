import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

module('Unit | Model | v3-certification-course-details-for-administration', function (hooks) {
  setupTest(hooks);

  module('#numberOfOkAnswers', function () {
    test('it should return the number of OK answers', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certificationChallengeDetails = store.createRecord('v3-certification-course-details-for-administration', {
        certificationChallengesForAdministration: createChallengesForAdministration(
          ['ok', 'ok', 'ko', 'aband', null],
          store,
        ),
      });

      // when
      const result = certificationChallengeDetails.numberOfOkAnswers;

      // then
      assert.strictEqual(result, 2);
    });
  });

  module('#numberOfKoAnswers', function () {
    test('it should return the number of KO answers', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certificationChallengeDetails = store.createRecord('v3-certification-course-details-for-administration', {
        certificationChallengesForAdministration: createChallengesForAdministration(
          ['ko', 'ok', 'ko', 'aband', null],
          store,
        ),
      });

      // when
      const result = certificationChallengeDetails.numberOfKoAnswers;

      // then
      assert.strictEqual(result, 2);
    });
  });

  module('#numberOfAbandAnswers', function () {
    test('it should return the number of abandonned answers', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certificationChallengeDetails = store.createRecord('v3-certification-course-details-for-administration', {
        certificationChallengesForAdministration: createChallengesForAdministration(
          ['aband', 'ok', 'ko', 'aband', null],
          store,
        ),
      });

      // when
      const result = certificationChallengeDetails.numberOfAbandAnswers;

      // then
      assert.strictEqual(result, 2);
    });
  });

  module('#numberOfValidatedLiveAlerts', function () {
    test('it should return the number of challenges with validated live alerts', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certificationChallengeDetails = store.createRecord('v3-certification-course-details-for-administration', {
        certificationChallengesForAdministration: createChallengesForAdministration(
          [null, 'ok', null, 'ok', null],
          store,
        ),
      });

      // when
      const result = certificationChallengeDetails.numberOfValidatedLiveAlerts;

      // then
      assert.strictEqual(result, 3);
    });
  });

  module('#duration', function () {
    [
      {
        assessmentState: 'completed',
        lastAnswerAt: new Date('2023-01-13T08:05:00Z'),
      },
      {
        assessmentState: 'endedByInvigilator',
        lastAnswerAt: new Date('2023-01-13T08:05:00Z'),
      },
      {
        assessmentState: 'endedDueToFinalization',
        lastAnswerAt: new Date('2023-01-13T08:05:00Z'),
      },
    ].forEach(({ assessmentState, lastAnswerAt }) => {
      module(`when session is ${assessmentState}`, function () {
        test('it should return the duration based on completion time', function (assert) {
          // given
          const store = this.owner.lookup('service:store');
          const certificationChallengeDetails = store.createRecord(
            'v3-certification-course-details-for-administration',
            {
              assessmentState,
              createdAt: new Date('2023-01-13T08:00:00Z'),
              lastAnswerAt,
            },
          );

          // when
          const resultInMilliseconds = certificationChallengeDetails.duration;

          // then
          const fiveMinutesInMilliseconds = 300000;
          assert.strictEqual(resultInMilliseconds, fiveMinutesInMilliseconds);
        });
      });
    });
  });

  module('#hasExceededTimeLimit', function () {
    [
      { lastAnswerAt: new Date('2023-01-13T10:15:00Z'), expected: false },
      { lastAnswerAt: new Date('2023-01-13T10:15:01Z'), expected: true },
    ].forEach(({ lastAnswerAt, expected }) => {
      test(`it should return ${expected} when last answer is at ${lastAnswerAt.toISOString()} for a maximum duration of 2h15`, function (assert) {
        // given
        const store = this.owner.lookup('service:store');
        const certificationCourseDetails = store.createRecord('v3-certification-course-details-for-administration', {
          createdAt: new Date('2023-01-13T08:00:00Z'),
          lastAnswerAt,
          maximumDurationInMs: 135 * 60 * 1000,
        });

        // when / then
        assert.strictEqual(certificationCourseDetails.hasExceededTimeLimit, expected);
      });
    });
  });
});

function createChallengesForAdministration(answerStatuses, store) {
  return answerStatuses.map((answerStatus, index) =>
    store.createRecord('certification-challenges-for-administration', {
      id: String(index),
      answerStatus,
      validatedLiveAlert: !answerStatus,
    }),
  );
}
