import type { Skill } from './Skill.ts';

export class Challenge {
  id: string;
  discriminant: number;
  difficulty: number;
  skill: Skill;

  constructor({
    id,
    discriminant,
    difficulty,
    skill,
  }: {
    id: string;
    discriminant: number;
    difficulty: number;
    skill: Skill;
  }) {
    this.id = id;
    this.discriminant = discriminant;
    this.difficulty = difficulty;
    this.skill = skill;
  }
}
