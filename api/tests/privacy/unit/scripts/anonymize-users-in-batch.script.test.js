import { expect } from 'chai';
import sinon from 'sinon';

import { AnonymizeUsersInBatchScript } from '../../../../src/privacy/scripts/anonymize-users-in-batch.script.js';
import { UserNotFoundError } from '../../../../src/shared/domain/errors.js';

describe('Unit | Privacy | Scripts | Anonymize users in batch', function () {
  let script;
  let logger;
  let anonymizeUsers;
  let jobClient;
  let userRepository;

  beforeEach(function () {
    script = new AnonymizeUsersInBatchScript();
    logger = {
      info: sinon.spy(),
      error: sinon.spy(),
    };
    anonymizeUsers = sinon.stub();
    jobClient = { initialize: sinon.stub(), stop: sinon.stub() };
    userRepository = { get: sinon.stub().resolves({ id: 1234 }) };
  });

  describe('#handle', function () {
    context('when the anonymizer user does not exist', function () {
      it('throws an error and does not anonymize any user', async function () {
        // given
        const error = new UserNotFoundError('User not found for ID 1234');
        userRepository.get.withArgs(1234).rejects(error);

        // when // then
        await expect(
          script.handle({
            options: {
              dryRun: false,
              anonymizerId: 1234,
            },
            logger,
            anonymizeUsers,
            userRepository,
            jobClient,
            delay: 0,
          }),
        ).to.be.rejectedWith(error);

        expect(anonymizeUsers).to.not.have.been.called;
        expect(jobClient.initialize).to.not.have.been.called;
      });
    });

    context('dryRun mode', function () {
      it('displays the dryRun message', async function () {
        // given
        const chunks = [[{ userId: 1 }, { userId: 2 }], [{ userId: 3 }]];

        // when
        await script.handle({
          options: {
            file: async (callback) => {
              while (chunks.length) await callback(chunks.shift());
            },
            dryRun: true,
            anonymizerId: 1234,
          },
          logger,
          anonymizeUsers,
          userRepository,
          jobClient,
          delay: 0,
        });

        // then
        expect(logger.info).to.have.been.calledWith(`DryRun mode, 3 user accounts to be processed.`);
      });
    });

    context('without dryRun mode', function () {
      it('returns anonymizes successfully', async function () {
        // given
        const chunks = [[{ userId: 1 }, { userId: 2 }], [{ userId: 3 }]];
        anonymizeUsers.onCall(0).resolves(2);
        anonymizeUsers.onCall(1).resolves(1);

        // when
        await script.handle({
          options: {
            file: async (callback) => {
              while (chunks.length) await callback(chunks.shift());
            },
            dryRun: false,
            anonymizerId: 1234,
          },
          logger,
          anonymizeUsers,
          userRepository,
          jobClient,
          delay: 0,
        });

        // then
        expect(userRepository.get).to.have.been.calledOnceWithExactly(1234);
        expect(anonymizeUsers).to.have.been.calledTwice;
        expect(anonymizeUsers).to.have.been.calledWithExactly({
          userIds: [1, 2],
          updatedByUserId: 1234,
          force: undefined,
        });
        expect(anonymizeUsers).to.have.been.calledWithExactly({
          userIds: [3],
          updatedByUserId: 1234,
          force: undefined,
        });
        expect(logger.info).to.have.been.calledWith('3 user accounts processed successfully.');
      });

      context('with the force option', function () {
        it('passes the force option to the usecase', async function () {
          // given
          const chunks = [[{ userId: 1 }, { userId: 2 }], [{ userId: 3 }]];
          anonymizeUsers.onCall(0).resolves(2);
          anonymizeUsers.onCall(1).resolves(1);
          // when
          await script.handle({
            options: {
              file: async (callback) => {
                while (chunks.length) await callback(chunks.shift());
              },
              anonymizerId: 1234,
              force: true,
              dryRun: false,
            },
            logger,
            anonymizeUsers,
            userRepository,
            jobClient,
            delay: 0,
          });

          // then
          expect(anonymizeUsers).to.have.been.calledTwice;
          expect(anonymizeUsers).to.have.been.calledWithExactly({
            userIds: [1, 2],
            updatedByUserId: 1234,
            force: true,
          });
          expect(anonymizeUsers).to.have.been.calledWithExactly({
            userIds: [3],
            updatedByUserId: 1234,
            force: true,
          });
        });
      });

      context('when there are errors', function () {
        it('continues the process and reports the errors', async function () {
          // given
          const chunks = [[{ userId: 1 }, { userId: 2 }], [{ userId: 3 }]];
          const error = new Error('An error occurred');
          anonymizeUsers.onCall(0).rejects(error);
          anonymizeUsers.onCall(1).resolves(1);

          // when // then
          await expect(
            script.handle({
              options: {
                file: async (callback) => {
                  while (chunks.length) await callback(chunks.shift());
                },
                dryRun: false,
                anonymizerId: 1234,
              },
              logger,
              anonymizeUsers,
              userRepository,
              jobClient,
              delay: 0,
            }),
          ).to.be.rejectedWith('There was some errors during the process.');

          // then
          expect(anonymizeUsers).to.have.been.calledTwice;
          expect(logger.error).to.have.been.calledOnceWithExactly({ err: error }, 'Error in chunk 1');
          expect(logger.info).to.have.been.calledWithExactly('1 user accounts processed successfully.');
          expect(script.succeededLines).to.equal(1);
        });
      });
    });
  });
});
