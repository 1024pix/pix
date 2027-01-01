import { KnowledgeElement, type KnowledgeElementFields } from '../../../../shared/domain/models/KnowledgeElement.js';

type SnapshotableKnowledgeElement = Partial<Omit<KnowledgeElementFields, 'createdAt'>> & {
  createdAt?: Date | string;
};

// bounded-context: should be transformed to a KnowledgeElementSnapshot model with a factory fromCollection(KEs)
class KnowledgeElementCollection {
  private readonly knowledgeElements: SnapshotableKnowledgeElement[];

  constructor(knowledgeElements: SnapshotableKnowledgeElement[] = []) {
    this.knowledgeElements = knowledgeElements;
  }

  toSnapshot(): string {
    return JSON.stringify(
      KnowledgeElement.toLatestUniqNonResetCollection(this.knowledgeElements).map(
        ({ createdAt, source, status, earnedPix, skillId, competenceId }) => {
          return { createdAt, source, status, earnedPix, skillId, competenceId };
        },
      ),
    );
  }
}

export { KnowledgeElementCollection };
