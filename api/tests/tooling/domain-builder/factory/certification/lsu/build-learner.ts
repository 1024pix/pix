import { Learner, type LearnerProps } from '../../../../../../src/certification/lsu/domain/models/Learner.ts';

export function buildLearner({ userId = 123 }: Partial<LearnerProps> = {}) {
  return new Learner({ userId });
}
