import { expect } from 'chai';

import type { Competence, CompetenceProps } from '../../../../../../src/certification/lsu/domain/models/Competence.ts';
import {
  Certificate,
  type CertificateProps,
} from '../../../../../../src/certification/lsu/domain/read-models/Certificate.ts';
import type {
  CertificationResult,
  CertificationResultProps,
} from '../../../../../../src/certification/lsu/domain/read-models/CertificationResult.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  lsu: {
    buildCertificate: (data?: Partial<CertificateProps>) => Certificate;
    buildCertificationResult: (data?: Partial<CertificationResultProps>) => CertificationResult;
    buildCompetence: (data?: Partial<CompetenceProps>) => Competence;
  };
};

describe('Certification | LSU | Unit | Domain | Read-models | Certificate', function () {
  describe('#from', function () {
    const competences = [
      certificationDomainBuilder.lsu.buildCompetence({ id: 'recCompetence11', code: '1.1' }),
      certificationDomainBuilder.lsu.buildCompetence({ id: 'recCompetence52', code: '5.2' }),
    ];

    it('returns the certificate of a validated certification, with its competence results sorted by code', function () {
      // given
      const certificationResult = certificationDomainBuilder.lsu.buildCertificationResult({
        certificationCourseId: 123,
        firstName: 'Anne',
        middleName: 'Sophie',
        thirdName: 'Marie',
        lastName: 'Martin',
        birthdate: '2010-05-21',
        nationalStudentId: '123456789AB',
        status: 'validated',
        pixScore: 345,
        verificationCode: 'P-ABCDEFGH',
        startedAt: new Date('2026-01-01'),
        deliveredAt: new Date('2026-02-01'),
        certificationCenter: 'Collège des Lilas',
        competenceLevels: [
          { competenceId: 'recCompetence52', level: 2 },
          { competenceId: 'recCompetence11', level: 4 },
        ],
      });

      // when
      const certificate = Certificate.from({ certificationResult, competences });

      // then
      expect(certificate).to.deep.equal(
        certificationDomainBuilder.lsu.buildCertificate({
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
          competenceResults: [
            { competenceId: '1.1', level: 4 },
            { competenceId: '5.2', level: 2 },
          ],
        }),
      );
    });

    it('ignores the competence levels of competences outside the Pix referential', function () {
      // given
      const certificationResult = certificationDomainBuilder.lsu.buildCertificationResult({
        status: 'validated',
        competenceLevels: [
          { competenceId: 'recCompetence11', level: 4 },
          { competenceId: 'recUnknown', level: 3 },
        ],
      });

      // when
      const certificate = Certificate.from({ certificationResult, competences });

      // then
      expect(certificate.competenceResults).to.deep.equal([{ competenceId: '1.1', level: 4 }]);
    });

    ['rejected', 'pending'].forEach((status) => {
      it(`hides the score and the competence results of a ${status} certification`, function () {
        // given
        const certificationResult = certificationDomainBuilder.lsu.buildCertificationResult({
          status,
          pixScore: 345,
          competenceLevels: [{ competenceId: 'recCompetence11', level: 4 }],
        });

        // when
        const certificate = Certificate.from({ certificationResult, competences });

        // then
        expect(certificate.status).to.equal(status);
        expect(certificate.pixScore).to.equal(0);
        expect(certificate.competenceResults).to.deep.equal([]);
      });
    });
  });
});
