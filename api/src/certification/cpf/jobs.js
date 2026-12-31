import { DeleteCertificatesFromCpfEventHandler } from './application/jobs/delete-certificates-from-cpf.event-handler.ts';
import { SendSessionCertificatesToCpfEventHandler } from './application/jobs/send-session-certificates-to-cpf.event-handler.ts';

export const certificationCpfJobControllers = [
  DeleteCertificatesFromCpfEventHandler,
  SendSessionCertificatesToCpfEventHandler,
];
