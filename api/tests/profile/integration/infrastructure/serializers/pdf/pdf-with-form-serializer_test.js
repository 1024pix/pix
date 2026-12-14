import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import * as url from 'node:url';

import { expect } from 'chai';
import { decodePDFRawStream, PDFArray, PDFDocument } from 'pdf-lib';

import { serializeStream } from '../../../../../../src/profile/infrastructure/serializers/pdf/pdf-with-form-serializer.js';
import { isSameBinary } from '../../../../../tooling/test-utils/file.js';

const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

describe('Integration | Infrastructure | Serializers | Pdf | PdfWithForm', function () {
  context('#serializeStream', function () {
    context('when there is one object to serialize in pdf', function () {
      it('should return pdf as a buffer', async function () {
        // given
        const expectedFilename = '/expected-pdf-with-form.pdf';

        const stream = createReadStream(`${__dirname}/template.pdf`);
        const data = new Map();
        data.set('fullName', 'Ķatherine AvecUnCharChelou');
        data.set('date', '12/02/21');

        // when
        const buffer = await serializeStream(stream, data, new Date('2024-10-01'));

        await recreatePDFFileReferenceTest({ outputFilename: expectedFilename, buffer });

        // then
        expect(await isSameBinary(`${__dirname}${expectedFilename}`, buffer)).to.be.true;
      });
    });

    context('when there are multiple objects to serialize', function () {
      it('should return a single multi-page pdf as a buffer', async function () {
        // given
        const stream = createReadStream(`${__dirname}/template.pdf`);
        const data = [new Map(), new Map()];
        data[0].set('fullName', 'Nom complet 1');
        data[0].set('filename', 'Sans titre 1');
        data[1].set('fullName', 'Nom complet 2');
        data[1].set('filename', 'Sans titre 2');

        // when
        const buffer = await serializeStream(stream, data, new Date('2024-10-01'));

        // then
        expect(Buffer.isBuffer(buffer)).to.be.true;
        const pdfDoc = await PDFDocument.load(buffer);
        expect(pdfDoc.getPageCount()).to.equal(2);
      });

      it('should print a text at the font size declared by its template field', async function () {
        // given
        const stream = await buildTemplateStream('/Helv 18 Tf 0 g', 400, 30);
        const data = [new Map([['lastName', 'DUPONT']])];

        // when
        const buffer = await serializeStream(stream, data, new Date('2024-10-01'));

        // then
        expect(await readPrintedFontSizes(buffer)).to.deep.equal([18]);
      });

      it('should shrink a text which does not fit its field at the declared font size', async function () {
        // given
        const stream = await buildTemplateStream('/Helv 18 Tf 0 g', 100, 30);
        const data = [new Map([['lastName', 'A VERY LONG LAST NAME WHICH DOES NOT FIT']])];

        // when
        const buffer = await serializeStream(stream, data, new Date('2024-10-01'));

        // then
        const [fontSize] = await readPrintedFontSizes(buffer);
        expect(fontSize).to.be.below(18);
        expect(fontSize).to.be.at.least(6);
      });

      it('should print a text at the largest fitting font size when its template field declares none', async function () {
        // given
        const stream = await buildTemplateStream('/Helv 0 Tf 0 g', 400, 22);
        const data = [new Map([['lastName', 'DUPONT']])];

        // when
        const buffer = await serializeStream(stream, data, new Date('2024-10-01'));

        // then
        const [fontSize] = await readPrintedFontSizes(buffer);
        expect(fontSize).to.equal(16);
      });

      it('should never print a text above 24 pt nor below 6 pt', async function () {
        // given
        const tallFieldStream = await buildTemplateStream('/Helv 0 Tf 0 g', 400, 200);
        const tinyFieldStream = await buildTemplateStream('/Helv 0 Tf 0 g', 10, 8);
        const data = [new Map([['lastName', 'DUPONT']])];

        // when
        const tallFieldBuffer = await serializeStream(tallFieldStream, data, new Date('2024-10-01'));
        const tinyFieldBuffer = await serializeStream(tinyFieldStream, data, new Date('2024-10-01'));

        // then
        expect(await readPrintedFontSizes(tallFieldBuffer)).to.deep.equal([24]);
        expect(await readPrintedFontSizes(tinyFieldBuffer)).to.deep.equal([6]);
      });
    });
  });
});

async function buildTemplateStream(defaultAppearance, fieldWidth, fieldHeight) {
  const template = await PDFDocument.create();
  const page = template.addPage([842, 595]);
  // A page without any drawing has no content and cannot be embedded
  page.drawRectangle({ x: 0, y: 0, width: 10, height: 10 });
  const field = template.getForm().createTextField('lastName');
  field.addToPage(page, { x: 50, y: 300, width: fieldWidth, height: fieldHeight });
  field.acroField.setDefaultAppearance(defaultAppearance);
  return Readable.from([Buffer.from(await template.save({ updateFieldAppearances: false }))]);
}

async function readPrintedFontSizes(buffer) {
  const pdfDoc = await PDFDocument.load(buffer);
  const contents = pdfDoc.getPage(0).node.Contents();
  const streams =
    contents instanceof PDFArray ? contents.asArray().map((ref) => pdfDoc.context.lookup(ref)) : [contents];
  const operators = streams
    .map((stream) => Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1'))
    .join('\n');
  return [...operators.matchAll(/([\d.]+)\s+Tf/g)].map(([, fontSize]) => Number(fontSize));
}

async function recreatePDFFileReferenceTest({ buffer, outputFilename, dryRun = true }) {
  // Note: to update or create the reference pdf, set dryRun to false.
  if (!dryRun) {
    await writeFile(`${__dirname}/${outputFilename}`, buffer);
  }
}
