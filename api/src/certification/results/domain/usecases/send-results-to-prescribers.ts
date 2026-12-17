import { NotFoundError } from '../../../../shared/domain/errors.js';
import { type EmailingAttempt } from '../../../../shared/mail/domain/models/EmailingAttempt.js';
import { SendingEmailToResultRecipientError } from '../errors.js';
import { type ResultRecipient } from '../read-models/ResultRecipient.ts';
import { type SessionForResultsSharing } from '../read-models/SessionForResultsSharing.ts';

type SessionForResultsSharingRepository = {
  get: (sessionId: number) => Promise<SessionForResultsSharing | null>;
  flagResultsAsSentToPrescriber: (params: { sessionId: number; resultsSentToPrescriberAt: Date }) => Promise<void>;
};

type ResultRecipientRepository = {
  findBySession: (params: { sessionId: number }) => Promise<ResultRecipient[]>;
};

type MailService = {
  sendResultsLinkToRecipient: (params: {
    email: string;
    sessionId: number;
    sessionDate: string;
    certificationCenterName: string;
  }) => Promise<EmailingAttempt>;
};

export async function sendResultsToPrescribers({
  sessionId,
  publishedAt,
  sessionForResultsSharingRepository,
  resultRecipientRepository,
  mailService,
}: {
  sessionId: number;
  publishedAt: Date;
  sessionForResultsSharingRepository: SessionForResultsSharingRepository;
  resultRecipientRepository: ResultRecipientRepository;
  mailService: MailService;
}): Promise<void> {
  const session = await sessionForResultsSharingRepository.get(sessionId);
  if (!session) {
    throw new NotFoundError(`Session ${sessionId} not found`);
  }

  const resultRecipients = await resultRecipientRepository.findBySession({ sessionId });

  const emailingAttempts: EmailingAttempt[] = [];
  for (const { email } of resultRecipients) {
    const emailingAttempt = await mailService.sendResultsLinkToRecipient({
      email,
      sessionId,
      sessionDate: session.date,
      certificationCenterName: session.certificationCenter,
    });
    emailingAttempts.push(emailingAttempt);
  }

  const failedEmailingAttempts = emailingAttempts.filter((emailingAttempt) => emailingAttempt.hasFailed());
  if (failedEmailingAttempts.length > 0) {
    throw new SendingEmailToResultRecipientError(failedEmailingAttempts);
  }

  if (emailingAttempts.length > 0) {
    await sessionForResultsSharingRepository.flagResultsAsSentToPrescriber({
      sessionId,
      resultsSentToPrescriberAt: publishedAt,
    });
  }
}
