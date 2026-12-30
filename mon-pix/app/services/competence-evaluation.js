import Service, { service } from '@ember/service';

export default class CompetenceEvaluationService extends Service {
  @service store;
  @service router;

  async improve({ userId, competenceId, scorecardId }) {
    try {
      await this.store.queryRecord('competence-evaluation', { improve: true, userId, competenceId });
      this.router.transitionTo('authenticated.competences.resume', competenceId);
    } catch (error) {
      const isForbidden = error.errors?.some(({ code }) => code === 'IMPROVE_COMPETENCE_EVALUATION_FORBIDDEN');
      if (!isForbidden) throw error;

      await this._reloadScorecard(scorecardId);
    }
  }

  async _reloadScorecard(scorecardId) {
    return this.store.findRecord('scorecard', scorecardId, { include: 'competence-evaluation', reload: true });
  }
}
