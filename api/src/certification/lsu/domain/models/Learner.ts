export type LearnerProps = {
  userId: number;
};

export class Learner {
  readonly userId: number;

  constructor(props: LearnerProps) {
    this.userId = props.userId;
  }
}
