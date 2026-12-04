export class Skill {
  id: string;
  competenceId: string;
  tubeId: string;

  constructor({ id, competenceId, tubeId }: { id: string; competenceId: string; tubeId: string }) {
    this.id = id;
    this.competenceId = competenceId;
    this.tubeId = tubeId;
  }
}
