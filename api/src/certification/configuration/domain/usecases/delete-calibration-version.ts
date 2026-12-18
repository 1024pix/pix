type VersionRepository = {
  getCalibrationVersionById: (certificationVersionId: number) => Promise<number | null>;
  unsetCalibrationVersionById: (certificationVersionId: number) => Promise<void>;
};

type CalibrationVersionRepository = {
  deleteCalibrationVersion: (certificationVersionId: number) => Promise<void>;
};

export async function deleteCalibrationVersion({
  certificationVersionId,
  versionRepository,
  calibrationVersionRepository,
}: {
  certificationVersionId: number;
  versionRepository: VersionRepository;
  calibrationVersionRepository: CalibrationVersionRepository;
}) {
  const calibrationVersionId = await versionRepository.getCalibrationVersionById(certificationVersionId);
  if (calibrationVersionId) {
    await versionRepository.unsetCalibrationVersionById(certificationVersionId);
    await calibrationVersionRepository.deleteCalibrationVersion(calibrationVersionId);
  }
}
