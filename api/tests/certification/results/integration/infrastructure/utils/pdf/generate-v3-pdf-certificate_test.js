import { readFile, writeFile } from 'node:fs/promises';
import url from 'node:url';

import { expect } from 'chai';
import dayjs from 'dayjs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { toBytes } from 'pdfkit/output';

import { generate } from '../../../../../../../src/certification/results/infrastructure/utils/pdf/generate-v3-pdf-certificate.js';
import { Frameworks } from '../../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { getI18n } from '../../../../../../../src/shared/infrastructure/i18n/i18n.js';
import { domainBuilder } from '../../../../../../tooling/domain-builder/domain-builder.js';

const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

describe('Integration | Infrastructure | Utils | Pdf | V3 Certificate Pdf', function () {
  let i18n, translate;

  beforeEach(function () {
    i18n = getI18n();
    translate = i18n.__;
  });

  describe('for a CORE or CLEA certification', function () {
    it('should generate a PDF buffer', async function () {
      // given
      const certificates = [domainBuilder.certification.results.buildCertificate()];

      // when
      const pdfBytes = await _generatePdfBytes({ certificates, i18n });

      // then
      expect(Buffer.from(pdfBytes).toString().substring(1, 4)).to.equal('PDF');
      expect(Buffer.from(pdfBytes).toString()).to.contain('/Type /Pages\n/Count 1');
    });

    it('should generate a page for each certificate', async function () {
      // given
      const certificates = [
        domainBuilder.certification.results.buildCertificate(),
        domainBuilder.certification.results.buildCertificate(),
        domainBuilder.certification.results.buildCertificate(),
      ];

      // when
      const pdfBytes = await _generatePdfBytes({
        certificates,
        i18n,
      });

      // then
      expect(Buffer.from(pdfBytes).toString()).to.contain('/Type /Pages\n/Count 3');
    });

    it('should display data content', async function () {
      // given
      const certificates = [
        domainBuilder.certification.results.buildCertificate({
          id: 123,
          firstName: 'Alain',
          lastName: 'Cendy',
          birthdate: '1977-04-14',
          birthplace: 'Saint-Ouen',
          isPublished: true,
          userId: 456,
          date: new Date('2020-01-01'),
          verificationCode: 'P-SOMECODE',
          deliveredAt: new Date('2021-05-05'),
          certificationCenter: 'Centre des poules bien dodues',
          pixScore: 256,
          reachedMeshIndex: 3,
          sessionId: 789,
        }),
        domainBuilder.certification.results.buildCertificate({
          id: 128,
          firstName: 'Alain',
          lastName: 'Terieur',
          birthdate: '2013-04-14',
          birthplace: 'Saint-Ouen',
          isPublished: true,
          userId: 123,
          date: new Date('2020-01-01'),
          verificationCode: 'P-123456BS',
          maxReachableLevelOnCertificationDate: 5,
          deliveredAt: new Date('2020-05-05'),
          certificationCenter: 'Centre des centres',
          pixScore: 256,
          reachedMeshIndex: 3,
          sessionId: 789,
        }),
      ];

      // when
      const pdfBytes = await _generatePdfBytes({ certificates, i18n });

      // then
      const parsedPdf = await getDocument({ data: pdfBytes }).promise;

      const pagesContent = [];
      for (let i = 1; i <= parsedPdf.numPages; i++) {
        const page = await parsedPdf.getPage(i);
        const content = await page.getTextContent();
        pagesContent.push(content.items.map((item) => item.str).join(' '));
      }

      expect(pagesContent.length).to.equal(2);

      pagesContent.forEach((pageContent, index) => {
        expect(pageContent).to.include(`Centre de certification : ${certificates[index].certificationCenter}`);
        expect(pageContent).to.include(
          `${certificates[index].firstName} ${certificates[index].lastName.toUpperCase()}`,
        );
        expect(pageContent).to.include(
          `né(e) le : ${dayjs(certificates[index].birthdate).format('DD/MM/YYYY')} à ${certificates[index].birthplace}`,
        );
        expect(pageContent).to.include(`le ${dayjs(certificates[index].deliveredAt).format('DD/MM/YYYY')}`);
        expect(pageContent).to.include(`${certificates[index].verificationCode}`);
        expect(pageContent).to.include(`${certificates[index].pixScore}`);
        expect(pageContent).to.include(translate('certification.meshlevel.CORE.LEVEL_INDEPENDENT_3.label'));
        expect(pageContent).to.include(translate('certification.meshlevel.CORE.LEVEL_INDEPENDENT_3.summary.user'));
        expect(pageContent).to.include(translate('certification.meshlevel.CORE.LEVEL_INDEPENDENT_3.description.user'));
        expect(pageContent).to.include(`${certificates[index].maxReachableScore}`);
        expect(pageContent).to.not.include(translate('certification.certificate.v3.complementary-content.title'));
      });
    });

    it('should display no birthdate when it is unknown', async function () {
      // given
      const certificates = [
        domainBuilder.certification.results.buildCertificate({ birthdate: null, birthplace: 'Saint-Ouen' }),
      ];

      // when
      const pdfBytes = await _generatePdfBytes({ certificates, i18n });

      // then
      const parsedPdf = await getDocument({ data: pdfBytes }).promise;
      const page = await parsedPdf.getPage(1);
      const text = await page.getTextContent();
      const content = text.items.map((item) => item.str).join(' ');

      expect(content).to.include('né(e) le : à Saint-Ouen');
    });

    it('snapshot', async function () {
      // given
      const certificates = [
        domainBuilder.certification.results.buildCertificate({
          id: 123,
          firstName: 'Alain',
          lastName: 'Cendy',
          birthdate: '1977-04-14',
          birthplace: 'Saint-Ouen',
          isPublished: true,
          userId: 456,
          date: new Date('2020-01-01'),
          verificationCode: 'P-SOMECODE',
          deliveredAt: new Date('2021-05-05'),
          certificationCenter: "L'université du Pix /",
          pixScore: 256,
          reachedMeshIndex: 3,
          sessionId: 789,
        }),
      ];
      const referencePdfPath = 'certificate-test.pdf';
      const pdfBytes = await _generatePdfBytes({ certificates, i18n });
      // To update the reference PDF (snapshot), pass `dryRun = false` to `_writeFile`,
      // run this test once to regenerate the file, then revert `dryRun` to `true`.
      await _writeFile(pdfBytes, referencePdfPath);

      // when
      const parsedPdf = await getDocument({ data: pdfBytes }).promise;
      const page = await parsedPdf.getPage(1);
      const text = await page.getTextContent();

      text.items.forEach((item) => {
        delete item.fontName;
      });
      text.styles = Object.values(text.styles);

      const expectedBuffer = await readFile(`${__dirname}${referencePdfPath}`);
      const expectedParsedPdf = await getDocument({ data: new Uint8Array(expectedBuffer) }).promise;
      const expectedPage = await expectedParsedPdf.getPage(1);
      const expectedText = await expectedPage.getTextContent();

      expectedText.items.forEach((item) => {
        delete item.fontName;
      });
      expectedText.styles = Object.values(expectedText.styles);

      // then
      expect(text).to.deep.equal(expectedText);
    });

    it('should generate a second page with competences results', async function () {
      // competences intentionally out of order to verify sorting (1.2, 1.3, 1.1)
      const resultCompetenceTree = domainBuilder.buildResultCompetenceTree({
        competenceTree: domainBuilder.buildCompetenceTree({
          areas: [
            domainBuilder.buildArea({
              code: '1',
              color: 'jaffa',
              competences: [
                domainBuilder.buildCompetence({ id: 'comp2', index: '1.2' }),
                domainBuilder.buildCompetence({ id: 'comp3', index: '1.3' }),
                domainBuilder.buildCompetence({ id: 'comp1', index: '1.1' }),
              ],
            }),
          ],
        }),
        competenceMarks: [
          domainBuilder.buildCompetenceMark({ competence_code: '1.1', level: 3 }),
          domainBuilder.buildCompetenceMark({ competence_code: '1.2', level: 0 }),
          domainBuilder.buildCompetenceMark({ competence_code: '1.3', level: -1 }),
        ],
      });
      const certificates = [
        domainBuilder.certification.results.buildCertificate({
          firstName: 'Alain',
          lastName: 'Cendy',
          pixScore: 256,
          resultCompetenceTree,
        }),
      ];

      // when
      const pdfBytes = await _generatePdfBytes({ certificates, i18n });

      // then
      expect(Buffer.from(pdfBytes).toString()).to.contain('/Type /Pages\n/Count 2');
      const parsedPdf = await getDocument({ data: pdfBytes }).promise;
      const page2 = await parsedPdf.getPage(2);
      // pdfjs-dist extracts justified text word-by-word (no trailing spaces), join(' ') produces
      // double spaces — normalize to make substring assertions reliable
      const content = (await page2.getTextContent()).items
        .map((item) => item.str)
        .join(' ')
        .replace(/\s+/g, ' ');

      expect(content).to.include('Alain Cendy');
      expect(content).to.include('256');
      expect(content).to.include(translate('certification.certificate.v3.competence-results.areas.1.label'));

      const comp1Title = translate('certification.certificate.v3.competence-results.areas.1.competences.1.title');
      expect(content).to.include(comp1Title);
      expect(content).to.include(translate('certification.certificate.v3.competence-results.level-tag') + '3');
      expect(content).to.include(
        translate('certification.certificate.v3.competence-results.areas.1.competences.1.levels.3'),
      );

      const comp2Title = translate('certification.certificate.v3.competence-results.areas.1.competences.2.title');
      const comp3Title = translate('certification.certificate.v3.competence-results.areas.1.competences.3.title');
      expect(content).to.include(comp2Title);
      expect(content).to.include(comp3Title);
      const levelNotObtained = translate('certification.certificate.v3.competence-results.level-not-obtained');
      // split produces n+1 parts for n occurrences, so length - 1 = count
      expect(content.split(levelNotObtained).length - 1).to.equal(2);

      expect(content.indexOf(comp1Title)).to.be.lessThan(content.indexOf(comp2Title));
      expect(content.indexOf(comp2Title)).to.be.lessThan(content.indexOf(comp3Title));
    });

    it('should not generate the competences page for a non-french locale', async function () {
      // given
      const resultCompetenceTree = domainBuilder.buildResultCompetenceTree();
      const certificates = [domainBuilder.certification.results.buildCertificate({ resultCompetenceTree })];

      // when
      const pdfBytes = await _generatePdfBytes({ certificates, i18n: getI18n('en') });

      // then
      expect(Buffer.from(pdfBytes).toString()).to.contain('/Type /Pages\n/Count 1');
    });

    describe('when the candidate global level is pre beginner (pix score under 64)', function () {
      it('should display data content without global level information and no competence page', async function () {
        // given
        const certificates = [
          domainBuilder.certification.results.buildCertificate({
            id: 123,
            firstName: 'Alain',
            lastName: 'Cendy',
            birthdate: '1977-04-14',
            birthplace: 'Saint-Ouen',
            isPublished: true,
            userId: 456,
            date: new Date('2020-01-01'),
            verificationCode: 'P-SOMECODE',
            maxReachableLevelOnCertificationDate: 5,
            deliveredAt: new Date('2021-05-05'),
            certificationCenter: 'Centre des poules bien dodues',
            pixScore: 50,
            reachedMeshIndex: 0,
            sessionId: 789,
          }),
        ];

        // when
        const pdfBytes = await _generatePdfBytes({ certificates, i18n });

        // then
        const parsedPdf = await getDocument({ data: pdfBytes }).promise;
        expect(parsedPdf.numPages).to.equal(1);

        const page = await parsedPdf.getPage(1);
        const text = await page.getTextContent();
        const content = text.items.map((item) => item.str).join(' ');

        expect(content).to.include(`Centre de certification : ${certificates[0].certificationCenter}`);
        expect(content).to.include(`${certificates[0].firstName} ${certificates[0].lastName.toUpperCase()}`);
        expect(content).to.include(
          `né(e) le : ${dayjs(certificates[0].birthdate).format('DD/MM/YYYY')} à ${certificates[0].birthplace}`,
        );
        expect(content).to.include(`le ${dayjs(certificates[0].deliveredAt).format('DD/MM/YYYY')}`);
        expect(content).to.include(`${certificates[0].verificationCode}`);
        expect(content).to.include(`${certificates[0].pixScore}`);
        expect(content).to.include(`${certificates[0].maxReachableScore}`);
        expect(content).to.not.include('Niveau global');
        expect(content).to.not.include('Votre niveau signifie que :');
      });
    });

    describe('when the candidate acquired a complementary certification (CLEA only)', function () {
      it('should display the complementary certification section', async function () {
        // given
        const certificates = [
          domainBuilder.certification.results.buildCertificate({
            id: 123,
            firstName: 'Alain',
            lastName: 'Cendy',
            birthdate: '1977-04-14',
            birthplace: 'Saint-Ouen',
            isPublished: true,
            userId: 456,
            date: new Date('2020-01-01'),
            verificationCode: 'P-SOMECODE',
            maxReachableLevelOnCertificationDate: 5,
            deliveredAt: new Date('2021-05-05'),
            certificationCenter: 'Centre des poules bien dodues',
            pixScore: 50,
            sessionId: 789,
            acquiredComplementaryCertification: { label: 'CléA Numérique' },
          }),
        ];

        // when
        const pdfBytes = await _generatePdfBytes({ certificates, i18n });

        // then
        const parsedPdf = await getDocument({ data: pdfBytes }).promise;

        const page = await parsedPdf.getPage(1);
        const text = await page.getTextContent();
        const content = text.items.map((item) => item.str).join(' ');

        expect(content).to.include(translate('certification.certificate.v3.complementary-content.title'));
      });
    });
  });

  for (const { framework, reachedMeshIndex, expectedLevel } of [
    { framework: Frameworks.DROIT, reachedMeshIndex: 1, expectedLevel: 'LEVEL_CONFIRMED' },
    { framework: Frameworks.PRO_SANTE, reachedMeshIndex: 2, expectedLevel: 'LEVEL_ADVANCED' },
  ]) {
    describe(`for a Pix+ ${framework} certification`, function () {
      it('should display Pix+ title, framework label, and level', async function () {
        // given
        const certificates = [
          domainBuilder.certification.results.buildCertificate({
            firstName: 'Marie',
            lastName: 'Durand',
            birthdate: '1985-03-21',
            birthplace: 'Lyon',
            verificationCode: 'P-PIXPLUS',
            deliveredAt: new Date('2024-02-10'),
            certificationCenter: 'Centre de certification',
            pixScore: 300,
            reachedMeshIndex,
            certificationFramework: framework,
          }),
        ];

        // when
        const pdfBytes = await _generatePdfBytes({ certificates, i18n });

        // then
        const parsedPdf = await getDocument({ data: pdfBytes }).promise;
        const page = await parsedPdf.getPage(1);
        const text = await page.getTextContent();
        const content = text.items.map((item) => item.str).join(' ');

        expect(content).to.include(translate('certification.certificate.v3.main-content.title-pix-plus'));
        expect(content).to.include(translate(`certification.certificate.v3.pix-plus-labels.${framework}`));
        expect(content).to.include('Marie DURAND');
        expect(content).to.include('P-PIXPLUS');
        expect(content).to.include(translate('certification.certificate.v3.score-content.level-explanation.user'));
        expect(content).to.include(translate(`certification.meshlevel.${framework}.${expectedLevel}.label`));
        expect(content).to.include(translate(`certification.meshlevel.${framework}.${expectedLevel}.summary.user`));
        expect(content).to.not.include(translate('certification.certificate.v3.complementary-content.title'));
      });
    });
  }

  describe('for a Pix+ certification', function () {
    it('should display no birthdate when it is unknown', async function () {
      // given
      const certificates = [
        domainBuilder.certification.results.buildCertificate({
          birthdate: null,
          birthplace: 'Lyon',
          reachedMeshIndex: 1,
          certificationFramework: Frameworks.DROIT,
        }),
      ];

      // when
      const pdfBytes = await _generatePdfBytes({ certificates, i18n });

      // then
      const parsedPdf = await getDocument({ data: pdfBytes }).promise;
      const page = await parsedPdf.getPage(1);
      const text = await page.getTextContent();
      const content = text.items.map((item) => item.str).join(' ');

      expect(content).to.include('né(e) le : à Lyon');
    });
  });

  describe('for a Pix+ EDU certification', function () {
    for (const { framework, eduV3ExternalJuryResult, expectedLevel } of [
      { framework: Frameworks.EDU_1ER_DEGRE, eduV3ExternalJuryResult: null, expectedLevel: 'LEVEL_ADMISSIBLE' },
      { framework: Frameworks.EDU_2ND_DEGRE, eduV3ExternalJuryResult: 'ADVANCED', expectedLevel: 'LEVEL_ADVANCED' },
      { framework: Frameworks.EDU_CPE, eduV3ExternalJuryResult: 'EXPERT', expectedLevel: 'LEVEL_EXPERT' },
    ]) {
      it(`should display the ${expectedLevel} level for ${framework}`, async function () {
        // given
        const certificates = [
          domainBuilder.certification.results.buildCertificate({
            firstName: 'Sophie',
            lastName: 'Leroy',
            birthdate: '1988-11-05',
            birthplace: 'Toulouse',
            verificationCode: 'P-EDUPIX',
            deliveredAt: new Date('2024-02-10'),
            certificationCenter: 'INSPE de Toulouse',
            pixScore: 280,
            reachedMeshIndex: 0,
            certificationFramework: framework,
            eduV3ExternalJuryResult,
          }),
        ];

        // when
        const pdfBytes = await _generatePdfBytes({ certificates, i18n });

        // then
        const parsedPdf = await getDocument({ data: pdfBytes }).promise;
        const page = await parsedPdf.getPage(1);
        const text = await page.getTextContent();
        const content = text.items.map((item) => item.str).join(' ');

        expect(content).to.include(translate('certification.certificate.v3.main-content.title-pix-plus'));
        expect(content).to.include(translate(`certification.certificate.v3.pix-plus-labels.${framework}`));
        expect(content).to.include('Sophie LEROY');
        expect(content).to.include(translate(`certification.meshlevel.${framework}.${expectedLevel}.label`));
        expect(content).to.include(translate(`certification.meshlevel.${framework}.${expectedLevel}.summary.user`));
      });
    }
  });

  describe('Pix+ snapshot', function () {
    it('snapshot', async function () {
      // given
      const certificates = [
        domainBuilder.certification.results.buildCertificate({
          id: 300,
          firstName: 'Marie',
          lastName: 'Durand',
          birthdate: '1985-03-21',
          birthplace: 'Lyon',
          verificationCode: 'P-PIXPLUS',
          deliveredAt: new Date('2024-02-10'),
          certificationCenter: "L'université du Pix /",
          pixScore: 300,
          reachedMeshIndex: 1,
          certificationFramework: Frameworks.DROIT,
        }),
      ];
      const referencePdfPath = 'pix-plus-certificate-test.pdf';
      const pdfBytes = await _generatePdfBytes({ certificates, i18n });
      // To update the reference PDF (snapshot), pass `dryRun = false` to `_writeFile`,
      // run this test once to regenerate the file, then revert `dryRun` to `true`.
      await _writeFile(pdfBytes, referencePdfPath);

      // when
      const parsedPdf = await getDocument({ data: pdfBytes }).promise;
      const page = await parsedPdf.getPage(1);
      const text = await page.getTextContent();

      text.items.forEach((item) => {
        delete item.fontName;
      });
      text.styles = Object.values(text.styles);

      const expectedBuffer = await readFile(`${__dirname}${referencePdfPath}`);
      const expectedParsedPdf = await getDocument({ data: new Uint8Array(expectedBuffer) }).promise;
      const expectedPage = await expectedParsedPdf.getPage(1);
      const expectedText = await expectedPage.getTextContent();

      expectedText.items.forEach((item) => {
        delete item.fontName;
      });
      expectedText.styles = Object.values(expectedText.styles);

      // then
      expect(text).to.deep.equal(expectedText);
    });
  });
});

async function _writeFile(bytes, outputFilename, dryRun = true) {
  // Note: to update or create the reference pdf, set dryRun to false.
  if (!dryRun) {
    await writeFile(`${__dirname}/${outputFilename}`, bytes);
  }
}

async function _generatePdfBytes({ certificates, i18n, options = {} }) {
  const pdfDocument = await generate({
    certificates,
    i18n,
    ...options,
  });

  return toBytes(pdfDocument);
}
