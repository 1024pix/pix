import { expect } from 'chai';

import type { CpfBatchCreation } from '../../../../../../../src/certification/cpf/domain/models/CpfBatchCreation.ts';
import type { Result } from '../../../../../../../src/certification/cpf/domain/models/Result.ts';
import { serializeCreationFlux } from '../../../../../../../src/certification/cpf/infrastructure/serializers/xml/creation-flux-serializer.ts';
import { domainBuilder } from '../../../../../../tooling/domain-builder/domain-builder.js';
import { findCreationFluxViolations } from '../../../../tooling/creation-flux-validator.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  cpf: {
    buildCpfBatchCreation: (props?: Partial<ConstructorParameters<typeof CpfBatchCreation>[0]>) => CpfBatchCreation;
    buildResult: (props?: Partial<ConstructorParameters<typeof Result>[0]>) => Result;
  };
};
const cpfBuilders = certificationDomainBuilder.cpf;

describe('Certification | CPF | Integration | Infrastructure | Serializers | XML | Creation flux', function () {
  describe('#serializeCreationFlux', function () {
    it('serializes the flux as an indented XML matching the CDC schema', function () {
      // given
      const result = cpfBuilders.buildResult({
        idTechnique: '00000000-0000-4000-8000-000000000001',
        nomNaissance: 'Summers',
        prenom1: 'Buffy',
        prenom2: 'Anne',
        prenom3: 'Elizabeth',
        birthdate: '1981-01-09',
        birthINSEECode: '75115',
        birthPostalCode: '75015',
        deliveredAt: new Date('2026-11-15T09:00:00Z'),
        pixScore: 512,
        modaliteAcces: 'CANDIDAT_LIBRE',
      });

      // when
      const xml = serializeCreationFlux(cpfBuilders.buildCpfBatchCreation({ validatedResults: [result] }));

      // then
      expect(xml).to.equal(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<cpf:fluxCreation xmlns:cpf="urn:cdc:cpf:pc5:schema:creation:1.0.0">',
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
          '                <cpf:obtentionCertification>PAR_SCORING</cpf:obtentionCertification>',
          '                <cpf:scoring>512</cpf:scoring>',
          '                <cpf:dateDebutValidite>2026-11-15</cpf:dateDebutValidite>',
          '                <cpf:modalitesInscription>',
          '                  <cpf:modaliteAcces>CANDIDAT_LIBRE</cpf:modaliteAcces>',
          '                </cpf:modalitesInscription>',
          '                <cpf:identificationTitulaire>',
          '                  <cpf:titulaire>',
          '                    <cpf:nomNaissance>Summers</cpf:nomNaissance>',
          '                    <cpf:prenom1>Buffy</cpf:prenom1>',
          '                    <cpf:prenom2>Anne</cpf:prenom2>',
          '                    <cpf:prenom3>Elizabeth</cpf:prenom3>',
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
          '</cpf:fluxCreation>',
        ].join('\n'),
      );
      expect(findCreationFluxViolations(xml)).to.deep.equal([]);
    });

    it('serializes one certification block per RS code', function () {
      // given
      const cpfBatchCreation = cpfBuilders.buildCpfBatchCreation({
        validatedResults: [
          cpfBuilders.buildResult({
            idTechnique: '00000000-0000-4000-8000-000000000001',
            startedAt: new Date('2026-11-01T09:00:00Z'),
          }),
          cpfBuilders.buildResult({
            idTechnique: '00000000-0000-4000-8000-000000000003',
            startedAt: new Date('2023-06-01T09:00:00Z'),
          }),
          cpfBuilders.buildResult({
            idTechnique: '00000000-0000-4000-8000-000000000002',
            startedAt: new Date('2026-11-02T09:00:00Z'),
          }),
        ],
      });

      // when
      const xml = serializeCreationFlux(cpfBatchCreation);

      // then
      expect(xml.match(/(?<=<cpf:code>)[^<]*/g)).to.deep.equal(['RS6894', 'RS5875']);
      expect(xml.match(/(?<=<cpf:idTechnique>)[^<]*/g)).to.deep.equal([
        '00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-000000000002',
        '00000000-0000-4000-8000-000000000003',
      ]);
      expect(findCreationFluxViolations(xml)).to.deep.equal([]);
    });

    it('serializes only the validated results, not the excluded ones', function () {
      // given
      const excludedResult = cpfBuilders.buildResult({
        idTechnique: '00000000-0000-4000-8000-000000000002',
        nomNaissance: 'Summers2',
      });
      excludedResult.exclude(["nomNaissance: Invalid string: must match pattern /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/"]);
      const cpfBatchCreation = cpfBuilders.buildCpfBatchCreation({
        validatedResults: [cpfBuilders.buildResult({ idTechnique: '00000000-0000-4000-8000-000000000001' })],
        excludedResults: [excludedResult],
      });

      // when
      const xml = serializeCreationFlux(cpfBatchCreation);

      // then
      expect(xml.match(/(?<=<cpf:idTechnique>)[^<]*/g)).to.deep.equal(['00000000-0000-4000-8000-000000000001']);
      expect(findCreationFluxViolations(xml)).to.deep.equal([]);
    });

    it('omits the missing optional first names', function () {
      // given
      const result = cpfBuilders.buildResult({ prenom2: null, prenom3: null });

      // when
      const xml = serializeCreationFlux(cpfBuilders.buildCpfBatchCreation({ validatedResults: [result] }));

      // then
      expect(xml).not.to.include('cpf:prenom2');
      expect(xml).not.to.include('cpf:prenom3');
      expect(findCreationFluxViolations(xml)).to.deep.equal([]);
    });

    describe('birth place', function () {
      it('gives only the country code when the candidate is born abroad', function () {
        // given
        const result = cpfBuilders.buildResult({ birthINSEECode: '99109', birthPostalCode: null });

        // when
        const xml = serializeCreationFlux(cpfBuilders.buildCpfBatchCreation({ validatedResults: [result] }));

        // then
        expect(xml).to.include('<cpf:codePaysNaissance>109</cpf:codePaysNaissance>');
        expect(xml).not.to.include('cpf:codeCommuneNaissance');
        expect(findCreationFluxViolations(xml)).to.deep.equal([]);
      });

      it('gives the postal code when there is no INSEE code', function () {
        // given
        const result = cpfBuilders.buildResult({ birthINSEECode: null, birthPostalCode: '75015' });

        // when
        const xml = serializeCreationFlux(cpfBuilders.buildCpfBatchCreation({ validatedResults: [result] }));

        // then
        expect(xml).to.include('<cpf:codePostal>75015</cpf:codePostal>');
        expect(xml).not.to.include('cpf:codeInsee');
        expect(xml).not.to.include('cpf:codePaysNaissance');
        expect(findCreationFluxViolations(xml)).to.deep.equal([]);
      });

      it('omits the birth place when there is neither INSEE code nor postal code', function () {
        // given
        const result = cpfBuilders.buildResult({ birthINSEECode: null, birthPostalCode: null });

        // when
        const xml = serializeCreationFlux(cpfBuilders.buildCpfBatchCreation({ validatedResults: [result] }));

        // then
        expect(xml).not.to.include('cpf:codeCommuneNaissance');
        expect(xml).not.to.include('cpf:codePaysNaissance');
        expect(findCreationFluxViolations(xml)).to.deep.equal([]);
      });
    });

    describe('missing mandatory data', function () {
      it('omits the elements of a missing data, so that the flux does not match the schema', function () {
        // given
        const result = cpfBuilders.buildResult({ birthdate: null, pixScore: null, modaliteAcces: null });

        // when
        const xml = serializeCreationFlux(cpfBuilders.buildCpfBatchCreation({ validatedResults: [result] }));

        // then
        expect(xml).not.to.include('cpf:anneeNaissance');
        expect(xml).not.to.include('cpf:moisNaissance');
        expect(xml).not.to.include('cpf:jourNaissance');
        expect(xml).not.to.include('cpf:scoring');
        expect(xml).not.to.include('cpf:modaliteAcces');
        expect(findCreationFluxViolations(xml)).to.deep.equal([
          'modalitesInscription: missing child element',
          'titulaire: missing child element',
        ]);
      });
    });
  });
});
