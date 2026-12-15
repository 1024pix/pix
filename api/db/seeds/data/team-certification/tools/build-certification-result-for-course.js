import { ACCESS_MODALITIES } from '../../../../../src/certification/results/domain/constants.ts';

export default function buildCertificationResultForCourse({
  databaseBuilder,
  certificationCourse,
  certificationCenter,
  accessModality = ACCESS_MODALITIES.CANDIDAT_LIBRE,
  ...certificationResult
}) {
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    algorithmEngineVersion: certificationCourse.version,
    firstName: certificationCourse.firstName,
    middleName: null,
    thirdName: null,
    lastName: certificationCourse.lastName,
    externalId: certificationCourse.externalId,
    nationalStudentId: null,
    birthdate: certificationCourse.birthdate,
    birthplace: certificationCourse.birthplace,
    birthPostalCode: certificationCourse.birthPostalCode,
    birthINSEECode: certificationCourse.birthINSEECode,
    birthCountry: certificationCourse.birthCountry,
    sex: certificationCourse.sex,
    verificationCode: certificationCourse.verificationCode,
    certificationCenter,
    startedAt: certificationCourse.createdAt,
    framework: certificationCourse.framework,
    accessModality,
    ...certificationResult,
  }).id;

  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId: certificationCourse.userId,
    sessionId: certificationCourse.sessionId,
    certificationCourseId: certificationCourse.id,
  });
}
