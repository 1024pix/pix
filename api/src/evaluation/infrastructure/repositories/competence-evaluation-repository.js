import _ from 'lodash';

import { DomainTransaction } from '../../../shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../shared/domain/errors.js';
import { Assessment } from '../../../shared/domain/models/Assessment.js';
import { CompetenceEvaluation } from '../../domain/models/CompetenceEvaluation.js';

const save = async function ({ competenceEvaluation }) {
  const knexConn = DomainTransaction.getConnection();
  const foundCompetenceEvaluation = await _getByCompetenceIdAndUserId({
    competenceId: competenceEvaluation.competenceId,
    userId: competenceEvaluation.userId,
    knexConn,
  });

  if (foundCompetenceEvaluation) {
    return foundCompetenceEvaluation;
  }

  const competenceEvaluationToSave = _.omit(competenceEvaluation, ['assessment', 'scorecard']);
  const [competenceEvaluationCreated] = await knexConn('competence-evaluations')
    .insert(competenceEvaluationToSave)
    .returning('*');

  return _toDomain({ competenceEvaluation: competenceEvaluationCreated, assessment: null });
};

const updateStatusByUserIdAndCompetenceId = async function ({ userId, competenceId, status }) {
  const knexConn = DomainTransaction.getConnection();
  const [competenceEvaluation] = await knexConn('competence-evaluations')
    .where({ userId, competenceId })
    .update({ status, updatedAt: knexConn.fn.now() })
    .returning('*');

  return _toDomain({ competenceEvaluation, assessment: null });
};

const updateAssessmentId = async function ({ currentAssessmentId, newAssessmentId }) {
  const knexConn = DomainTransaction.getConnection();
  const [competenceEvaluation] = await knexConn('competence-evaluations')
    .where({ assessmentId: currentAssessmentId })
    .update({ assessmentId: newAssessmentId, updatedAt: knexConn.fn.now() })
    .returning('*');

  return _toDomain({ competenceEvaluation, assessment: null });
};

const getByAssessmentId = async function (assessmentId) {
  const knexConn = DomainTransaction.getConnection();
  const competenceEvaluation = await knexConn('competence-evaluations').where({ assessmentId }).first();
  if (!competenceEvaluation) {
    throw new NotFoundError();
  }

  const assessment = await knexConn('assessments').where({ id: competenceEvaluation.assessmentId }).first();

  return _toDomain({ competenceEvaluation, assessment });
};

const getByCompetenceIdAndUserId = async function ({
  competenceId,
  userId,

  forUpdate = false,
}) {
  const knexConn = DomainTransaction.getConnection();
  const competenceEvaluation = await _getByCompetenceIdAndUserId({
    competenceId,
    userId,
    knexConn,
    forUpdate,
  });
  if (competenceEvaluation === null) {
    throw new NotFoundError();
  }
  return competenceEvaluation;
};

const findByUserId = async function (userId) {
  const knexConn = DomainTransaction.getConnection();
  const competenceEvaluations = await knexConn('competence-evaluations').where({ userId }).orderBy('createdAt', 'asc');
  const assessments = await knexConn('assessments').whereIn(
    'id',
    competenceEvaluations.map((competenceEvaluation) => competenceEvaluation.assessmentId),
  );

  const assessmentsById = new Map(assessments.map((assessment) => [assessment.id, assessment]));

  const domainCompetenceEvaluations = competenceEvaluations.map((competenceEvaluation) =>
    _toDomain({
      competenceEvaluation,
      assessment: assessmentsById.get(competenceEvaluation.assessmentId),
    }),
  );

  return _selectOnlyOneCompetenceEvaluationByCompetence(domainCompetenceEvaluations);
};

const findByAssessmentId = async function (assessmentId) {
  const knexConn = DomainTransaction.getConnection();
  const competenceEvaluations = await knexConn('competence-evaluations')
    .where({ assessmentId })
    .orderBy('createdAt', 'asc');

  return competenceEvaluations.map((competenceEvaluation) => _toDomain({ competenceEvaluation, assessment: null }));
};

const existsByCompetenceIdAndUserId = async function ({ competenceId, userId }) {
  const knexConn = DomainTransaction.getConnection();
  const competenceEvaluation = await _getByCompetenceIdAndUserId({ competenceId, userId, knexConn });
  return competenceEvaluation ? true : false;
};

export {
  existsByCompetenceIdAndUserId,
  findByAssessmentId,
  findByUserId,
  getByAssessmentId,
  getByCompetenceIdAndUserId,
  save,
  updateAssessmentId,
  updateStatusByUserIdAndCompetenceId,
};

async function _getByCompetenceIdAndUserId({ competenceId, userId, forUpdate = false, knexConn }) {
  const query = knexConn('competence-evaluations').where({ competenceId, userId }).orderBy('createdAt', 'asc').first();
  if (forUpdate) {
    query.forUpdate();
  }

  const competenceEvaluation = await query;

  if (!competenceEvaluation) {
    return null;
  }

  const assessment = await knexConn('assessments').where({ id: competenceEvaluation.assessmentId }).first();

  return _toDomain({ competenceEvaluation, assessment });
}

function _selectOnlyOneCompetenceEvaluationByCompetence(competenceEvaluations) {
  const assessmentsGroupedByCompetence = Object.groupBy(
    competenceEvaluations,
    (competenceEvaluation) => competenceEvaluation.competenceId,
  );
  return Object.values(assessmentsGroupedByCompetence).map(_.head);
}

function _toDomain({ competenceEvaluation, assessment }) {
  return new CompetenceEvaluation({
    ...competenceEvaluation,
    assessment: assessment != null ? new Assessment(assessment) : undefined,
  });
}
