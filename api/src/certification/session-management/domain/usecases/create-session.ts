import { Session } from '../models/Session.ts';

type CreateSessionCommand = {
  userId: number;
  certificationCenterId: number;
  address: string;
  room: string;
  date: string;
  time: string;
  examiner: string;
  description?: string | null;
};

type SessionRepository = {
  create: (params: { session: Session }) => Promise<number>;
};

type SessionCodeService = {
  generateSessionCode: () => string;
  generateInvigilatorPassword: () => string;
};

export async function createSession({
  command: { userId, ...sessionInformation },
  sessionRepository,
  sessionCodeService,
}: {
  command: CreateSessionCommand;
  sessionRepository: SessionRepository;
  sessionCodeService: SessionCodeService;
}): Promise<number> {
  const session = Session.create({
    ...sessionInformation,
    createdBy: userId,
    accessCode: sessionCodeService.generateSessionCode(),
    invigilatorPassword: sessionCodeService.generateInvigilatorPassword(),
  });

  return sessionRepository.create({ session });
}
