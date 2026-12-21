import { NotFoundError } from '../../../../shared/domain/errors.js';

type CalibratedChallenge = { tubeId: string; challengeId: string; alpha: number; delta: number };

type VersionRepository = {
  getCalibrationVersionById: (certificationVersionId: number) => Promise<number | null>;
  getById: (params: { id: number }) => Promise<{ externalCalibrationId: number | null; tubeIds: string[] } | null>;
};
type CalibrationRepository = {
  find: (externalCalibrationId: number) => Promise<{ calibratedChallenges: CalibratedChallenge[] } | null>;
};
type CalibratedChallengesRepository = {
  saveMany: (params: { calibratedChallenges: CalibratedChallenge[]; calibrationVersionId: number }) => Promise<void>;
};

export async function createCalibratedChallenges({
  certificationVersionId,
  versionRepository,
  calibrationRepository,
  calibratedChallengesRepository,
}: {
  certificationVersionId: number;
  versionRepository: VersionRepository;
  calibrationRepository: CalibrationRepository;
  calibratedChallengesRepository: CalibratedChallengesRepository;
}): Promise<void> {
  const calibrationVersionId = await versionRepository.getCalibrationVersionById(certificationVersionId);
  if (!calibrationVersionId) {
    throw new NotFoundError(`No calibration version found for certification version id: ${certificationVersionId}`);
  }

  const version = await versionRepository.getById({ id: certificationVersionId });
  if (!version?.externalCalibrationId) {
    throw new NotFoundError(`No external calibration id found for certification version id: ${certificationVersionId}`);
  }

  const calibration = await calibrationRepository.find(version.externalCalibrationId);
  if (!calibration) {
    throw new NotFoundError(`No calibration found for external calibration id: ${version.externalCalibrationId}`);
  }

  const filteredChallenges = calibration.calibratedChallenges.filter(({ tubeId }) => version.tubeIds.includes(tubeId));

  await calibratedChallengesRepository.saveMany({
    calibratedChallenges: filteredChallenges,
    calibrationVersionId,
  });
}
