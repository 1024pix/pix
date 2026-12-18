import { readFile } from 'node:fs/promises';

import { XmlDocument, XmlParseError, XmlValidateError, XsdValidator } from 'libxml2-wasm';

const xsd = await readFile(new URL('./certifications-cdc-creation.xsd', import.meta.url), 'utf8');
const schemaDocument = XmlDocument.fromString(xsd);
const validator = XsdValidator.fromDoc(schemaDocument);

const ELEMENT_PATTERN = /^Element '(?:\{[^}]*\})?([^']+)'/;
const FACET_PATTERN = /\[facet '([^']+)'\]/;

export function findCreationFluxViolations(xml: string): string[] {
  let xmlDocument: XmlDocument;
  try {
    xmlDocument = XmlDocument.fromString(xml);
  } catch (error) {
    if (!(error instanceof XmlParseError)) throw error;
    return ['document: not well-formed'];
  }

  try {
    validator.validate(xmlDocument);
    return [];
  } catch (error) {
    if (!(error instanceof XmlValidateError)) throw error;
    return error.message
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map(toViolationWithoutValue);
  } finally {
    xmlDocument.dispose();
  }
}

function toViolationWithoutValue(libxmlMessage: string): string {
  const element = ELEMENT_PATTERN.exec(libxmlMessage)?.[1] ?? 'unknown element';
  return `${element}: ${describeViolation(libxmlMessage)}`;
}

function describeViolation(libxmlMessage: string): string {
  const facet = FACET_PATTERN.exec(libxmlMessage)?.[1];
  if (facet) return facet;
  if (libxmlMessage.includes('Missing child element')) return 'missing child element';
  if (libxmlMessage.includes('This element is not expected')) return 'unexpected element';
  return 'invalid value';
}
