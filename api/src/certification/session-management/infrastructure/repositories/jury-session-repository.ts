import type { Knex } from 'knex';

import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { AssessmentResult } from '../../../../shared/domain/models/AssessmentResult.js';
import { fetchPage, foreignKeyConstraintViolated } from '../../../../shared/infrastructure/utils/knex-utils.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { SESSION_STATUSES, SessionStatus } from '../../../shared/domain/value-objects/SessionStatus.ts';
import { CertificationAssessment } from '../../domain/models/CertificationAssessment.js';
import { CertificationOfficer } from '../../domain/models/CertificationOfficer.ts';
import { JurySession, type JurySessionProps } from '../../domain/models/JurySession.ts';
import { JurySessionCounters } from '../../domain/read-models/JurySessionCounters.ts';

type JurySessionRow = Omit<
  JurySessionProps,
  | 'certificationCenterName'
  | 'certificationCenterType'
  | 'certificationCenterExternalId'
  | 'assignedCertificationOfficer'
  | 'juryCommentAuthor'
  | 'counters'
  | 'sessionStatus'
> & {
  certificationCenter: string;
  type: string | null;
  externalId: string | null;
  assignedCertificationOfficerId: number | null;
  firstName: string | null;
  lastName: string | null;
  juryCommentAuthorId: number | null;
  juryCommentAuthorFirstName: string | null;
  juryCommentAuthorLastName: string | null;
  firstCertificationStartedAt: Date | null;
};

type JurySessionFilters = {
  ids?: number[];
  certificationCenterName?: string | null;
  status?: SessionStatus['status'] | null;
  certificationCenterExternalId?: string | null;
  certificationCenterType?: string | null;
  version?: number;
  startDate?: Date | string;
  endDate?: Date | string;
};

type Page = { number: number; size: number };

type Pagination = { page: number; pageSize: number; rowCount: number; pageCount: number };

const COLUMNS = Object.freeze([
  'sessions.*',
  'certification-centers.type',
  'certification-centers.externalId',
  'users.firstName',
  'users.lastName',
]);
const ALIASED_COLUMNS = Object.freeze({
  juryCommentAuthorFirstName: 'jury-comment-authors.firstName',
  juryCommentAuthorLastName: 'jury-comment-authors.lastName',
});
const VALIDATED_CERTIFICATION_RESULT_STATUS = 'validated';

export async function get({ id }: { id: number }): Promise<JurySession> {
  const knexConn = DomainTransaction.getConnection();
  const validatedCertificationResult = knexConn('certification_results')
    .select(knexConn.raw('1'))
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.sessionId', knexConn.ref('sessions.id'))
    .where('certification_results.status', VALIDATED_CERTIFICATION_RESULT_STATUS);
  const jurySessionDTO = await knexConn
    .select(COLUMNS)
    .select(ALIASED_COLUMNS)
    .select({
      firstCertificationStartedAt: knexConn('certification-courses')
        .select('createdAt')
        .where('certification-courses.sessionId', knexConn.ref('sessions.id'))
        .orderBy('createdAt', 'asc')
        .first(),
      hasValidatedCertification: knexConn.raw('EXISTS ?', [validatedCertificationResult]),
    })
    .from('sessions')
    .leftJoin('certification-centers', 'certification-centers.id', 'sessions.certificationCenterId')
    .leftJoin('users', 'users.id', 'sessions.assignedCertificationOfficerId')
    .leftJoin({ 'jury-comment-authors': 'users' }, 'jury-comment-authors.id', 'sessions.juryCommentAuthorId')
    .where('sessions.id', '=', id)
    .first<JurySessionRow | undefined>();
  if (!jurySessionDTO) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  const sessionCounters = await getCounters({ sessionId: id });

  return toDomain(jurySessionDTO, sessionCounters);
}

export async function findPaginatedFiltered({
  filters,
  page,
}: {
  filters: JurySessionFilters;
  page: Page;
}): Promise<{ jurySessions: JurySession[]; pagination: Pagination }> {
  const knexConn = DomainTransaction.getConnection();
  const query = knexConn
    .with('sessions_data', (qb) => {
      qb.select(COLUMNS)
        .select(ALIASED_COLUMNS)
        .select({
          firstCertificationStartedAt: knexConn('certification-courses')
            .select('createdAt')
            .whereRaw('?? = ??', ['certification-courses.sessionId', 'sessions.id'])
            .orderBy('createdAt', 'asc')
            .first(),
        })
        .from('sessions')
        .leftJoin('certification-centers', 'certification-centers.id', 'sessions.certificationCenterId')
        .leftJoin('users', 'users.id', 'sessions.assignedCertificationOfficerId')
        .leftJoin({ 'jury-comment-authors': 'users' }, 'jury-comment-authors.id', 'sessions.juryCommentAuthorId');
    })
    .select('*')
    .from('sessions_data')
    .modify(setupFilters, filters)
    .orderByRaw('?? DESC NULLS FIRST', 'publishedAt')
    .orderByRaw('?? DESC', 'finalizedAt')
    .orderBy('sessions_data.date', 'DESC')
    .orderBy('sessions_data.id', 'DESC');

  const paginatedRows = await fetchPage({ queryBuilder: query, paginationParams: page });

  return {
    jurySessions: (paginatedRows.results as JurySessionRow[]).map((row) => toDomain(row)),
    pagination: paginatedRows.pagination,
  };
}

export async function getCounters({ sessionId }: { sessionId: number }): Promise<JurySessionCounters> {
  const knexConn = DomainTransaction.getConnection();

  const { startedCertifications } = await knexConn
    .from('certification-courses')
    .innerJoin('assessments', 'certification-courses.id', 'assessments.certificationCourseId')
    .where('assessments.state', '=', CertificationAssessment.states.STARTED)
    .andWhere('certification-courses.sessionId', '=', sessionId)
    .count('assessments.state as startedCertifications')
    .first<{ startedCertifications: number }>();

  const { certificationsWithScoringError } = await knexConn
    .from('certification-courses')
    .innerJoin(
      'certification-courses-last-assessment-results',
      'certification-courses.id',
      'certification-courses-last-assessment-results.certificationCourseId',
    )
    .innerJoin(
      'assessment-results',
      'assessment-results.id',
      'certification-courses-last-assessment-results.lastAssessmentResultId',
    )
    .where('certification-courses.sessionId', '=', sessionId)
    .andWhere('assessment-results.status', '=', AssessmentResult.status.ERROR)
    .count('assessment-results.id as certificationsWithScoringError')
    .first<{ certificationsWithScoringError: number }>();

  const issueReports = await knexConn
    .from('certification-courses')
    .innerJoin(
      'certification-issue-reports',
      'certification-courses.id',
      'certification-issue-reports.certificationCourseId',
    )
    .where('certification-courses.sessionId', '=', sessionId)
    .select(
      'certification-issue-reports.category',
      'certification-issue-reports.subcategory',
      'certification-issue-reports.resolvedAt',
    );

  return new JurySessionCounters({ startedCertifications, certificationsWithScoringError, issueReports });
}

export async function assignCertificationOfficer({
  id,
  assignedCertificationOfficerId,
}: {
  id: number;
  assignedCertificationOfficerId: number;
}): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  try {
    const updatedLines = await knexConn('sessions').where({ id }).update({ assignedCertificationOfficerId });
    if (updatedLines === 0) {
      throw new NotFoundError(`La session d'id ${id} n'existe pas.`);
    }
  } catch (error) {
    if (foreignKeyConstraintViolated(error)) {
      throw new NotFoundError(`L'utilisateur d'id ${assignedCertificationOfficerId} n'existe pas`);
    }
    if (error instanceof NotFoundError) {
      throw error;
    }
    logger.error(error);
  }
}

function toDomain(jurySessionFromDB: JurySessionRow, counters?: JurySessionCounters): JurySession {
  let assignedCertificationOfficer = null;
  if (jurySessionFromDB.assignedCertificationOfficerId) {
    assignedCertificationOfficer = new CertificationOfficer({
      id: jurySessionFromDB.assignedCertificationOfficerId,
      firstName: jurySessionFromDB.firstName,
      lastName: jurySessionFromDB.lastName,
    });
  }

  let juryCommentAuthor = null;
  if (jurySessionFromDB.juryCommentAuthorId) {
    juryCommentAuthor = new CertificationOfficer({
      id: jurySessionFromDB.juryCommentAuthorId,
      firstName: jurySessionFromDB.juryCommentAuthorFirstName,
      lastName: jurySessionFromDB.juryCommentAuthorLastName,
    });
  }

  return new JurySession({
    ...jurySessionFromDB,
    certificationCenterName: jurySessionFromDB.certificationCenter,
    certificationCenterType: jurySessionFromDB.type,
    certificationCenterExternalId: jurySessionFromDB.externalId,
    assignedCertificationOfficer,
    juryCommentAuthor,
    sessionStatus: SessionStatus.build(jurySessionFromDB),
    counters,
  });
}

function setupFilters(query: Knex.QueryBuilder, filters: JurySessionFilters) {
  const {
    ids,
    certificationCenterName,
    status,
    certificationCenterExternalId,
    certificationCenterType,
    version,
    startDate,
    endDate,
  } = filters;

  if (ids) {
    query.whereIn('sessions_data.id', ids);
  }

  if (certificationCenterName) {
    query.whereILike('sessions_data.certificationCenter', `%${certificationCenterName}%`);
  }

  if (certificationCenterType) {
    query.where('sessions_data.type', certificationCenterType);
  }

  if (certificationCenterExternalId) {
    query.whereRaw('LOWER(??) LIKE ?', [
      'sessions_data.externalId',
      '%' + certificationCenterExternalId.toLowerCase() + '%',
    ]);
  }

  if (version) {
    query.where('sessions_data.version', version);
  }

  if (status === SESSION_STATUSES.CREATED) {
    query.whereNull('finalizedAt');
    query.whereNull('publishedAt');
    query.whereNull('firstCertificationStartedAt');
  }

  if (status === SESSION_STATUSES.STARTED) {
    query.whereNull('finalizedAt');
    query.whereNull('publishedAt');
    query.whereNotNull('firstCertificationStartedAt');
    query.whereRaw(`LOCALTIMESTAMP < "firstCertificationStartedAt" + INTERVAL '1 day'`);
  }

  if (status === SESSION_STATUSES.TO_FINALIZE) {
    query.whereNull('finalizedAt');
    query.whereNull('publishedAt');
    query.whereNotNull('firstCertificationStartedAt');
    query.whereRaw(`LOCALTIMESTAMP >= "firstCertificationStartedAt" + INTERVAL '1 day'`);
  }
  if (status === SESSION_STATUSES.FINALIZED) {
    query.whereNotNull('finalizedAt');
    query.whereNull('publishedAt');
  }

  if (status === SESSION_STATUSES.IN_PROCESS) {
    query.whereNotNull('finalizedAt');
    query.whereNotNull('assignedCertificationOfficerId');
    query.whereNull('publishedAt');
  }

  if (status === SESSION_STATUSES.PROCESSED) {
    query.whereNotNull('publishedAt');
  }

  if (startDate) {
    query.where('sessions_data.date', '>=', startDate);
  }

  if (endDate) {
    query.where('sessions_data.date', '<=', endDate);
  }
}
