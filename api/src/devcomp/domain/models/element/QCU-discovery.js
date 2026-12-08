import { QCU } from './QCU.js';

class QCUDiscovery extends QCU {
  constructor({ id, instruction, proposals, solution, hasShortProposals = false, neutralFeedback } = {}) {
    super({
      id,
      instruction,
      proposals,
      solution,
      type: 'qcu-discovery',
      neutralFeedback,
    });

    this.hasShortProposals = Boolean(hasShortProposals);
    this.solution = solution;
    this.neutralFeedback = neutralFeedback;
  }
}

export { QCUDiscovery };
