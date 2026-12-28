import { expect } from 'chai';

import { CpfBatch } from '../../../../../../../src/certification/cpf/domain/models/CpfBatch.ts';
import { DeletedResult } from '../../../../../../../src/certification/cpf/domain/models/DeletedResult.ts';
import { serializeDeletionFlux } from '../../../../../../../src/certification/cpf/infrastructure/serializers/xml/deletion-flux-serializer.ts';
import { findDeletionFluxViolations } from '../../../../tooling/flux-validator.ts';

describe('Certification | CPF | Integration | Infrastructure | Serializers | XML | Deletion flux', function () {
  describe('#serializeDeletionFlux', function () {
    it('serializes the flux as an indented XML matching the CDC schema', function () {
      // given
      const cpfBatchDeletion = new CpfBatch({
        idFlux: '6e3c7378-1110-497a-0110-dc405f903ed9',
        idClient: '00XXX000',
        idContrat: 'XXXXXX000000',
        certifications: [
          {
            rsCode: 'RS6894',
            results: [
              new DeletedResult({
                idTechnique: '00000000-0000-4000-8000-000000000001',
                startedAt: new Date('2026-11-01T09:00:00Z'),
                nomNaissance: 'Summers',
                prenom1: 'Buffy',
                prenom2: 'Anne',
                prenom3: null,
                birthdate: '1981-01-09',
                birthINSEECode: '75115',
                birthPostalCode: null,
              }),
            ],
          },
        ],
        excludedResults: [],
      });

      // when
      const xml = serializeDeletionFlux(cpfBatchDeletion);

      // then
      expect(xml).to.equal(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<cpf:fluxSuppression xmlns:cpf="urn:cdc:cpf:pc5:schema:suppression:1.0.0">',
          '  <cpf:idFlux>6e3c7378-1110-497a-0110-dc405f903ed9</cpf:idFlux>',
          '  <cpf:emetteur>',
          '    <cpf:idClient>00XXX000</cpf:idClient>',
          '    <cpf:certificateurs>',
          '      <cpf:certificateur>',
          '        <cpf:idClient>00XXX000</cpf:idClient>',
          '        <cpf:idContrat>XXXXXX000000</cpf:idContrat>',
          '        <cpf:certifications>',
          '          <cpf:certification>',
          '            <cpf:type>RS</cpf:type>',
          '            <cpf:code>RS6894</cpf:code>',
          '            <cpf:passageCertifications>',
          '              <cpf:passageCertification>',
          '                <cpf:idTechnique>00000000-0000-4000-8000-000000000001</cpf:idTechnique>',
          '                <cpf:identificationTitulaire>',
          '                  <cpf:titulaire>',
          '                    <cpf:nomNaissance>Summers</cpf:nomNaissance>',
          '                    <cpf:prenom1>Buffy</cpf:prenom1>',
          '                    <cpf:prenom2>Anne</cpf:prenom2>',
          '                    <cpf:anneeNaissance>1981</cpf:anneeNaissance>',
          '                    <cpf:moisNaissance>1</cpf:moisNaissance>',
          '                    <cpf:jourNaissance>9</cpf:jourNaissance>',
          '                    <cpf:codeCommuneNaissance>',
          '                      <cpf:codeInseeNaissance>',
          '                        <cpf:codeInsee>75115</cpf:codeInsee>',
          '                      </cpf:codeInseeNaissance>',
          '                    </cpf:codeCommuneNaissance>',
          '                  </cpf:titulaire>',
          '                </cpf:identificationTitulaire>',
          '              </cpf:passageCertification>',
          '            </cpf:passageCertifications>',
          '          </cpf:certification>',
          '        </cpf:certifications>',
          '      </cpf:certificateur>',
          '    </cpf:certificateurs>',
          '  </cpf:emetteur>',
          '</cpf:fluxSuppression>',
        ].join('\n'),
      );
      expect(findDeletionFluxViolations(xml)).to.deep.equal([]);
    });
  });
});
