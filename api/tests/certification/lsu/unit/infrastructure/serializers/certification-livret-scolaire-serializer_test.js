import { expect } from 'chai';

import * as serializer from '../../../../../../src/certification/lsu/infrastructure/serializers/certification-livret-scolaire-serializer.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | LSU | Unit | Infrastructure | Serializer | certification-livret-scolaire-serializer', function () {
  describe('#serialize', function () {
    it('serializes the certifications with the referential of competences, identified by their code', function () {
      // given
      const certificationsResults = domainBuilder.certification.lsu.buildCertificationsResults({
        certifications: [
          domainBuilder.certification.lsu.buildCertificate({
            id: 123,
            firstName: 'Anne',
            middleName: 'Sophie',
            thirdName: 'Marie',
            lastName: 'Martin',
            birthdate: '2010-05-21',
            nationalStudentId: '123456789AB',
            status: 'validated',
            pixScore: 345,
            verificationCode: 'P-ABCDEFGH',
            date: new Date('2026-01-01'),
            deliveredAt: new Date('2026-02-01'),
            certificationCenter: 'Collège des Lilas',
            competenceResults: [{ competenceId: '1.1', level: 4 }],
          }),
        ],
        competences: [
          domainBuilder.certification.lsu.buildCompetence({
            id: 'recCompetence11',
            code: '1.1',
            name: 'Mener une recherche',
            area: { code: '1', name: 'Information et données' },
          }),
          domainBuilder.certification.lsu.buildCompetence({
            id: 'recCompetence21',
            code: '2.1',
            name: 'Interagir',
            area: { code: '2', name: 'Communication et collaboration' },
          }),
        ],
      });

      // when
      const json = serializer.serialize(certificationsResults);

      // then
      expect(json).to.deep.equal({
        data: {
          type: 'certificationsResults',
          attributes: {
            certifications: [
              {
                id: 123,
                firstName: 'Anne',
                middleName: 'Sophie',
                thirdName: 'Marie',
                lastName: 'Martin',
                birthdate: '2010-05-21',
                nationalStudentId: '123456789AB',
                status: 'validated',
                pixScore: 345,
                verificationCode: 'P-ABCDEFGH',
                date: new Date('2026-01-01'),
                deliveredAt: new Date('2026-02-01'),
                certificationCenter: 'Collège des Lilas',
                competenceResults: [{ competenceId: '1.1', level: 4 }],
              },
            ],
          },
          relationships: {
            competences: {
              data: [
                { id: '1.1', type: 'competences' },
                { id: '2.1', type: 'competences' },
              ],
            },
          },
        },
        included: [
          { type: 'areas', id: '1', attributes: { name: 'Information et données' } },
          {
            type: 'competences',
            id: '1.1',
            attributes: { name: 'Mener une recherche' },
            relationships: { area: { data: { id: '1', type: 'areas' } } },
          },
          { type: 'areas', id: '2', attributes: { name: 'Communication et collaboration' } },
          {
            type: 'competences',
            id: '2.1',
            attributes: { name: 'Interagir' },
            relationships: { area: { data: { id: '2', type: 'areas' } } },
          },
        ],
      });
    });
  });
});
