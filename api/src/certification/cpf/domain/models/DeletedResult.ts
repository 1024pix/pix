import { z } from 'zod';

import {
  idTechniqueSchema,
  PassageCertification,
  type PassageCertificationProps,
  titulaireSchemaShape,
} from './PassageCertification.ts';

const DeletedResultSchema = z.object({ idTechnique: idTechniqueSchema, ...titulaireSchemaShape });

export class DeletedResult extends PassageCertification {
  constructor(props: PassageCertificationProps) {
    super(props);
  }

  protected get schema() {
    return DeletedResultSchema;
  }
}
