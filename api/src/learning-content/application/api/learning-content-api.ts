import { FRENCH_SPOKEN } from '../../../shared/domain/services/locale-service.js';
import { NoTubesProvidedError, SomeTubesNotFoundError } from '../../domain/errors.js';
import {
  findByFrameworkName as findLearningContentViewByFrameworkName,
  findByTubeIds as findLearningContentViewByTubeIds,
} from '../../infrastructure/repositories/learning-content-view-repository.js';
import { LearningContentDTO } from './models/LearningContentDTO.ts';

type LearningContentResultError = NoTubesProvidedError | SomeTubesNotFoundError | null;

class LearningContentResult {
  readonly learningContentDTO: LearningContentDTO | null;
  readonly error: LearningContentResultError;

  constructor({
    learningContentDTO,
    error,
  }: {
    learningContentDTO: LearningContentDTO | null;
    error: LearningContentResultError;
  }) {
    this.learningContentDTO = learningContentDTO;
    this.error = error;
  }
}

/**
 * @example
 * const { learningContentDTO, error } = await learningContentAPI.findByTubeIds({ tubeIds });
 * if (error instanceof learningContentAPI.NoTubesProvidedError) {
 *   throw new MyDomainError(error.message);
 * }
 * if (error instanceof learningContentAPI.SomeTubesNotFoundError) {
 *   logger.error({ missingTubeIds: error.missingTubeIds }, '...');
 *   // handle the error report in your own way,
 *   // learningContentDTO.frameworkDTOs will still contain some results
 * }
 * for (const frameworkDTO of learningContentDTO.frameworkDTOs) { ... }
 */
export async function findByTubeIds({
  tubeIds = [],
  locale = FRENCH_SPOKEN,
}: {
  tubeIds?: string[];
  locale?: string;
}): Promise<LearningContentResult> {
  if (!tubeIds?.length) {
    return new LearningContentResult({
      learningContentDTO: null,
      error: new NoTubesProvidedError(),
    });
  }

  const learningContentView = await findLearningContentViewByTubeIds(tubeIds);

  const foundTubeIds = learningContentView.frameworkViews
    .flatMap((framework) =>
      framework.areaViews
        .flatMap((area) => area.competenceViews)
        .flatMap((competence) => competence.thematicViews)
        .flatMap((thematic) => thematic.tubeViews),
    )
    .map((tube) => tube.id);

  const missingTubeIdsSet = new Set(tubeIds).difference(new Set(foundTubeIds));
  if (missingTubeIdsSet.size > 0 && missingTubeIdsSet.size !== tubeIds.length) {
    return new LearningContentResult({
      learningContentDTO: LearningContentDTO.buildFromView(learningContentView, locale),
      error: new SomeTubesNotFoundError(Array.from(missingTubeIdsSet.values())),
    });
  }

  return new LearningContentResult({
    learningContentDTO: LearningContentDTO.buildFromView(learningContentView, locale),
    error: null,
  });
}

export async function findByFrameworkName({
  frameworkName,
  locale = FRENCH_SPOKEN,
}: {
  frameworkName: string;
  locale?: string;
}): Promise<LearningContentDTO> {
  const learningContentView = await findLearningContentViewByFrameworkName(frameworkName);
  return LearningContentDTO.buildFromView(learningContentView, locale);
}

export { NoTubesProvidedError, SomeTubesNotFoundError };
