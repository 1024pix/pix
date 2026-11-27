import dayjs from 'dayjs';

import { NotFoundError } from '../../../shared/domain/errors.js';
import { featureToggles } from '../../../shared/infrastructure/feature-toggles/index.js';
import { getI18nFromRequest } from '../../../shared/infrastructure/i18n/i18n.js';
import { createZipStream } from '../../../shared/infrastructure/utils/zip/create-zip-stream.ts';
import { AlgorithmEngineVersion } from '../../shared/domain/models/AlgorithmEngineVersion.js';
import { CertificationResultsLinkByEmailToken } from '../domain/models/tokens/CertificationResultsLinkByEmailToken.js';
import { CertificationResultsLinkToken } from '../domain/models/tokens/CertificationResultsLinkToken.js';
import * as sessionResultsLinkService from '../domain/services/session-results-link-service.js';
import { usecases } from '../domain/usecases/index.js';
import * as certifiedProfileRepository from '../infrastructure/repositories/certified-profile-repository.js';
import * as sessionForResultsSharingRepository from '../infrastructure/repositories/session-for-results-sharing-repository.js';
import * as certifiedProfileSerializer from '../infrastructure/serializers/certified-profile-serializer.js';
import { serialize, serializeFilename } from '../infrastructure/serializers/csv/certification-results.ts';
import { getCleaCertifiedCandidateCsv } from '../infrastructure/utils/csv/certification-results/get-clea-certified-candidate-csv.js';

async function getCleaCertifiedCandidateDataCsv(request, h, dependencies = { getCleaCertifiedCandidateCsv }) {
  const sessionId = request.params.sessionId;
  const { session, cleaCertifiedCandidateData } = await usecases.getCleaCertifiedCandidateBySession({ sessionId });
  const csvResult = await dependencies.getCleaCertifiedCandidateCsv({
    cleaCertifiedCandidates: cleaCertifiedCandidateData,
  });

  const dateWithTime = dayjs(session.date + ' ' + session.time)
    .locale('fr')
    .format('YYYYMMDD_HHmm');
  const fileName = `${dateWithTime}_candidats_certifies_clea_${sessionId}.csv`;

  return h
    .response(csvResult)
    .header('Content-Type', 'text/csv;charset=utf-8')
    .header('Content-Disposition', `attachment; filename=${fileName}`);
}

async function getSessionResultsByRecipientEmail(request, h) {
  const i18n = getI18nFromRequest(request);
  const token = request.params.token;
  const { resultRecipientEmail, sessionId } = CertificationResultsLinkByEmailToken.decode(token);

  if (!(await shouldReadNewCertificationResults(sessionId))) {
    const csvResult = await usecases.getSessionCertificationResultsCsv({
      sessionId,
      resultRecipientEmail,
      i18n,
    });

    return h
      .response(csvResult.content)
      .header('Content-Type', 'text/csv;charset=utf-8')
      .header('Content-Disposition', `attachment; filename=${csvResult.filename}`);
  }

  const { certificationResults, sessionInfo } = await usecases.getSessionResultsForRecipient({
    sessionId,
    resultRecipientEmail,
  });

  const csv = serialize(certificationResults, i18n);
  const filename = serializeFilename(sessionInfo, i18n);
  return h
    .response(csv)
    .header('Content-Type', 'text/csv;charset=utf-8')
    .header('Content-Disposition', `attachment; filename=${filename}`);
}

async function postSessionResultsToDownload(request, h) {
  const i18n = getI18nFromRequest(request);
  const { sessionId } = CertificationResultsLinkToken.decode(request.payload.token);

  if (!(await shouldReadNewCertificationResults(sessionId))) {
    const csvResult = await usecases.getSessionCertificationResultsCsv({
      sessionId,
      i18n,
    });

    return h
      .response(csvResult.content)
      .header('Content-Type', 'text/csv;charset=utf-8')
      .header('Content-Disposition', `attachment; filename=${csvResult.filename}`);
  }

  const { certificationResults, sessionInfo } = await usecases.getSessionResults({
    sessionId,
  });

  const csv = serialize(certificationResults, i18n);
  const filename = serializeFilename(sessionInfo, i18n);
  return h
    .response(csv)
    .header('Content-Type', 'text/csv;charset=utf-8')
    .header('Content-Disposition', `attachment; filename=${filename}`);
}

async function getCertifiedProfile(
  request,
  h,
  dependencies = { certifiedProfileRepository, certifiedProfileSerializer },
) {
  const certificationCourseId = request.params.id;
  //TODO add passthrough usecase to remove link between application and infrastructure
  const certifiedProfile = await dependencies.certifiedProfileRepository.get(certificationCourseId);
  return dependencies.certifiedProfileSerializer.serialize(certifiedProfile);
}

function generateSessionResultsDownloadLink(request, h, dependencies = { sessionResultsLinkService }) {
  const i18n = getI18nFromRequest(request);

  const sessionId = request.params.sessionId;
  const sessionResultsLink = dependencies.sessionResultsLinkService.generateResultsLink({ sessionId, i18n });

  return h.response({ sessionResultsLink });
}

async function downloadSelectedSessionsResults(request, h, dependencies = { createZipStream: createZipStream }) {
  const i18n = getI18nFromRequest(request);
  const { sessionIds } = request.query;

  if (!(await featureToggles.get('readNewCertificationResults'))) {
    const publishedSessionIds = await usecases.filterPublishedSessionIds({ sessionIds });

    const argArray = publishedSessionIds.map((sessionId) => {
      return {
        sessionId,
        i18n,
      };
    });

    const zipStream = dependencies.createZipStream({
      callbackFnc: usecases.getSessionCertificationResultsCsv,
      callbackArgs: argArray,
    });

    return h
      .response(zipStream)
      .header('Content-Type', 'application/zip')
      .header('Content-Disposition', `attachment; filename=pix-sessions-results-${Date.now()}.zip`);
  }

  const zipStream = dependencies.createZipStream({
    callbackFnc: async (sessionId) => {
      const { certificationResults, sessionInfo } = await usecases.getSessionResults({ sessionId });
      return {
        filename: serializeFilename(sessionInfo, i18n),
        content: serialize(certificationResults, i18n),
      };
    },
    callbackArgs: sessionIds,
    allowedErrs: [NotFoundError],
  });

  return h
    .response(zipStream)
    .header('Content-Type', 'application/zip')
    .header('Content-Disposition', `attachment; filename=pix-sessions-results-${Date.now()}.zip`);
}

// Temporary: tied to readNewCertificationResults feature toggle, only V3 sessions for now
async function shouldReadNewCertificationResults(sessionId) {
  const readNewCertificationResults = await featureToggles.get('readNewCertificationResults');
  if (!readNewCertificationResults) {
    return false;
  }
  const session = await sessionForResultsSharingRepository.get(sessionId);
  return AlgorithmEngineVersion.isV3(session?.version);
}

export const certificationResultsController = {
  downloadSelectedSessionsResults,
  getCleaCertifiedCandidateDataCsv,
  getSessionResultsByRecipientEmail,
  postSessionResultsToDownload,
  getCertifiedProfile,
  generateSessionResultsDownloadLink,
};
