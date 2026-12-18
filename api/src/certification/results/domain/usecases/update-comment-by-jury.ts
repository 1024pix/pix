type CertificationResultRepository = {
  updateCommentByJuryByCertificationCourseId: (params: {
    certificationCourseId: number;
    commentByJury: string | null;
  }) => Promise<void>;
};

export async function updateCommentByJury({
  certificationCourseId,
  commentByJury,
  certificationResultRepository,
}: {
  certificationCourseId: number;
  commentByJury: string | null;
  certificationResultRepository: CertificationResultRepository;
}): Promise<void> {
  await certificationResultRepository.updateCommentByJuryByCertificationCourseId({
    certificationCourseId,
    commentByJury,
  });
}
