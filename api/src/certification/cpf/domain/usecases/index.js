import { config } from '../../../../../config/config.js';
import { tracing } from '../../../../shared/infrastructure/open-telemetry/helpers.js';
import { injectDependencies } from '../../../../shared/infrastructure/utils/dependency-injection.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import * as cpfSendingRepository from '../../infrastructure/repositories/cpf-sending-repository.ts';
import * as resultRepository from '../../infrastructure/repositories/result-repository.ts';
import { recordCpfSendings } from './record-cpf-sendings.ts';
import { sendSessionCertificatesToCpf } from './send-session-certificates-to-cpf.ts';

const dependencies = {
  cpfConfiguration: tracing.prevent({ ...config.cpf }),
  cpfSendingRepository,
  resultRepository,
};

const usecasesWithoutInjectedDependencies = {
  recordCpfSendings,
  sendSessionCertificatesToCpf,
};

export const usecases = injectDependencies(usecasesWithoutInjectedDependencies, dependencies, boundedContext);
