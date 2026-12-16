type Area = {
  code: string;
  name: string | null;
};

export type CompetenceProps = {
  id: string;
  code: string;
  name: string | null;
  area: Area;
};

export class Competence {
  readonly id: string;
  readonly code: string;
  readonly name: string | null;
  readonly area: Area;

  constructor(props: CompetenceProps) {
    this.id = props.id;
    this.code = props.code;
    this.name = props.name;
    this.area = props.area;
  }
}
