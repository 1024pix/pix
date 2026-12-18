import { NotFoundError } from '../../../../shared/domain/errors.js';
import { CalibrationVersion, type CompetenceMesh, type Mesh } from '../models/CalibrationVersion.ts';

type VersionRepository = {
  getCalibrationVersionById: (certificationVersionId: number) => Promise<number | null>;
};
type CalibrationVersionRepository = {
  getById: (calibrationVersionId: number) => Promise<CalibrationVersion | null>;
  createOrUpdate: (calibrationVersion: CalibrationVersion) => Promise<CalibrationVersion>;
};

export async function updateCalibrationVersionScoring({
  certificationVersionId,
  globalMeshes,
  competencesMeshes,
  versionRepository,
  calibrationVersionRepository,
}: {
  certificationVersionId: number;
  globalMeshes: Mesh[];
  competencesMeshes?: CompetenceMesh[] | null;
  versionRepository: VersionRepository;
  calibrationVersionRepository: CalibrationVersionRepository;
}): Promise<CalibrationVersion> {
  const calibrationVersionId = await versionRepository.getCalibrationVersionById(certificationVersionId);
  if (!calibrationVersionId) {
    throw new NotFoundError(`No calibration version found for certification version id: ${certificationVersionId}`);
  }
  const calibrationVersion = await calibrationVersionRepository.getById(calibrationVersionId);
  if (!calibrationVersion) {
    throw new NotFoundError(`Calibration version ${calibrationVersionId} not found`);
  }
  calibrationVersion.updateMeshes({ globalMeshes, competencesMeshes });
  await calibrationVersionRepository.createOrUpdate(calibrationVersion);
  return calibrationVersion;
}
