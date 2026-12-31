import type { Skill } from './Skill.js';

/**
 * Types of the Tube model, which is JavaScript.
 * To delete when Tube.js is converted to TypeScript.
 */
export type TubeFields = {
  id: string;
  name: string;
  practicalTitle: string;
  practicalDescription: string;
  isMobileCompliant: boolean;
  isTabletCompliant: boolean;
  skills: Skill[];
  competenceId: string;
  thematicId: string;
  skillIds: string[];
};

export class Tube {
  id: string;
  name: string;
  practicalTitle: string;
  practicalDescription: string;
  isMobileCompliant: boolean;
  isTabletCompliant: boolean;
  skills: Skill[];
  competenceId: string;
  thematicId: string;
  skillIds: string[];

  constructor(fields?: Partial<TubeFields>);

  get maxLevel(): number | null;

  addSkill(skill: Skill): void;
  getEasierThan(skill: Skill): Skill[];
  getHarderThan(skill: Skill): Skill[];
  getHardestSkill(): Skill;
  hasSkill(skillId: string): boolean;
}
