import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';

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
  create: (
    params: CreateSessionCommand & { accessCode: string; invigilatorPassword: string; version: number },
  ) => Promise<number>;
};

type SessionCodeService = {
  generateSessionCode: () => string;
  generateInvigilatorPassword: () => string;
};

export async function createSession({
  command,
  sessionRepository,
  sessionCodeService,
}: {
  command: CreateSessionCommand;
  sessionRepository: SessionRepository;
  sessionCodeService: SessionCodeService;
}): Promise<number> {
  return sessionRepository.create({
    ...command,
    accessCode: sessionCodeService.generateSessionCode(),
    invigilatorPassword: sessionCodeService.generateInvigilatorPassword(),
    version: AlgorithmEngineVersion.V3,
  });
}
