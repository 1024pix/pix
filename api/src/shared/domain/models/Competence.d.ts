import type { Skill } from './Skill.js';
import type { Thematic } from './Thematic.js';
import type { Tube } from './Tube.js';

/**
 * Types of the Competence model, which is JavaScript.
 * To delete when Competence.js is converted to TypeScript.
 */
export type CompetenceFields = {
  id: string;
  name: string;
  index: string;
  description: string;
  origin: string;
  areaId: string;
  skillIds: string[];
  thematicIds: string[];
  thematics: Thematic[];
  tubes: Tube[];
};

export class Competence {
  id: string;
  name: string;
  index: string;
  description: string;
  origin: string;
  areaId: string;
  level: number;
  skillIds: string[];
  thematicIds: string[];
  thematics: Thematic[];
  tubes: Tube[];

  constructor(fields: Partial<CompetenceFields>);

  get fullName(): string;
  get skills(): Skill[];
  get reference(): string;
  get skillCount(): number;

  hasSkill(skillId: string): boolean;
  getSkill(skillId: string): Skill | null;
}
