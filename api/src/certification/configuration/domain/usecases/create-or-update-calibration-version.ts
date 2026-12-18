import { CalibrationVersion, type Scope } from '../models/CalibrationVersion.ts';

type VersionRepository = {
  getCalibrationVersionById: (certificationVersionId: number) => Promise<number | null>;
  setCalibrationVersionById: (certificationVersionId: number, calibrationVersionId: number) => Promise<void>;
};
type CalibrationVersionRepository = {
  getById: (calibrationVersionId: number) => Promise<CalibrationVersion>;
  createOrUpdate: (calibrationVersion: CalibrationVersion) => Promise<CalibrationVersion>;
};
type CalibrationRepository = {
  getCalibrationInfoById: (externalCalibrationId: number) => Promise<{ calibratedAt: Date; scope: Scope }>;
};

export async function createOrUpdateCalibrationVersion({
  certificationVersionId,
  externalCalibrationId,
  versionRepository,
  calibrationVersionRepository,
  calibrationRepository,
}: {
  certificationVersionId: number;
  externalCalibrationId: number;
  versionRepository: VersionRepository;
  calibrationVersionRepository: CalibrationVersionRepository;
  calibrationRepository: CalibrationRepository;
}): Promise<CalibrationVersion> {
  const calibrationVersionId = await versionRepository.getCalibrationVersionById(certificationVersionId);
  const { calibratedAt, scope } = await calibrationRepository.getCalibrationInfoById(externalCalibrationId);

  let calibrationVersion;
  if (calibrationVersionId) {
    calibrationVersion = await calibrationVersionRepository.getById(calibrationVersionId);
    calibrationVersion.updateExternalCalibration({ calibratedAt, externalCalibrationId });
  } else {
    calibrationVersion = new CalibrationVersion({
      externalCalibrationId,
      globalMeshes: null,
      competencesMeshes: null,
      calibratedAt,
      scope,
    });
  }

  calibrationVersion = await calibrationVersionRepository.createOrUpdate(calibrationVersion);
  await versionRepository.setCalibrationVersionById(certificationVersionId, calibrationVersion.id!);
  return calibrationVersion;
}
