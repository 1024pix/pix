import { expect } from 'chai';

import {
  UsernameAssignerService,
  UsernameGeneratorService,
} from '../../../../../src/identity-access-management/domain/services/username-assigner-service.ts';
import * as userRepository from '../../../../../src/identity-access-management/infrastructure/repositories/user.repository.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';

describe('Integration | Identity Access Management | Services | username-assigner-service', function () {
  describe('UsernameGeneratorService', function () {
    describe('generateAvailableUsernames', function () {
      it('generates available usernames', async function () {
        // given
        databaseBuilder.factory.buildUser.withRawPassword({
          firstName: 'Holly',
          lastName: 'Garchie',
          email: 'holly-garchie@example.net',
          username: 'kay.lidiote0102',
        });
        await databaseBuilder.commit();

        // when
        const usernameGenerator = new UsernameGeneratorService({ userRepository, generateCode: () => 'XXXX' });
        const usernamesByUserId = await usernameGenerator.generateAvailableUsernames(
          [
            {
              firstName: 'Kay',
              lastName: 'Lidiote',
              birthdate: '2000-02-01',
            },
            {
              firstName: 'Laurent',
              lastName: 'Bar',
              birthdate: '1982-02-01',
            },
          ],
          (input) => input.firstName,
        );

        // then
        expect(usernamesByUserId.get('Kay')).to.equal('kay.lidioteXXXX');
        expect(usernamesByUserId.get('Laurent')).to.equal('laurent.bar0102');
      });
    });

    describe('generateAvailableUsername', function () {
      it('generates available username', async function () {
        // when
        const usernameGenerator = new UsernameGeneratorService({ userRepository, generateCode: () => 'XXXX' });
        const username = await usernameGenerator.generateAvailableUsername({
          firstName: 'Holly',
          lastName: 'Garchie',
          birthdate: '2000-02-01',
        });

        // then
        expect(username).to.equal('holly.garchie0102');
      });
    });
  });

  describe('UsernameAssignerService', function () {
    describe('assignUsernames', function () {
      it('generates and assign usernames for users', async function () {
        // given
        const user1 = databaseBuilder.factory.buildUser.withRawPassword({
          firstName: 'Holly',
          lastName: 'Garchie',
          email: 'holly-garchie@example.net',
          username: 'kay.lidiote0102',
        });
        const user2 = databaseBuilder.factory.buildUser.withRawPassword({
          firstName: 'Kay',
          lastName: 'Lidiote',
          email: undefined,
          username: undefined,
        });
        const user3 = databaseBuilder.factory.buildUser.withRawPassword({
          firstName: 'Laurent',
          lastName: 'Bar',
          email: 'laurent-bar@example.net',
          username: undefined,
        });

        await databaseBuilder.commit();

        // when
        const usernameAssigner = new UsernameAssignerService({ userRepository, generateCode: () => 'XXXX' });
        const usernamesByUserId = await usernameAssigner.assignUsernames([
          {
            userId: user2.id,
            firstName: user2.firstName,
            lastName: user2.lastName,
            birthdate: '2000-02-01',
          },
          {
            userId: user3.id,
            firstName: user3.firstName,
            lastName: user3.lastName,
            birthdate: '1982-02-01',
          },
        ]);

        // then
        const user1Db = await knex<{ username: string }>('users').select('username').where('id', user1.id).first();
        expect(user1Db?.username).to.equal('kay.lidiote0102');

        const user2Db = await knex<{ username: string }>('users').select('username').where('id', user2.id).first();
        expect(user2Db?.username).to.equal('kay.lidioteXXXX');
        expect(usernamesByUserId.get(user2.id)).to.equal('kay.lidioteXXXX');

        const user3Db = await knex<{ username: string }>('users').select('username').where('id', user3.id).first();
        expect(user3Db?.username).to.equal('laurent.bar0102');
        expect(usernamesByUserId.get(user3.id)).to.equal('laurent.bar0102');
      });
    });

    describe('assignUsername', function () {
      it('generates and assign usernames for users', async function () {
        // given
        const user = databaseBuilder.factory.buildUser.withRawPassword({
          firstName: 'Holly',
          lastName: 'Garchie',
          email: 'holly-garchie@example.net',
        });
        await databaseBuilder.commit();

        // when
        const usernameAssigner = new UsernameAssignerService({ userRepository, generateCode: () => 'XXXX' });
        const username = await usernameAssigner.assignUsername({
          userId: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          birthdate: '2000-02-01',
        });

        // then
        const userDb = await knex<{ username: string }>('users').select('username').where('id', user.id).first();
        expect(userDb?.username).to.equal('holly.garchie0102');
        expect(username).to.equal('holly.garchie0102');
      });
    });
  });
});
