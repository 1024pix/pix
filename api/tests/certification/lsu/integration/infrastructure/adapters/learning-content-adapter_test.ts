import { expect } from 'chai';
import type { Knex } from 'knex';

import type { Competence, CompetenceProps } from '../../../../../../src/certification/lsu/domain/models/Competence.ts';
import * as learningContentAdapter from '../../../../../../src/certification/lsu/infrastructure/adapters/learning-content-adapter.ts';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  lsu: { buildCompetence: (data?: Partial<CompetenceProps>) => Competence };
};
const knexConn = knex as Knex;

describe('Certification | LSU | Integration | Infrastructure | Adapter | learning-content-adapter', function () {
  afterEach(async function () {
    await knexConn('learningcontent.frameworks').truncate();
    await knexConn('learningcontent.areas').truncate();
    await knexConn('learningcontent.competences').truncate();
    await knexConn('learningcontent.thematics').truncate();
    await knexConn('learningcontent.tubes').truncate();
  });

  describe('#findPixCompetences', function () {
    it('returns the competences of the Pix framework', async function () {
      // given
      databaseBuilder.factory.learningContent.build({
        frameworks: [
          { id: 'frameworkPix', name: 'Pix' },
          { id: 'frameworkDroit', name: 'Droit' },
        ],
        areas: [
          {
            id: 'area1',
            title_i18n: { fr: 'Information et données', en: 'Information and data' },
            code: '1',
            color: 'red',
            frameworkId: 'frameworkPix',
            competenceIds: ['recCompetence11', 'recCompetence12'],
          },
          {
            id: 'areaDroit',
            title_i18n: { fr: 'Droit' },
            code: '9',
            color: 'blue',
            frameworkId: 'frameworkDroit',
            competenceIds: ['recCompetenceDroit'],
          },
        ],
        competences: [
          {
            id: 'recCompetence11',
            areaId: 'area1',
            index: '1.1',
            name_i18n: { fr: 'Mener une recherche', en: 'Search' },
          },
          {
            id: 'recCompetence12',
            areaId: 'area1',
            index: '1.2',
            name_i18n: { fr: 'Gérer des données', en: 'Manage data' },
          },
          { id: 'recCompetenceDroit', areaId: 'areaDroit', index: '9.1', name_i18n: { fr: 'Droit 1' } },
        ],
        thematics: [
          { id: 'them11', competenceId: 'recCompetence11', index: 1, name_i18n: { fr: 'them11' } },
          { id: 'them12', competenceId: 'recCompetence12', index: 1, name_i18n: { fr: 'them12' } },
          { id: 'themDroit', competenceId: 'recCompetenceDroit', index: 1, name_i18n: { fr: 'themDroit' } },
        ],
        tubes: [
          { id: 'tube11', thematicId: 'them11', competenceId: 'recCompetence11', name: '@tube11' },
          { id: 'tube12', thematicId: 'them12', competenceId: 'recCompetence12', name: '@tube12' },
          { id: 'tubeDroit', thematicId: 'themDroit', competenceId: 'recCompetenceDroit', name: '@tubeDroit' },
        ],
      });
      await databaseBuilder.commit();

      // when
      const competences = await learningContentAdapter.findPixCompetences();

      // then
      expect(competences).to.deep.equal([
        certificationDomainBuilder.lsu.buildCompetence({
          id: 'recCompetence11',
          code: '1.1',
          name: 'Mener une recherche',
          area: { code: '1', name: 'Information et données' },
        }),
        certificationDomainBuilder.lsu.buildCompetence({
          id: 'recCompetence12',
          code: '1.2',
          name: 'Gérer des données',
          area: { code: '1', name: 'Information et données' },
        }),
      ]);
    });

    it('returns an empty array when the Pix framework does not exist', async function () {
      // when
      const competences = await learningContentAdapter.findPixCompetences();

      // then
      expect(competences).to.deep.equal([]);
    });
  });
});
