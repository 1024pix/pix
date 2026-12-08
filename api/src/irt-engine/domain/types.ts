export type Skill = {
  id: string;
  competenceId: string;
  tubeId: string;
};

export type Challenge = {
  id: string;
  discriminant: number;
  difficulty: number;
  skill: Skill;
};

export type Answer = {
  id: string;
  challengeId: string;
  isOk(): boolean;
};
