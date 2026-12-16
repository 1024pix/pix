import { expect } from 'chai';

import { databaseBuilder } from '../../../../tooling/databases.js';
import { getMaddoServer } from '../../../../tooling/server/shared-server.js';
import {
  generateAuthenticatedUserRequestHeaders,
  generateValidRequestAuthorizationHeaderForApplication,
} from '../../../../tooling/test-utils/http-server.js';

describe('Certification | LSU | Acceptance | Application | Livret Scolaire', function () {
  let server, options;

  describe('GET /api/organizations/{uai}/certifications', function () {
    let organizationId;
    const pixScore = 400;
    const uai = '789567AA';
    const verificationCode = 'P-123498NN';
    const OSMOSE_CLIENT_ID = 'test-apimOsmoseClientId';
    const OSMOSE_SCOPE = 'organizations-certifications-result';
    const OSMOSE_SOURCE = 'livretScolaire';

    const referentialCompetences = {
      data: [
        {
          id: '1.1',
          type: 'competences',
        },
        {
          id: '1.2',
          type: 'competences',
        },
        {
          id: '2.1',
          type: 'competences',
        },
        {
          id: '2.2',
          type: 'competences',
        },
        {
          id: '2.3',
          type: 'competences',
        },
        {
          id: '3.1',
          type: 'competences',
        },
        {
          id: '3.2',
          type: 'competences',
        },
      ],
    };

    const referentialIncludedData = [
      {
        attributes: {
          name: 'Information et données',
        },
        id: '1',
        relationships: {},
        type: 'areas',
      },
      {
        attributes: {
          name: 'Mener une recherche et une veille d’information',
        },
        id: '1.1',
        relationships: {
          area: {
            data: {
              id: '1',
              type: 'areas',
            },
          },
        },
        type: 'competences',
      },
      {
        attributes: {
          name: 'Gérer des données',
        },
        id: '1.2',
        relationships: {
          area: {
            data: {
              id: '1',
              type: 'areas',
            },
          },
        },
        type: 'competences',
      },
      {
        attributes: {
          name: 'Communication et collaboration',
        },
        id: '2',
        relationships: {},
        type: 'areas',
      },
      {
        attributes: {
          name: 'Interagir',
        },
        id: '2.1',
        relationships: {
          area: {
            data: {
              id: '2',
              type: 'areas',
            },
          },
        },
        type: 'competences',
      },
      {
        attributes: {
          name: 'Partager et publier',
        },
        id: '2.2',
        relationships: {
          area: {
            data: {
              id: '2',
              type: 'areas',
            },
          },
        },
        type: 'competences',
      },
      {
        attributes: {
          name: 'Collaborer',
        },
        id: '2.3',
        relationships: {
          area: {
            data: {
              id: '2',
              type: 'areas',
            },
          },
        },
        type: 'competences',
      },
      {
        attributes: {
          name: 'Création de contenu',
        },
        id: '3',
        relationships: {},
        type: 'areas',
      },
      {
        attributes: {
          name: 'Développer des documents textuels',
        },
        id: '3.1',
        relationships: {
          area: {
            data: {
              id: '3',
              type: 'areas',
            },
          },
        },
        type: 'competences',
      },
      {
        attributes: {
          name: 'Développer des documents multimedia',
        },
        id: '3.2',
        relationships: {
          area: {
            data: {
              id: '3',
              type: 'areas',
            },
          },
        },
        type: 'competences',
      },
    ];

    beforeEach(async function () {
      organizationId = databaseBuilder.factory.buildOrganization({ externalId: uai }).id;
      buildPixLearningContent();
      await databaseBuilder.commit();
    });

    context('when the given uai is correct', function () {
      it('should return 200 HTTP status code with the certifications results and referential of competences', async function () {
        // given
        server = await getMaddoServer();
        const userId = databaseBuilder.factory.buildUser().id;
        databaseBuilder.factory.buildOrganizationLearner({ userId, organizationId });
        const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ userId }).id;
        const certificationResult = databaseBuilder.factory.buildCertificationResult({
          status: 'validated',
          verificationCode,
          pixScore,
          competenceMarks: [
            { competenceId: 'rec54', level: 4 },
            { competenceId: 'rec55', level: 6 },
          ],
        });
        databaseBuilder.factory.buildUserCertificationResult({
          certificationResultId: certificationResult.id,
          userId,
          certificationCourseId,
        });
        await databaseBuilder.commit();

        options = {
          method: 'GET',
          url: `/api/organizations/${uai}/certifications`,
          headers: {
            authorization: generateValidRequestAuthorizationHeaderForApplication(
              OSMOSE_CLIENT_ID,
              OSMOSE_SOURCE,
              OSMOSE_SCOPE,
            ),
          },
        };

        // when
        const response = await server.inject(options);

        // then
        const expectedCertificationResult = {
          data: {
            attributes: {
              certifications: [
                {
                  id: certificationCourseId,
                  firstName: certificationResult.firstName,
                  middleName: certificationResult.middleName,
                  thirdName: certificationResult.thirdName,
                  lastName: certificationResult.lastName,
                  nationalStudentId: certificationResult.nationalStudentId,
                  birthdate: certificationResult.birthdate,
                  date: certificationResult.startedAt,
                  verificationCode,
                  deliveredAt: certificationResult.deliveredAt,
                  certificationCenter: certificationResult.certificationCenter,
                  status: 'validated',
                  pixScore,
                  competenceResults: [
                    { competenceId: '1.1', level: 6 },
                    { competenceId: '3.2', level: 4 },
                  ],
                },
              ],
            },
            relationships: {
              competences: referentialCompetences,
            },
            type: 'certificationsResults',
          },
          included: referentialIncludedData,
        };

        expect(response.statusCode).to.equal(200);
        expect(response.result).to.deep.equal(expectedCertificationResult);
      });
    });

    context('when the given uai is incorrect', function () {
      it('should return 200 HTTP status code with the referential of competences only', async function () {
        // given
        server = await getMaddoServer();
        options = {
          method: 'GET',
          url: '/api/organizations/9999/certifications',
          headers: {
            authorization: generateValidRequestAuthorizationHeaderForApplication(
              OSMOSE_CLIENT_ID,
              OSMOSE_SOURCE,
              OSMOSE_SCOPE,
            ),
          },
        };

        // when
        const response = await server.inject(options);

        // then
        const expectedCertificationResult = {
          data: {
            attributes: {
              certifications: [],
            },
            relationships: {
              competences: referentialCompetences,
            },
            type: 'certificationsResults',
          },
          included: referentialIncludedData,
        };

        expect(response.statusCode).to.equal(200);
        expect(response.result).to.deep.equal(expectedCertificationResult);
      });
    });

    context('when the access token is generated by password credential grant to authenticate end user', function () {
      it('should return unauthorized status code', async function () {
        // given
        server = await getMaddoServer();
        options = {
          method: 'GET',
          url: '/api/organizations/9999/certifications',
          headers: generateAuthenticatedUserRequestHeaders(),
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(401);
      });
    });
  });
});

function buildPixLearningContent() {
  const competences = [
    { id: 'rec55', areaId: 'rec97', index: '1.1', name: 'Mener une recherche et une veille d’information' },
    { id: 'rec56', areaId: 'rec97', index: '1.2', name: 'Gérer des données' },
    { id: 'rec50', areaId: 'rec99', index: '2.1', name: 'Interagir' },
    { id: 'rec51', areaId: 'rec99', index: '2.2', name: 'Partager et publier' },
    { id: 'rec52', areaId: 'rec99', index: '2.3', name: 'Collaborer' },
    { id: 'rec53', areaId: 'rec98', index: '3.1', name: 'Développer des documents textuels' },
    { id: 'rec54', areaId: 'rec98', index: '3.2', name: 'Développer des documents multimedia' },
  ];

  databaseBuilder.factory.learningContent.build({
    frameworks: [{ id: 'frameworkPix', name: 'Pix' }],
    areas: [
      { id: 'rec97', code: '1', title_i18n: { fr: 'Information et données' }, frameworkId: 'frameworkPix' },
      { id: 'rec99', code: '2', title_i18n: { fr: 'Communication et collaboration' }, frameworkId: 'frameworkPix' },
      { id: 'rec98', code: '3', title_i18n: { fr: 'Création de contenu' }, frameworkId: 'frameworkPix' },
    ],
    competences: competences.map(({ id, areaId, index, name }) => ({
      id,
      areaId,
      index,
      name_i18n: { fr: name },
      origin: 'Pix',
    })),
    thematics: competences.map(({ id }) => ({
      id: `thematic_${id}`,
      competenceId: id,
      index: 1,
      name_i18n: { fr: `thematic_${id}` },
    })),
    tubes: competences.map(({ id }) => ({
      id: `tube_${id}`,
      thematicId: `thematic_${id}`,
      competenceId: id,
      name: `@tube_${id}`,
    })),
  });
}
