import type { CalibrationVersionDTO } from '../../../src/certification/configuration/domain/models/CalibrationVersion.ts';
import type { CalibrationVersionRow } from '../../../src/certification/configuration/infrastructure/repositories/calibration-version-repository.ts';
import { SCOPES } from '../../../src/certification/shared/domain/models/Scopes.js';
import { databaseBuffer } from '../database-buffer.ts';

export function buildCalibrationVersion({
  id = databaseBuffer.getNextId(),
  scope = SCOPES.CORE,
  globalMeshes,
  competencesMeshes,
  calibratedAt = new Date('2000-12-20'),
  externalCalibrationId = null,
}: CalibrationVersionDTO = {}): CalibrationVersionRow {
  return databaseBuffer.pushInsertable({
    tableName: 'calibration_versions',
    values: {
      id,
      scope,
      globalMeshes: globalMeshes ? JSON.stringify(globalMeshes) : null,
      competencesMeshes: competencesMeshes ? JSON.stringify(competencesMeshes) : null,
      externalCalibrationId,
      calibratedAt,
    },
  });
}
