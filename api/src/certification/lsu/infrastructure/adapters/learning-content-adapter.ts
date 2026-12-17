import * as learningContentApi from '../../../../learning-content/application/api/learning-content-api.ts';
import { PIX_ORIGIN } from '../../../../shared/constants.js';
import { Competence } from '../../domain/models/Competence.ts';

type Dependencies = {
  learningContentApi: Pick<typeof learningContentApi, 'findByFrameworkName'>;
};

export async function findPixCompetences({
  dependencies = { learningContentApi },
}: { dependencies?: Dependencies } = {}): Promise<Competence[]> {
  const { frameworkDTOs } = await dependencies.learningContentApi.findByFrameworkName({ frameworkName: PIX_ORIGIN });

  return frameworkDTOs.flatMap((frameworkDTO) =>
    frameworkDTO.areaDTOs.flatMap((areaDTO) =>
      areaDTO.competenceDTOs.map(
        (competenceDTO) =>
          new Competence({
            id: competenceDTO.id,
            code: competenceDTO.index,
            name: competenceDTO.name,
            area: { code: areaDTO.code, name: areaDTO.title },
          }),
      ),
    ),
  );
}
