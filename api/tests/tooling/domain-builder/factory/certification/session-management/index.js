import { buildAllowedCertificationCenterAccess } from './build-allowed-certification-center-access.js';
import { candidateAuthorizationInfoBuilder } from './build-candidate-authorization-info.js';
import { buildCandidateIdentity } from './build-candidate-identity.ts';
import { buildCertificationCandidate } from './build-certification-candidate.js';
import { buildCertificationCourse } from './build-certification-course.ts';
import { buildCertificationDetails } from './build-certification-details.js';
import { buildCertificationSessionComplementaryCertification } from './build-certification-session-complementary-certification.js';
import { buildJuryCertification } from './build-jury-certification.js';
import { buildJuryCertificationSummary } from './build-jury-certification-summary.js';
import { buildJurySessionCounters } from './build-jury-session-counters.js';
import { buildSession } from './build-session.js';
import { sessionAuthorizationInfoBuilder } from './build-session-authorization-info.js';
import { buildSessionForCertificationCenter } from './build-session-for-certification-center.ts';
import { sessionForSupervisingBuilder } from './build-session-for-supervising.js';
import { buildSessionManagement } from './build-session-management.js';
import { supervisedCandidateBuilder } from './build-supervised-candidate.js';
import { supervisedSessionBuilder } from './build-supervised-session.js';

export const builders = {
  buildAllowedCertificationCenterAccess,
  buildCandidateIdentity,
  buildCertificationCandidate,
  buildCertificationCourse,
  buildCertificationDetails,
  sessionAuthorizationInfoBuilder,
  buildCertificationSessionComplementaryCertification,
  buildJuryCertification,
  buildJuryCertificationSummary,
  buildJurySessionCounters,
  buildSessionManagement,
  buildSession,
  buildSessionForCertificationCenter,
  sessionForSupervisingBuilder,
  candidateAuthorizationInfoBuilder,
  supervisedSessionBuilder,
  supervisedCandidateBuilder,
};
