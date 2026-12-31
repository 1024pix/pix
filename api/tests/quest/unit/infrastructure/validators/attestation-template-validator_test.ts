import { expect } from 'chai';
import { PDFDict, PDFDocument, PDFName, PDFRef, PDFString } from 'pdf-lib';

import { isValidAttestationTemplate } from '../../../../../src/quest/infrastructure/validators/attestation-template-validator.ts';
import { AttestationTemplateFixture } from '../../../../tooling/fixtures/index.js';

const KIDS = PDFName.of('Kids');
const PARENT = PDFName.of('Parent');

describe('Quest | Unit | Infrastructure | Validators | attestation-template-validator', function () {
  it('accepts a well-formed template', async function () {
    const file = await AttestationTemplateFixture.getFile();

    expect(await isValidAttestationTemplate(file)).to.equal(true);
  });

  it('accepts a template whose fields hold their widgets as kids', async function () {
    const file = await buildPdf({ fieldNames: ['firstName', 'lastName', 'date'] });

    expect(await isValidAttestationTemplate(file)).to.equal(true);
  });

  context('when the file is not a readable PDF', function () {
    it('rejects anything but a buffer', async function () {
      expect(await isValidAttestationTemplate(undefined)).to.equal(false);
      expect(await isValidAttestationTemplate('%PDF-1.7')).to.equal(false);
    });

    it('rejects an empty file', async function () {
      expect(await isValidAttestationTemplate(Buffer.alloc(0))).to.equal(false);
    });

    it('rejects a PDF hidden behind another content', async function () {
      const file = await AttestationTemplateFixture.getFile();

      expect(await isValidAttestationTemplate(Buffer.concat([Buffer.from('<html></html>\n'), file]))).to.equal(false);
    });

    it('rejects a file with only a PDF signature', async function () {
      expect(await isValidAttestationTemplate(Buffer.from('%PDF-1.7\n'))).to.equal(false);
    });

    it('rejects a truncated PDF', async function () {
      const file = await AttestationTemplateFixture.getFile();

      expect(await isValidAttestationTemplate(file.subarray(0, 3000))).to.equal(false);
    });
  });

  context('when the template can not be filled', function () {
    it('rejects a PDF without form', async function () {
      expect(await isValidAttestationTemplate(await buildPdf({ fieldNames: [] }))).to.equal(false);
    });

    it('rejects a PDF with a missing field', async function () {
      expect(await isValidAttestationTemplate(await buildPdf({ fieldNames: ['firstName', 'lastName'] }))).to.equal(
        false,
      );
    });
  });

  context('when the structure is not a tree', function () {
    it('rejects a field being its own kid', async function () {
      const file = await alterTemplate((pdf, ref, field) => field.set(KIDS, pdf.context.obj([ref])));

      expect(await isValidAttestationTemplate(file)).to.equal(false);
    });

    it('rejects a field being its own parent', async function () {
      const file = await alterTemplate((_, ref, field) => field.set(PARENT, ref));

      expect(await isValidAttestationTemplate(file)).to.equal(false);
    });

    it('rejects a cycle between several fields', async function () {
      const file = await alterTemplate((pdf, ref, field) => {
        const kidRef = pdf.context.register(pdf.context.obj({ T: PDFString.of('kid'), Parent: ref, Kids: [ref] }));
        field.set(KIDS, pdf.context.obj([kidRef]));
      });

      expect(await isValidAttestationTemplate(file)).to.equal(false);
    });

    it('rejects shared fields, without walking through all their combinations', async function () {
      const file = await alterTemplate((pdf, _, field) => {
        let kidRef = pdf.context.register(pdf.context.obj({ T: PDFString.of('leaf'), FT: 'Tx' }));
        for (let depth = 0; depth < 60; depth++) {
          kidRef = pdf.context.register(pdf.context.obj({ T: PDFString.of('node'), Kids: [kidRef, kidRef] }));
        }
        field.set(KIDS, pdf.context.obj([kidRef]));
      });

      expect(await isValidAttestationTemplate(file)).to.equal(false);
    });

    it('rejects a cycle in the page tree', async function () {
      const file = await alterTemplate((pdf) => {
        const pagesRef = pdf.catalog.get(PDFName.of('Pages'))!;
        pdf.catalog.Pages().set(KIDS, pdf.context.obj([pagesRef]));
      });

      expect(await isValidAttestationTemplate(file)).to.equal(false);
    });
  });
});

async function buildPdf({ fieldNames }: { fieldNames: string[] }): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  page.drawText('Attestation');
  for (const name of fieldNames) pdf.getForm().createTextField(name).addToPage(page);
  return Buffer.from(await pdf.save());
}

async function alterTemplate(alter: (pdf: PDFDocument, ref: PDFRef, field: PDFDict) => void): Promise<Buffer> {
  const pdf = await PDFDocument.load(await AttestationTemplateFixture.getFile());
  const field = pdf.getForm().getTextField('firstName');
  alter(pdf, field.ref, field.acroField.dict);
  // updateFieldAppearances would make pdf-lib walk through the altered fields
  return Buffer.from(await pdf.save({ updateFieldAppearances: false, addDefaultPage: false }));
}
