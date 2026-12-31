import { PDFArray, PDFDict, PDFDocument, PDFName } from 'pdf-lib';

const PDF_SIGNATURE = '%PDF-';

// Fields filled in when an attestation is generated, see User.toForm in the profile context
const REQUIRED_FIELD_NAMES = ['firstName', 'lastName', 'date'];

export async function isValidAttestationTemplate(file: unknown): Promise<boolean> {
  if (!Buffer.isBuffer(file)) return false;
  if (file.toString('latin1', 0, PDF_SIGNATURE.length) !== PDF_SIGNATURE) return false;

  try {
    const pdf = await PDFDocument.load(file, { throwOnInvalidObject: true, updateMetadata: false });

    // Must come first: pdf-lib walks these structures recursively, without any protection
    return hasSafeStructure(pdf) && hasDrawablePage(pdf) && hasRequiredFields(pdf);
  } catch {
    // pdf-lib throws errors of many types (including TypeError) on a malformed document
    return false;
  }
}

function hasSafeStructure(pdf: PDFDocument): boolean {
  const pages = pdf.catalog.lookup(PDFName.of('Pages'));
  const acroForm = pdf.catalog.lookup(PDFName.of('AcroForm'));
  if (!(acroForm instanceof PDFDict)) return false;

  const fields = acroForm.lookup(PDFName.of('Fields'));
  if (!(fields instanceof PDFArray)) return false;

  return isForest([pages]) && isForest(resolveItems(fields));
}

// Each node must be reached only once, which excludes cycles as well as shared nodes (whose traversal
// can be exponential), and must not declare another parent than the node it was reached from.
function isForest(roots: unknown[]): boolean {
  const visitedNodes = new Set<PDFDict>();
  const nodesToVisit: { node: unknown; parent?: PDFDict }[] = roots.map((node) => ({ node }));

  while (nodesToVisit.length > 0) {
    const { node, parent } = nodesToVisit.pop()!;
    if (!(node instanceof PDFDict) || visitedNodes.has(node)) return false;
    visitedNodes.add(node);

    if (node.has(PDFName.of('Parent')) && node.lookup(PDFName.of('Parent')) !== parent) return false;

    if (!node.has(PDFName.of('Kids'))) continue;
    const kids = node.lookup(PDFName.of('Kids'));
    if (!(kids instanceof PDFArray)) return false;
    for (const kid of resolveItems(kids)) nodesToVisit.push({ node: kid, parent: node });
  }

  return true;
}

function resolveItems(array: PDFArray): unknown[] {
  return Array.from({ length: array.size() }, (_, index) => array.lookup(index));
}

function hasDrawablePage(pdf: PDFDocument): boolean {
  return pdf.getPageCount() > 0 && Boolean(pdf.getPage(0).node.Contents());
}

function hasRequiredFields(pdf: PDFDocument): boolean {
  const form = pdf.getForm();
  // getTextField throws when the field is missing or is not a text field
  return REQUIRED_FIELD_NAMES.every((name) => form.getTextField(name).acroField.getWidgets().length > 0);
}
