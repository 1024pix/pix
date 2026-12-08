import { NotFoundError } from '../../../../shared/domain/errors.js';
import { type Session } from '../models/Session.ts';

type UpdateSessionCommand = {
  sessionId: number;
  address: string;
  room: string;
  date: string;
  time: string;
  examiner: string;
  description?: string | null;
};

type SessionRepository = {
  get: (params: { id: number }) => Promise<Session | null>;
  save: (params: { session: Session }) => Promise<void>;
};

export async function updateSession({
  command: { sessionId, ...sessionInformation },
  sessionRepository,
}: {
  command: UpdateSessionCommand;
  sessionRepository: SessionRepository;
}): Promise<void> {
  const session = await sessionRepository.get({ id: sessionId });
  if (!session) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  session.update(sessionInformation);

  await sessionRepository.save({ session });
}
