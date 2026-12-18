type CertificationResultRepository = {
  detachUser: (userId: number) => Promise<void>;
};

export async function detachUserFromCertificationResults({
  userId,
  certificationResultRepository,
}: {
  userId: number;
  certificationResultRepository: CertificationResultRepository;
}): Promise<void> {
  await certificationResultRepository.detachUser(userId);
}
