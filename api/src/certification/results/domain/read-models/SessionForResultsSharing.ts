type Props = {
  id: number;
  date: string;
  time: string;
  certificationCenter: string;
};

export class SessionForResultsSharing {
  readonly id: number;
  readonly date: string;
  readonly time: string;
  readonly certificationCenter: string;

  constructor({ id, date, time, certificationCenter }: Props) {
    this.id = id;
    this.date = date;
    this.time = time;
    this.certificationCenter = certificationCenter;
  }
}
