import jsonapiSerializer from 'jsonapi-serializer';

import type { JurySession } from '../../domain/models/JurySession.ts';

const { Serializer } = jsonapiSerializer;

type Pagination = { page: number; pageSize: number; rowCount: number; pageCount: number };

type JsonApiDocument = { data: unknown; included?: unknown[]; meta?: Pagination };

export function serialize(jurySessions: JurySession | JurySession[], meta?: Pagination) {
  return new Serializer('sessions', {
    attributes: [
      'certificationCenterName',
      'certificationCenterType',
      'certificationCenterId',
      'certificationCenterExternalId',
      'address',
      'room',
      'examiner',
      'date',
      'time',
      'accessCode',
      'status',
      'description',
      'examinerGlobalComment',
      'createdAt',
      'finalizedAt',
      'resultsSentToPrescriberAt',
      'publishedAt',
      'juryComment',
      'juryCommentAuthorId',
      'juryCommentedAt',
      'hasJoiningIssue',
      'hasIncident',
      'version',
      'numberOfStartedCertifications',
      'numberOfScoringErrors',
      'totalNumberOfIssueReports',
      'numberOfImpactfullIssueReports',
      'canDownloadPdfCertificates',
      // included
      'assignedCertificationOfficer',
      'juryCommentAuthor',
      // links
      'juryCertificationSummaries',
    ],
    juryCertificationSummaries: {
      ref: 'id',
      ignoreRelationshipData: true,
      nullIfMissing: true,
      relationshipLinks: {
        related(record: unknown, current: unknown, parent: JurySession) {
          return `/api/admin/sessions/${parent.id}/jury-certification-summaries`;
        },
      },
    },
    assignedCertificationOfficer: {
      ref: 'id',
      included: true,
      attributes: ['firstName', 'lastName'],
    },
    juryCommentAuthor: {
      ref: 'id',
      included: true,
      attributes: ['firstName', 'lastName'],
    },
    typeForAttribute: function (attribute) {
      if (attribute === 'assignedCertificationOfficer') {
        return 'user';
      }
      if (attribute === 'juryCommentAuthor') {
        return 'user';
      }
      return attribute;
    },
    meta,
  }).serialize(jurySessions) as JsonApiDocument;
}

export function serializeForPaginatedList({
  jurySessions,
  pagination,
}: {
  jurySessions: JurySession[];
  pagination: Pagination;
}) {
  return serialize(jurySessions, pagination);
}
