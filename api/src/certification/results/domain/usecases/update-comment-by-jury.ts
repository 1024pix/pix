type NewCertificationResultRepository = {
  updateCommentByJuryByCertificationCourseId: (params: {
    certificationCourseId: number;
    commentByJury: string | null;
  }) => Promise<void>;
};

export async function updateCommentByJury({
  certificationCourseId,
  commentByJury,
  newCertificationResultRepository,
}: {
  certificationCourseId: number;
  commentByJury: string | null;
  newCertificationResultRepository: NewCertificationResultRepository;
}): Promise<void> {
  await newCertificationResultRepository.updateCommentByJuryByCertificationCourseId({
    certificationCourseId,
    commentByJury,
  });
}
