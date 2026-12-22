import { createAppLegalDocumentVersionInDB, knex } from '../db.ts';
import { CERTIFICATIONS_DATA } from '../db-data.ts';
import {
  buildCleaData,
  buildCoreVersion,
  buildCpfData,
  buildPixPlusDroitData,
  buildPixPlusEduData,
  buildPixPlusProSanteData,
} from './builders/index.ts';

export async function buildCertificationData() {
  // Use a PG mutex to solve the shard concurrency
  // This data should only be inserted once
  await knex.raw('SELECT pg_advisory_lock(12345)');
  const res = await knex('certification_versions').pluck('id');
  if (res.length > 0) {
    return;
  }
  await createAppLegalDocumentVersionInDB();
  await buildCpfData(knex);
  await buildCoreVersion(knex);
  await buildCleaData(knex);
  await buildPixPlusEduData(knex);
  await buildPixPlusDroitData(knex);
  await buildPixPlusProSanteData(knex);
}

export async function changeCandidateAnswers(certificationId: number, rightWrongAnswersPattern: boolean[]) {
  const answerIds = await knex
    .from('assessments')
    .join('answers', 'answers.assessmentId', 'assessments.id')
    .where('assessments.certificationCourseId', certificationId)
    .orderBy('answers.createdAt', 'ASC')
    .pluck('answers.id');

  for (const [i, answerId] of answerIds.entries()) {
    const nextResult = rightWrongAnswersPattern[i % rightWrongAnswersPattern.length] ? 'ok' : 'ko';
    await knex('answers').update('result', nextResult).where('answers.id', answerId);
  }
}

export async function expireCertification(certificationId: number) {
  const startDateTime = new Date();
  startDateTime.setHours(startDateTime.getHours() - 25);
  await knex('certification-courses').update({ createdAt: startDateTime }).where({ id: certificationId });
}

export async function waitForJobToBeCompleted({
  name,
  data,
  timeoutInMs = 10_000,
}: {
  name: string;
  data: Record<string, unknown>;
  timeoutInMs?: number;
}) {
  const start = Date.now();
  let lastState: string | undefined;

  while (Date.now() - start < timeoutInMs) {
    const job = await knex('pgboss.job')
      .where({ name })
      .whereRaw(`data @> ?::jsonb`, [JSON.stringify(data)])
      .orderBy('created_on', 'desc')
      .first();
    lastState = job?.state;

    if (lastState === 'completed') {
      return;
    }
    if (lastState === 'failed') {
      throw new Error(`Job ${name} ${JSON.stringify(data)} failed: ${JSON.stringify(job.output)}`);
    }

    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  throw new Error(
    `Job ${name} ${JSON.stringify(data)} did not complete within ${timeoutInMs} ms (last state: ${lastState ?? 'never created'})`,
  );
}

export async function getCleaTargetProfileId() {
  const [id] = await knex('badges').pluck('targetProfileId').where({ key: CERTIFICATIONS_DATA.CLEA });
  return id;
}

export async function getOrganizationIdForScoUser(pixCertifUserId: number) {
  const [id] = await knex('memberships').pluck('organizationId').where({ userId: pixCertifUserId });
  return id;
}
