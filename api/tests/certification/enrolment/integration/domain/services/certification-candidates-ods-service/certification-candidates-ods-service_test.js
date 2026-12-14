import fs from 'node:fs';
import * as url from 'node:url';

import { expect } from 'chai';
import sinon from 'sinon';

import * as certificationCandidatesOdsService from '../../../../../../../src/certification/enrolment/domain/services/certification-candidates-ods-service.js';
import * as certificationCpfCityRepository from '../../../../../../../src/certification/enrolment/infrastructure/repositories/certification-cpf-city-repository.js';
import * as certificationCpfCountryRepository from '../../../../../../../src/certification/enrolment/infrastructure/repositories/certification-cpf-country-repository.js';
import { BILLING_MODES } from '../../../../../../../src/certification/shared/domain/constants.js';
import { CERTIFICATION_CANDIDATES_ERRORS } from '../../../../../../../src/certification/shared/domain/constants/certification-candidates-errors.js';
import { ComplementaryCertificationKeys } from '../../../../../../../src/certification/shared/domain/models/ComplementaryCertificationKeys.js';
import { Frameworks } from '../../../../../../../src/certification/shared/domain/models/Frameworks.js';
import * as certificationCpfService from '../../../../../../../src/certification/shared/domain/services/certification-cpf-service.js';
import * as centerRepository from '../../../../../../../src/organizational-entities/infrastructure/repositories/center-repository.js';
import { CertificationCandidatesError } from '../../../../../../../src/shared/domain/errors.js';
import { getI18n } from '../../../../../../../src/shared/infrastructure/i18n/i18n.js';
import { databaseBuilder } from '../../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../../tooling/test-utils/error.ts';

const { promises } = fs;

const { readFile } = promises;

const i18n = getI18n();

const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

describe('Integration | Services | extractCertificationCandidatesFromCandidatesImportSheet', function () {
  const userId = 123;
  const certificationCenterId = 456;
  const sessionId = 789;
  let session;
  let mailCheck;
  let cleaComplementaryCertification;
  let eduComplementaryCertification;

  beforeEach(async function () {
    cleaComplementaryCertification = databaseBuilder.factory.buildComplementaryCertification({
      label: 'CléA Numérique',
      key: ComplementaryCertificationKeys.CLEA,
    });
    eduComplementaryCertification = databaseBuilder.factory.buildComplementaryCertification({
      label: 'Pix+ Édu 1er degré',
      key: ComplementaryCertificationKeys.PIX_PLUS_EDU_1ER_DEGRE,
    });
    session = domainBuilder.certification.enrolment
      .sessionEnrolmentBuilder()
      .createdBy({ userId, certificationCenterId })
      .withParameters({ id: sessionId })
      .insertToDB({ databaseBuilder });

    databaseBuilder.factory.buildCertificationCpfCountry({
      code: '99100',
      commonName: 'FRANCE',
      originalName: 'FRANCE',
      matcher: 'ACEFNR',
    });
    databaseBuilder.factory.buildCertificationCpfCountry({
      code: '99132',
      commonName: 'ANGLETERRE',
      originalName: 'ANGLETERRE',
      matcher: 'AEEEGLNRRT',
    });

    databaseBuilder.factory.buildCertificationCpfCity({
      name: 'AJACCIO',
      INSEECode: '2A004',
      isActualName: true,
    });
    databaseBuilder.factory.buildCertificationCpfCity({
      name: 'PARIS 18',
      postalCode: '75018',
      isActualName: true,
    });

    await databaseBuilder.commit();

    mailCheck = { assertEmailDomainHasMx: sinon.stub() };
  });

  it('should throw a CertificationCandidatesError if there is an error in the file', async function () {
    // given
    const odsFilePath = `${__dirname}/attendance_sheet_extract_mandatory_ko_test.ods`;
    const odsBuffer = await readFile(odsFilePath);
    mailCheck.assertEmailDomainHasMx.resolves();

    // when
    const error = await catchErr(
      certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet,
    )({
      i18n,
      session,
      odsBuffer,
      certificationCpfService,
      certificationCpfCountryRepository,
      certificationCpfCityRepository,
      centerRepository,
      isSco: true,
      mailCheck,
    });

    // then
    expect(error).to.be.instanceOf(CertificationCandidatesError);
    expect(error.code).to.equal('CANDIDATE_RESULT_RECIPIENT_EMAIL_NOT_VALID');
    expect(error.meta).to.deep.equal({
      line: 13,
      value: 'destinataire@gmail.com, destinataire@gmail.com',
    });
  });

  context('when some headers of the template are missing', function () {
    it('should throw a CertificationCandidatesError listing the missing headers', async function () {
      // given
      const odsBuffer = await readFile(`${__dirname}/attendance_sheet_extract_missing_header_ko_test.ods`);

      // when
      const error = await catchErr(
        certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet,
      )({
        i18n,
        session,
        odsBuffer,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        isSco: true,
        mailCheck,
      });

      // then
      expect(error).to.be.instanceOf(CertificationCandidatesError);
      expect(error.code).to.equal('CANDIDATES_IMPORT_MISSING_HEADERS');
      expect(error.meta).to.deep.equal({ missingHeaders: ['Identifiant local'] });
    });
  });

  it('should throw a CertificationCandidatesError if there is an error in the birth information', async function () {
    // given
    const odsFilePath = `${__dirname}/attendance_sheet_extract_birth_ko_test.ods`;
    const odsBuffer = await readFile(odsFilePath);
    mailCheck.assertEmailDomainHasMx.resolves();

    // when
    const error = await catchErr(
      certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet,
    )({
      i18n,
      session,
      odsBuffer,
      certificationCpfService,
      certificationCpfCountryRepository,
      certificationCpfCityRepository,
      centerRepository,
      isSco: true,
      mailCheck,
    });

    // then
    expect(error).to.be.instanceOf(CertificationCandidatesError);
    expect(error.code).to.equal(CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_FOREIGN_INSEE_CODE_NOT_VALID.code);
  });

  it('should throw a CertificationCandidatesError if there are email errors', async function () {
    // given
    const odsFilePath = `${__dirname}/attendance_sheet_extract_recipient_email_ko_test.ods`;
    const odsBuffer = await readFile(odsFilePath);
    mailCheck.assertEmailDomainHasMx.withArgs('jack@d.it').throws();

    // when
    const error = await catchErr(
      certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet,
    )({
      i18n,
      session,
      odsBuffer,
      certificationCpfService,
      certificationCpfCountryRepository,
      certificationCpfCityRepository,
      centerRepository,
      isSco: true,
      mailCheck,
    });

    // then
    const certificationCandidatesError = new CertificationCandidatesError({
      code: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_RESULT_RECIPIENT_EMAIL_NOT_VALID.code,
      meta: { email: 'jack@d.it', line: 1 },
    });

    expect(error).to.deepEqualInstance(certificationCandidatesError);
  });

  context('when the file has valid headers but no extractable candidate data', function () {
    it('should throw a CertificationCandidatesError with EMPTY_CANDIDATES_IMPORT code', async function () {
      // given
      const odsFilePath = `${__dirname}/attendance_sheet_extract_no_data_ko_test.ods`;
      const odsBuffer = await readFile(odsFilePath);

      // when
      const error = await catchErr(
        certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet,
      )({
        i18n,
        session,
        odsBuffer,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        isSco: true,
        mailCheck,
      });

      // then
      expect(error).to.be.instanceOf(CertificationCandidatesError);
      expect(error.code).to.equal(CERTIFICATION_CANDIDATES_ERRORS.EMPTY_CANDIDATES_IMPORT.code);
    });
  });

  context('when there is duplicate certification candidate', function () {
    it('should throw a CertificationCandidatesError', async function () {
      // given
      const odsFilePath = `${__dirname}/attendance_sheet_extract_duplicate_candidate_ko_test.ods`;
      const odsBuffer = await readFile(odsFilePath);

      // when
      const error = await catchErr(
        certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet,
      )({
        i18n,
        session,
        odsBuffer,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        isSco: true,
        mailCheck,
      });

      // then
      const certificationCandidatesError = new CertificationCandidatesError({
        code: CERTIFICATION_CANDIDATES_ERRORS.DUPLICATE_CANDIDATE.code,
        meta: { line: 14 },
      });

      expect(error).to.deepEqualInstance(certificationCandidatesError);
    });
  });

  it('should return extracted and validated certification candidates', async function () {
    // given
    const isSco = true;
    const odsFilePath = `${__dirname}/attendance_sheet_extract_ok_test.ods`;
    const odsBuffer = await readFile(odsFilePath);

    // when
    const actualCandidates =
      await certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet({
        i18n,
        session,
        isSco,
        odsBuffer,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        mailCheck,
      });

    // then
    const expectedCandidates = [
      domainBuilder.certification.enrolment
        .candidateBuilder()
        .withIdentity({
          lastName: 'Gallagher',
          firstName: 'Jack',
          birthdate: '1980-08-10',
        })
        .withSubscription(Frameworks.CORE)
        .withParameters({
          birthCity: 'Londres',
          birthCountry: 'ANGLETERRE',
          birthINSEECode: '99132',
          sex: 'M',
          sessionId,
          resultRecipientEmail: 'destinataire@gmail.com',
          email: 'jack@d.it',
          extraTimePercentage: '0.15',
          createdAt: null,
        })
        .build(),
      domainBuilder.certification.enrolment
        .candidateBuilder()
        .withIdentity({
          lastName: 'Jackson',
          firstName: 'Janet',
          birthdate: '2005-12-05',
        })
        .withSubscription(Frameworks.CORE)
        .withParameters({
          createdAt: null,
          birthCity: 'AJACCIO',
          birthCountry: 'FRANCE',
          birthINSEECode: '2A004',
          sex: 'F',
          sessionId,
          resultRecipientEmail: 'destinataire@gmail.com',
          email: 'jaja@hotmail.fr',
          externalId: 'DEF456',
        })
        .build(),
    ];

    expectedCandidates.forEach((c) => delete c.id);
    actualCandidates.forEach((c) => delete c.id);
    expect(actualCandidates).to.deep.equal(expectedCandidates);
  });

  context('when the file comes from a template without the accessibility column', function () {
    it('should extract the same candidates, without accessibility adjustment', async function () {
      // given
      const isSco = true;
      const dependencies = {
        i18n,
        session,
        isSco,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        mailCheck,
      };
      const currentTemplateOdsBuffer = await readFile(`${__dirname}/attendance_sheet_extract_ok_test.ods`);
      const olderTemplateOdsBuffer = await readFile(
        `${__dirname}/attendance_sheet_extract_without_accessibility_column_ok_test.ods`,
      );

      // when
      const candidatesFromCurrentTemplate =
        await certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet({
          ...dependencies,
          odsBuffer: currentTemplateOdsBuffer,
        });
      const candidatesFromOlderTemplate =
        await certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet({
          ...dependencies,
          odsBuffer: olderTemplateOdsBuffer,
        });

      // then
      expect(candidatesFromOlderTemplate).to.have.lengthOf(2);
      expect(candidatesFromOlderTemplate.map((c) => c.accessibilityAdjustmentNeeded)).to.deep.equal([false, false]);
      expect(candidatesFromOlderTemplate.map(({ id: _id, ...c }) => c)).to.deep.equal(
        candidatesFromCurrentTemplate.map(({ id: _id, ...c }) => c),
      );
    });
  });

  context('when certification center has habilitations', function () {
    it('should return extracted and validated certification candidates with complementary certification', async function () {
      // given
      mailCheck.assertEmailDomainHasMx.resolves();
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: cleaComplementaryCertification.id,
      });

      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: eduComplementaryCertification.id,
      });

      await databaseBuilder.commit();

      const odsFilePath = `${__dirname}/attendance_sheet_extract_with_complementary_certifications_ok_test.ods`;
      const odsBuffer = await readFile(odsFilePath);
      const expectedCandidates = [
        domainBuilder.certification.enrolment
          .candidateBuilder()
          .withIdentity({
            lastName: 'Gallagher',
            firstName: 'Jack',
            birthdate: '1980-08-10',
          })
          .withSubscription(Frameworks.EDU_1ER_DEGRE)
          .withParameters({
            birthCity: 'Londres',
            birthCountry: 'ANGLETERRE',
            birthINSEECode: '99132',
            sex: 'M',
            sessionId,
            resultRecipientEmail: 'destinataire@gmail.com',
            email: 'jack@d.it',
            extraTimePercentage: '0.15',
            billingMode: BILLING_MODES.FREE,
            createdAt: null,
          })
          .build(),
        domainBuilder.certification.enrolment
          .candidateBuilder()
          .withIdentity({
            lastName: 'Jackson',
            firstName: 'Janet',
            birthdate: '2005-12-05',
          })
          .withSubscription(Frameworks.CLEA)
          .withParameters({
            birthCity: 'AJACCIO',
            birthCountry: 'FRANCE',
            birthINSEECode: '2A004',
            sex: 'F',
            sessionId,
            resultRecipientEmail: 'destinataire@gmail.com',
            email: 'jaja@hotmail.fr',
            externalId: 'DEF456',
            billingMode: BILLING_MODES.FREE,
            createdAt: null,
          })
          .build(),
      ];

      // when
      const actualCandidates =
        await certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet({
          i18n,
          session,
          odsBuffer,
          certificationCpfService,
          certificationCpfCountryRepository,
          certificationCpfCityRepository,
          centerRepository,
          isSco: false,
          mailCheck,
        });

      // then
      expectedCandidates.forEach((c) => delete c.id);
      actualCandidates.forEach((c) => delete c.id);
      expect(actualCandidates).to.deep.equal(expectedCandidates);
    });

    it('should throw an error if candidate is registered for multiple certifications', async function () {
      // given
      mailCheck.assertEmailDomainHasMx.resolves();
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: cleaComplementaryCertification.id,
      });
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: eduComplementaryCertification.id,
      });

      await databaseBuilder.commit();

      const odsFilePath = `${__dirname}/attendance_sheet_extract_with_complementary_certifications_ko_test.ods`;
      const odsBuffer = await readFile(odsFilePath);

      // when
      const error = await catchErr(
        certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet,
      )({
        i18n,
        session,
        odsBuffer,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        isSco: true,
        mailCheck,
      });

      // then
      expect(error).to.be.instanceOf(CertificationCandidatesError);
      expect(error.code).to.equal('CANDIDATE_MAX_ONE_COMPLEMENTARY_CERTIFICATION');
    });
  });

  it('should return extracted and validated certification candidates with billing information', async function () {
    // given
    mailCheck.assertEmailDomainHasMx.resolves();
    const isSco = false;

    const odsFilePath = `${__dirname}/attendance_sheet_extract_with_billing_ok_test.ods`;
    const odsBuffer = await readFile(odsFilePath);
    const expectedCandidates = [
      domainBuilder.certification.enrolment
        .candidateBuilder()
        .withIdentity({
          lastName: 'Gallagher',
          firstName: 'Jack',
          birthdate: '1980-08-10',
        })
        .withSubscription(Frameworks.CORE)
        .withParameters({
          birthCity: 'Londres',
          birthCountry: 'ANGLETERRE',
          birthINSEECode: '99132',
          sex: 'M',
          sessionId,
          resultRecipientEmail: 'destinataire@gmail.com',
          email: 'jack@d.it',
          extraTimePercentage: '0.15',
          createdAt: null,
          billingMode: BILLING_MODES.PAID,
        })
        .build(),
      domainBuilder.certification.enrolment
        .candidateBuilder()
        .withIdentity({
          lastName: 'Jackson',
          firstName: 'Janet',
          birthdate: '2005-12-05',
        })
        .withSubscription(Frameworks.CORE)
        .withParameters({
          birthCity: 'AJACCIO',
          birthCountry: 'FRANCE',
          birthINSEECode: '2A004',
          sex: 'F',
          sessionId,
          resultRecipientEmail: 'destinataire@gmail.com',
          email: 'jaja@hotmail.fr',
          externalId: 'DEF456',
          billingMode: BILLING_MODES.FREE,
          createdAt: null,
        })
        .build(),
    ];

    // when
    const actualCandidates =
      await certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet({
        i18n,
        session,
        isSco,
        odsBuffer,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        mailCheck,
      });

    expectedCandidates.forEach((c) => delete c.id);
    actualCandidates.forEach((c) => delete c.id);
    // then
    expect(actualCandidates).to.deep.equal(expectedCandidates);
  });

  it('should return extracted and validated certification candidates without billing information when certification center is AEFE', async function () {
    // given
    const isSco = true;
    const odsFilePath = `${__dirname}/attendance_sheet_extract_ok_test.ods`;
    const odsBuffer = await readFile(odsFilePath);
    mailCheck.assertEmailDomainHasMx.resolves();

    // when
    const actualCandidates =
      await certificationCandidatesOdsService.extractCertificationCandidatesFromCandidatesImportSheet({
        i18n,
        session,
        isSco,
        odsBuffer,
        certificationCpfService,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
        centerRepository,
        mailCheck,
      });

    // then

    const expectedCandidates = [
      domainBuilder.certification.enrolment
        .candidateBuilder()
        .withIdentity({
          lastName: 'Gallagher',
          firstName: 'Jack',
          birthdate: '1980-08-10',
        })
        .withSubscription(Frameworks.CORE)
        .withParameters({
          birthCity: 'Londres',
          birthCountry: 'ANGLETERRE',
          birthINSEECode: '99132',
          sex: 'M',
          sessionId,
          resultRecipientEmail: 'destinataire@gmail.com',
          email: 'jack@d.it',
          extraTimePercentage: '0.15',
          createdAt: null,
        })
        .build(),

      domainBuilder.certification.enrolment
        .candidateBuilder()
        .withIdentity({
          lastName: 'Jackson',
          firstName: 'Janet',
          birthdate: '2005-12-05',
        })
        .withSubscription(Frameworks.CORE)
        .withParameters({
          birthCity: 'AJACCIO',
          birthCountry: 'FRANCE',
          birthINSEECode: '2A004',
          sex: 'F',
          sessionId,
          resultRecipientEmail: 'destinataire@gmail.com',
          email: 'jaja@hotmail.fr',
          externalId: 'DEF456',
          createdAt: null,
        })
        .build(),
    ];
    expectedCandidates.forEach((c) => delete c.id);
    actualCandidates.forEach((c) => delete c.id);
    expect(actualCandidates).to.deep.equal(expectedCandidates);
  });
});
