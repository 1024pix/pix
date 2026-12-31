import type { Competence } from './Competence.js';

/**
 * Types of the Area model, which is JavaScript.
 * To delete when Area.js is converted to TypeScript.
 */
export type AreaFields = {
  id: string;
  code: string;
  name: string;
  title: string;
  color: string;
  competences: Competence[];
  frameworkId: string;
};

export class Area {
  id: string;
  code: string;
  name: string;
  title: string;
  color: string;
  competences: Competence[];
  frameworkId: string;

  constructor(fields: Partial<AreaFields>);
}
