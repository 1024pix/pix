import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { InvalidJuryLevelError, NotFoundError } from '../../../../shared/domain/errors.js';
import { ComplementaryCertificationCourseResult } from '../../../shared/domain/models/ComplementaryCertificationCourseResult.js';

export async function saveJuryComplementaryCertificationCourseResult({
  complementaryCertificationCourseId,
  juryLevel,
  complementaryCertificationCourseResultRepository,
  complementaryCertificationCourseRepository,
  certificationResultAdapter,
}) {
  const pixSourceComplementaryCertificationCourseResult =
    await complementaryCertificationCourseResultRepository.getPixSourceResultByComplementaryCertificationCourseId({
      complementaryCertificationCourseId,
    });

  if (!pixSourceComplementaryCertificationCourseResult) {
    throw new NotFoundError(
      "Aucun résultat de certification Pix n'a été trouvé pour cette certification complémentaire.",
    );
  }

  if (juryLevel === ComplementaryCertificationCourseResult.juryOptions.UNSET) {
    const certificationCourseId = await complementaryCertificationCourseRepository.getCertificationCourseId({
      complementaryCertificationCourseId,
    });
    await DomainTransaction.execute(async () => {
      await complementaryCertificationCourseResultRepository.removeExternalJuryResult({
        complementaryCertificationCourseId,
      });
      await certificationResultAdapter.updateEduV2ExternalJuryResult({
        certificationCourseId,
        v2EduVoletExterneBadgeId: null,
        v2EduVoletExterneAcquired: null,
      });
    });
    return;
  }

  const { complementaryCertificationBadgeId } = pixSourceComplementaryCertificationCourseResult;
  const allowedJuryLevels =
    await complementaryCertificationCourseResultRepository.getAllowedJuryLevelIdsByComplementaryCertificationBadgeId({
      complementaryCertificationBadgeId,
    });

  if (![...allowedJuryLevels, ComplementaryCertificationCourseResult.juryOptions.REJECTED].includes(juryLevel)) {
    throw new InvalidJuryLevelError();
  }

  const externalComplementaryCertificationCourseResult = ComplementaryCertificationCourseResult.buildFromJuryLevel({
    juryLevel,
    complementaryCertificationBadgeId,
    complementaryCertificationCourseId,
  });
  const certificationCourseId = await complementaryCertificationCourseRepository.getCertificationCourseId({
    complementaryCertificationCourseId,
  });

  await DomainTransaction.execute(async () => {
    await complementaryCertificationCourseResultRepository.save(externalComplementaryCertificationCourseResult);
    await certificationResultAdapter.updateEduV2ExternalJuryResult({
      certificationCourseId,
      v2EduVoletExterneBadgeId: externalComplementaryCertificationCourseResult.complementaryCertificationBadgeId,
      v2EduVoletExterneAcquired: externalComplementaryCertificationCourseResult.acquired,
    });
  });
}
