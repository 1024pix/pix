import type { Tube } from './Tube.js';

/**
 * Types of the Thematic model, which is JavaScript.
 * To delete when Thematic.js is converted to TypeScript.
 */
export type ThematicFields = {
  id: string;
  name: string;
  index: number;
  competenceId: string;
  tubeIds: string[];
  tubes: Tube[];
};

export class Thematic {
  id: string;
  name: string;
  index: number;
  competenceId: string;
  tubeIds: string[];
  tubes: Tube[];

  constructor(fields?: Partial<ThematicFields>);
}
