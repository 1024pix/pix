export async function getCleaCertifiedCandidateBySession({
  sessionId,
  cleaCertifiedCandidateRepository,
  sessionEnrolmentRepository,
}) {
  const cleaCertifiedCandidateData = await cleaCertifiedCandidateRepository.findBySessionId({ sessionId });
  const session = await sessionEnrolmentRepository.get({ id: sessionId });

  return { session, cleaCertifiedCandidateData };
}
