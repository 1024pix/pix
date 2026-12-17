import { NotFoundError } from '../../../../shared/domain/errors.js';
import { type EmailingAttempt } from '../../../../shared/mail/domain/models/EmailingAttempt.js';
import { SendingEmailToRefererError } from '../errors.js';
import { type ResultRecipient } from '../read-models/ResultRecipient.ts';
import { type SessionForResultsSharing } from '../read-models/SessionForResultsSharing.ts';

type NewCertificationResultRepository = {
  hasSomeCleaAcquiredBySessionId: (sessionId: number) => Promise<boolean>;
};

type ResultRecipientRepository = {
  findCleaReferersBySession: (params: { sessionId: number }) => Promise<ResultRecipient[]>;
};

type SessionForResultsSharingRepository = {
  get: (sessionId: number) => Promise<SessionForResultsSharing | null>;
};

type MailService = {
  sendCleaResultsToReferer: (params: {
    email: string;
    sessionId: number;
    sessionDate: string;
  }) => Promise<EmailingAttempt>;
};

type Logger = {
  error: (message: string) => void;
};

export async function sendCleaResultsToReferers({
  sessionId,
  newCertificationResultRepository,
  resultRecipientRepository,
  sessionForResultsSharingRepository,
  mailService,
  logger,
}: {
  sessionId: number;
  newCertificationResultRepository: NewCertificationResultRepository;
  resultRecipientRepository: ResultRecipientRepository;
  sessionForResultsSharingRepository: SessionForResultsSharingRepository;
  mailService: MailService;
  logger: Logger;
}): Promise<void> {
  const hasSomeCleaAcquired = await newCertificationResultRepository.hasSomeCleaAcquiredBySessionId(sessionId);
  if (!hasSomeCleaAcquired) {
    return;
  }

  const referers = await resultRecipientRepository.findCleaReferersBySession({ sessionId });
  if (referers.length === 0) {
    logger.error('Session with acquired CléA certifications but no referer in its certification center: no email sent');
    return;
  }

  const session = await sessionForResultsSharingRepository.get(sessionId);
  if (!session) {
    throw new NotFoundError(`Session ${sessionId} not found`);
  }

  const emailingAttempts: EmailingAttempt[] = [];
  for (const { email } of referers) {
    const emailingAttempt = await mailService.sendCleaResultsToReferer({
      email,
      sessionId,
      sessionDate: session.date,
    });
    emailingAttempts.push(emailingAttempt);
  }

  const failedEmailingAttempts = emailingAttempts.filter((emailingAttempt) => emailingAttempt.hasFailed());
  if (failedEmailingAttempts.length > 0) {
    throw new SendingEmailToRefererError(failedEmailingAttempts);
  }
}
