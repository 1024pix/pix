import { expect } from 'chai';

import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Acceptance | API | Assessments POST', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('POST /api/assessments', function () {
    let options;
    let userId;

    beforeEach(function () {
      userId = databaseBuilder.factory.buildUser().id;
      options = {
        method: 'POST',
        url: '/api/assessments',
        payload: {
          data: {
            type: 'assessment',
            attributes: {
              type: 'DEMO',
            },
            relationships: {
              course: {
                data: {
                  type: 'course',
                  id: 'non_adaptive_course_id',
                },
              },
              user: {
                data: {
                  type: 'users',
                  id: userId,
                },
              },
            },
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      };
      return databaseBuilder.commit();
    });

    it('should return 201 HTTP status code', function () {
      // when
      const promise = server.inject(options);

      // then
      return promise.then((response) => {
        expect(response.statusCode).to.equal(201);
      });
    });

    it('should return 201 HTTP status code when missing authorization header', function () {
      // given
      options.headers = {};

      // when
      const promise = server.inject(options);

      // given
      return promise.then((response) => {
        expect(response.statusCode).to.equal(201);
      });
    });

    it('should return application/json', function () {
      // when
      const promise = server.inject(options);

      // then
      return promise.then((response) => {
        const contentType = response.headers['content-type'];
        expect(contentType).to.contain('application/json');
      });
    });

    describe('when a DEMO assessment has no course relationship', function () {
      it('should return 400 HTTP status code', async function () {
        // given
        const optionsWithoutRelationships = {
          method: 'POST',
          url: '/api/assessments',
          payload: { data: { type: 'assessments', attributes: { type: 'DEMO' } } },
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        };

        // when
        const response = await server.inject(optionsWithoutRelationships);

        // then
        expect(response.statusCode).to.equal(400);
      });
    });

    describe('when the user is authenticated', function () {
      it('should save user_id in the database', async function () {
        // given
        options.payload.data.relationships.user.id = userId;

        // when
        const response = await server.inject(options);

        // then
        const assessment = await knex('assessments').where({ id: response.result.data.id }).first();
        expect(assessment.userId).to.deep.equal(userId);
      });

      it('should add a new assessment into the database', async function () {
        // when
        await server.inject(options);

        // then
        const [{ count }] = await knex('assessments').count();
        expect(count).to.equal(1);
      });

      it('should return persisted Assessment', function () {
        // when
        const promise = server.inject(options);

        // then
        return promise.then((response) => {
          const assessment = response.result.data;
          expect(assessment.id).to.exist;
          expect(assessment.attributes['user-id']).to.equal(options.payload.data.attributes['user-id']);
          expect(assessment.relationships.course.data.id).to.equal(options.payload.data.relationships.course.data.id);
        });
      });

      describe('when the user is not authenticated', function () {
        it('should persist the given course ID', async function () {
          // when
          const response = await server.inject(options);

          // then
          const assessment = await knex('assessments').where({ id: response.result.data.id }).first();
          expect(assessment.courseId).to.equal(options.payload.data.relationships.course.data.id);
        });
      });
    });
  });
});
