import { expect } from 'chai';
import sinon from 'sinon';

import {
  SessionAlreadyFinalizedError,
  SessionWithoutStartedCertificationError,
} from '../../../../src/certification/session-management/domain/errors.js';
import { InvalidCertificationReportForFinalization } from '../../../../src/certification/shared/domain/errors.js';
import * as EvaluationDomainErrors from '../../../../src/evaluation/domain/errors.js';
import { AnswerEvaluationError, CompetenceResetError } from '../../../../src/evaluation/domain/errors.js';
import {
  MissingOrInvalidCredentialsError,
  UserShouldChangePasswordError,
} from '../../../../src/identity-access-management/domain/errors.js';
import { SiecleXmlImportError } from '../../../../src/prescription/learner-management/domain/errors.js';
import * as DomainErrors from '../../../../src/shared/domain/errors.js';
import { HttpTestServer } from '../../../tooling/server/http-test-server.js';

describe('Integration | API | Controller Error', function () {
  let server, routeHandler;

  const routeUrl = '/test_route';
  const request = { method: 'GET', url: routeUrl };

  function responseDetail(response) {
    const payload = JSON.parse(response.payload);
    return payload.errors[0].detail;
  }

  function responseCode(response) {
    const payload = JSON.parse(response.payload);
    return payload.errors[0].code;
  }

  function responseTitle(response) {
    const payload = JSON.parse(response.payload);
    return payload.errors[0].title;
  }

  before(async function () {
    routeHandler = sinon.stub();
    const moduleUnderTest = {
      name: 'test-route',
      register: async function (server) {
        server.route([
          {
            method: 'GET',
            path: routeUrl,
            handler: routeHandler,
            config: {
              auth: false,
            },
          },
        ]);
      },
    };
    server = new HttpTestServer({ mustThrowOn5XXError: false });
    await server.register(moduleUnderTest);
  });

  context('412 Precondition Failed', function () {
    const PRECONDITION_FAILED = 412;

    it('responds Precondition Failed when a SiecleXmlImportError error occurs', async function () {
      routeHandler.throws(new SiecleXmlImportError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a AlreadyExistingEntityError occurs', async function () {
      routeHandler.throws(new DomainErrors.AlreadyExistingEntityError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
      expect(responseDetail(response)).to.equal('L\u2019entité existe déjà.');
    });

    it('responds Precondition Failed when a CompetenceResetError error occurs', async function () {
      routeHandler.throws(new CompetenceResetError(2));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
      expect(responseDetail(response)).to.equal('Il reste 2 jours avant de pouvoir réinitiliser la compétence.');
    });

    it('responds Precondition Failed when a ImproveCompetenceEvaluationTooSoonError error occurs', async function () {
      routeHandler.throws(new EvaluationDomainErrors.ImproveCompetenceEvaluationTooSoonError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
      expect(responseDetail(response)).to.equal("Le délai avant de retenter cette compétence n'est pas écoulé.");
      expect(responseTitle(response)).to.equal('Precondition Failed');
      expect(responseCode(response)).to.equal('IMPROVE_COMPETENCE_EVALUATION_TOO_SOON');
    });

    it('responds Precondition Failed when a AlreadyExistingMembershipError error occurs', async function () {
      routeHandler.throws(new DomainErrors.AlreadyExistingMembershipError('Le membership existe déjà.'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
      expect(responseDetail(response)).to.equal('Le membership existe déjà.');
    });

    it('responds Precondition Failed when a AlreadyExistingInvitationError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.AlreadyExistingInvitationError("L'invitation de l'organisation existe déjà."),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
      expect(responseDetail(response)).to.equal("L'invitation de l'organisation existe déjà.");
    });

    it('responds Precondition Failed when a AlreadySharedCampaignParticipationError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.AlreadySharedCampaignParticipationError('Ces résultats de campagne ont déjà été partagés.'),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
      expect(responseDetail(response)).to.equal('Ces résultats de campagne ont déjà été partagés.');
    });

    it('responds Precondition Failed when a AlreadyExistingCampaignParticipationError error occurs', async function () {
      routeHandler.throws(new DomainErrors.AlreadyExistingCampaignParticipationError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a CsvImportError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CsvImportError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a TargetProfileInvalidError error occurs', async function () {
      routeHandler.throws(new DomainErrors.TargetProfileInvalidError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a NoStagesForCampaign error occurs', async function () {
      routeHandler.throws(new DomainErrors.NoStagesForCampaign());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a NoCampaignParticipationForUserAndCampaign error occurs', async function () {
      routeHandler.throws(new DomainErrors.NoCampaignParticipationForUserAndCampaign());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a OrganizationLearnerDisabledError occurs', async function () {
      routeHandler.throws(new DomainErrors.OrganizationLearnerDisabledError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a NoOrganizationToAttach occurs', async function () {
      routeHandler.throws(new DomainErrors.NoOrganizationToAttach());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a OrganizationLearnerCannotBeDissociated occurs', async function () {
      routeHandler.throws(new DomainErrors.OrganizationLearnerCannotBeDissociatedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });

    it('responds Precondition Failed when a CampaignParticipationDeletedError occurs', async function () {
      routeHandler.throws(new DomainErrors.CampaignParticipationDeletedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(PRECONDITION_FAILED);
    });
  });

  context('409 Conflict', function () {
    const CONFLICT_ERROR = 409;

    it('responds Conflict when a SessionAlreadyFinalizedError error occurs', async function () {
      routeHandler.throws(new SessionAlreadyFinalizedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseCode(response)).to.equal('SESSION_ALREADY_FINALIZED');
    });

    it('responds Conflict when a CertificationCandidateByPersonalInfoTooManyMatchesError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CertificationCandidateByPersonalInfoTooManyMatchesError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseDetail(response)).to.equal(
        "Plus d'un candidat de certification correspondent aux informations d'identité fournies.",
      );
    });

    it('responds Conflict when a UserAlreadyAnonymizedError error occurs', async function () {
      routeHandler.throws(new DomainErrors.UserAlreadyAnonymizedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseDetail(response)).to.equal('User account already anonymized');
      expect(responseCode(response)).to.equal('USER_ALREADY_ANONYMIZED');
    });

    it('responds Conflict when a ChallengeAlreadyAnsweredError error occurs', async function () {
      routeHandler.throws(new DomainErrors.ChallengeAlreadyAnsweredError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseDetail(response)).to.equal('This challenge has already been answered.');
    });

    it('responds Conflict when a AssessmentNotCompletedError error occurs', async function () {
      routeHandler.throws(new DomainErrors.AssessmentNotCompletedError("Cette évaluation n'est pas terminée."));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseDetail(response)).to.equal("Cette évaluation n'est pas terminée.");
    });

    it('responds Conflict when a OrganizationLearnerAlreadyLinkedToUserError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.OrganizationLearnerAlreadyLinkedToUserError(
          "L'élève est déjà rattaché à un compte utilisateur.",
        ),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseDetail(response)).to.equal("L'élève est déjà rattaché à un compte utilisateur.");
    });

    it('responds Conflict when a AccountRecoveryUserAlreadyConfirmEmail error occurs', async function () {
      routeHandler.throws(new DomainErrors.AccountRecoveryUserAlreadyConfirmEmail());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseDetail(response)).to.equal('This user has already a confirmed email.');
    });

    it('responds Conflict when a ChallengeNotAskedError error occurs', async function () {
      routeHandler.throws(new DomainErrors.ChallengeNotAskedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(CONFLICT_ERROR);
      expect(responseDetail(response)).to.equal('This challenge has not been asked to the user.');
    });
  });

  context('400 Bad Request', function () {
    const BAD_REQUEST_ERROR = 400;

    it('responds Bad Request when a SessionWithoutStartedCertificationError error occurs', async function () {
      routeHandler.throws(new SessionWithoutStartedCertificationError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal(
        "This session hasn't started, you can't finalise it. However, you can delete it.",
      );
      expect(responseCode(response)).to.equal('SESSION_WITHOUT_STARTED_CERTIFICATION');
    });

    it('responds Bad Request when a InvalidSessionResultTokenError error occurs', async function () {
      routeHandler.throws(new DomainErrors.InvalidSessionResultTokenError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal(
        'The token used to retrieve the results of the certification session is invalid.',
      );
      expect(responseCode(response)).to.equal('INVALID_SESSION_RESULT_TOKEN');
    });

    it('responds Bad Request when a CertificationCandidatePersonalInfoFieldMissingError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CertificationCandidatePersonalInfoFieldMissingError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal("Un ou plusieurs champs d'informations d'identité sont manquants.");
    });

    it('responds Bad Request when a CertificationCandidatePersonalInfoWrongFormat error occurs', async function () {
      routeHandler.throws(new DomainErrors.CertificationCandidatePersonalInfoWrongFormat());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal(
        "Un ou plusieurs champs d'informations d'identité sont au mauvais format.",
      );
    });

    it('responds Bad Request when a CertificationCenterMembershipCreationError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CertificationCenterMembershipCreationError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal('Erreur lors de la création du membership de centre de certification.');
    });

    it('responds Bad Request when a InvalidCertificationReportForFinalization error occurs', async function () {
      routeHandler.throws(
        new InvalidCertificationReportForFinalization('Echec lors de la validation du certification course'),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal('Echec lors de la validation du certification course');
    });

    it('responds Bad Request when a MembershipCreationError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.MembershipCreationError('Erreur lors de la création du membership à une organisation.'),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal('Erreur lors de la création du membership à une organisation.');
    });

    it('responds Bad Request when a MembershipUpdateError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.MembershipUpdateError('Erreur lors de la mise à jour du membership à une organisation.'),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal('Erreur lors de la mise à jour du membership à une organisation.');
    });

    it('responds Bad Request when a OrganizationLearnersCouldNotBeSavedError error occurs', async function () {
      routeHandler.throws(new DomainErrors.OrganizationLearnersCouldNotBeSavedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal('An error occurred during process');
    });

    it('responds Bad Request when a WrongDateFormatError error occurs', async function () {
      routeHandler.throws(new DomainErrors.WrongDateFormatError('Format de date invalide.'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal('Format de date invalide.');
    });

    it('responds Bad Request when a UserOrgaSettingsCreationError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.UserOrgaSettingsCreationError(
          'Erreur lors de la création des paramètres utilisateur relatifs à Pix Orga.',
        ),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal(
        'Erreur lors de la création des paramètres utilisateur relatifs à Pix Orga.',
      );
    });

    it('responds Bad Request when a AssessmentEndedError error occurs', async function () {
      routeHandler.throws(new DomainErrors.AssessmentEndedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseDetail(response)).to.equal('Evaluation terminée.');
    });

    it('responds Bad Request when a SendingEmailToInvalidDomainError error occurs', async function () {
      routeHandler.throws(new DomainErrors.SendingEmailToInvalidDomainError('invalid@baddomain.xyz'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseCode(response)).to.equal('SENDING_EMAIL_TO_INVALID_DOMAIN');
    });

    it('responds Bad Request when a SendingEmailToInvalidEmailAddressError error occurs', async function () {
      routeHandler.throws(new DomainErrors.SendingEmailToInvalidEmailAddressError('notanemail', 'invalid format'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(BAD_REQUEST_ERROR);
      expect(responseCode(response)).to.equal('SENDING_EMAIL_TO_INVALID_EMAIL_ADDRESS');
    });
  });

  context('403 Forbidden', function () {
    const FORBIDDEN_ERROR = 403;

    it('responds Forbidden when a UserNotAuthorizedToAccessEntityError error occurs', async function () {
      routeHandler.throws(new DomainErrors.UserNotAuthorizedToAccessEntityError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal('User is not authorized to access ressource');
    });

    it('responds Forbidden when a UserNotAuthorizedToUpdatePasswordError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.UserNotAuthorizedToUpdatePasswordError(
          "Cet utilisateur n'est pas autorisé à récupérer les résultats de la campagne.",
        ),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal(
        "Cet utilisateur n'est pas autorisé à récupérer les résultats de la campagne.",
      );
    });

    it('responds Forbidden when a UserNotAuthorizedToUpdateResourceError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.UserNotAuthorizedToUpdateResourceError(
          'Utilisateur non autorisé à mettre à jour à la ressource',
        ),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal('Utilisateur non autorisé à mettre à jour à la ressource');
    });

    it('responds Forbidden when a CandidateAlreadyLinkedToUserError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CandidateAlreadyLinkedToUserError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseCode(response)).to.equal('SESSION_STARTED_CANDIDATE_ALREADY_LINKED_TO_USER');
    });

    it('responds Forbidden when a ForbiddenAccess error occurs', async function () {
      routeHandler.throws(new DomainErrors.ForbiddenAccess('Accès non autorisé.', 'FORBIDDEN_ACCESS'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal('Accès non autorisé.');
      expect(responseCode(response)).to.equal('FORBIDDEN_ACCESS');
    });

    it('responds Forbidden when a UserAlreadyLinkedToCandidateInSessionError error occurs', async function () {
      routeHandler.throws(new DomainErrors.UserAlreadyLinkedToCandidateInSessionError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal(
        'Cet utilisateur est déjà lié à un candidat de certification au sein de cette session.',
      );
    });

    it('responds Forbidden when a UserNotAuthorizedToCertifyError error occurs', async function () {
      routeHandler.throws(new DomainErrors.UserNotAuthorizedToCertifyError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal('User is not certifiable');
    });

    it('responds Forbidden when a UserNotAuthorizedToGetCampaignResultsError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.UserNotAuthorizedToGetCampaignResultsError(
          "Cet utilisateur n'est pas autorisé à récupérer les résultats de la campagne.",
        ),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal(
        "Cet utilisateur n'est pas autorisé à récupérer les résultats de la campagne.",
      );
    });

    it('responds Forbidden when a UserNotAuthorizedToCreateResourceError error occurs', async function () {
      routeHandler.throws(
        new DomainErrors.UserNotAuthorizedToCreateResourceError(
          "Cet utilisateur n'est pas autorisé à créer la ressource.",
        ),
      );
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal("Cet utilisateur n'est pas autorisé à créer la ressource.");
    });

    it('responds Forbidden when a ImproveCompetenceEvaluationForbiddenError error occurs', async function () {
      routeHandler.throws(new EvaluationDomainErrors.ImproveCompetenceEvaluationForbiddenError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal('Le niveau maximum est déjà atteint pour cette compétence.');
      expect(responseTitle(response)).to.equal('Forbidden');
      expect(responseCode(response)).to.equal('IMPROVE_COMPETENCE_EVALUATION_FORBIDDEN');
    });

    it('responds Forbidden when a ApplicationScopeNotAllowedError error occurs', async function () {
      routeHandler.throws(new DomainErrors.ApplicationScopeNotAllowedError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal('The scope is not allowed.');
      expect(responseTitle(response)).to.equal('Forbidden');
    });

    it('responds Forbidden when a CancelledInvitationError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CancelledInvitationError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(FORBIDDEN_ERROR);
      expect(responseDetail(response)).to.equal("L'invitation à cette organisation a été annulée.");
      expect(responseTitle(response)).to.equal('Forbidden');
    });
  });

  context('404 Not found', function () {
    const NOT_FOUND_ERROR = 404;

    it('responds Not Found when a DomainError.NotFoundError error occurs', async function () {
      routeHandler.throws(new DomainErrors.NotFoundError('Entity Not Found'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(NOT_FOUND_ERROR);
      expect(responseDetail(response)).to.equal('Entity Not Found');
    });

    it('responds Not Found when a CampaignCodeError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CampaignCodeError('Campaign Code Error'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(NOT_FOUND_ERROR);
      expect(responseDetail(response)).to.equal('Campaign Code Error');
    });

    it('responds Not Found when a CertificationCandidateByPersonalInfoNotFoundError error occurs', async function () {
      routeHandler.throws(new DomainErrors.CertificationCandidateByPersonalInfoNotFoundError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(NOT_FOUND_ERROR);
      expect(responseDetail(response)).to.equal(
        "Aucun candidat de certification ne correspond aux informations d'identité fournies.",
      );
    });

    it('responds Not Found when a UserNotFoundError error occurs', async function () {
      routeHandler.throws(new DomainErrors.UserNotFoundError('Ce compte est introuvable.'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(NOT_FOUND_ERROR);
      expect(responseDetail(response)).to.equal('Ce compte est introuvable.');
    });
  });

  context('422 Unprocessable Entity', function () {
    const UNPROCESSABLE_ENTITY_ERROR = 422;

    it('responds Unprocessable Entity when a ObjectValidationError error occurs', async function () {
      routeHandler.throws(new DomainErrors.ObjectValidationError('Erreur, objet non valide.'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);
      expect(responseDetail(response)).to.equal('Erreur, objet non valide.');
    });

    it('responds Unprocessable Entity when a FileValidationError error occurs', async function () {
      routeHandler.throws(new DomainErrors.FileValidationError('Erreur, fichier non valide.'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);
      expect(responseDetail(response)).to.equal('An error occurred, file is invalid');
    });

    it('responds Unprocessable Entity with invalid data attribute', async function () {
      // given
      const invalidAttributes = [
        {
          attribute: 'firstname',
          message: "Le prénom n'est pas renseigné.",
        },
      ];
      routeHandler.throws(new DomainErrors.EntityValidationError({ invalidAttributes }));

      // when
      const response = await server.requestObject(request);

      // then
      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);

      const payload = JSON.parse(response.payload);
      expect(payload.errors).to.have.lengthOf(1);

      const unprocessableErrorOnFirstname = payload.errors[0];
      expect(unprocessableErrorOnFirstname.status).to.equal('422');
      expect(unprocessableErrorOnFirstname.source.pointer).to.equal('/data/attributes/firstname');
      expect(unprocessableErrorOnFirstname.title).to.equal('Invalid data attribute "firstname"');
      expect(unprocessableErrorOnFirstname.detail).to.equal("Le prénom n'est pas renseigné.");
    });

    it('responds Unprocessable Entity with invalid relationships if name ends with Id', async function () {
      // given
      const invalidAttributes = [
        {
          attribute: 'targetProfileId',
          message: "Le profile cible n'est pas renseigné.",
        },
      ];
      routeHandler.throws(new DomainErrors.EntityValidationError({ invalidAttributes }));

      // when
      const response = await server.requestObject(request);

      // then
      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);

      const payload = JSON.parse(response.payload);
      expect(payload.errors).to.have.lengthOf(1);

      const unprocessableErrorOnFirstname = payload.errors[0];
      expect(unprocessableErrorOnFirstname.status).to.equal('422');
      expect(unprocessableErrorOnFirstname.source.pointer).to.equal('/data/relationships/target-profile');
      expect(unprocessableErrorOnFirstname.title).to.equal('Invalid relationship "targetProfile"');
      expect(unprocessableErrorOnFirstname.detail).to.equal("Le profile cible n'est pas renseigné.");
    });

    it('responds Unprocessable Entity with invalid data attribute with name ends with Id', async function () {
      // given
      const invalidAttributes = [
        {
          attribute: 'participantExternalId',
          message: 'Un identifiant externe est requis pour accèder à la campagne.',
        },
      ];
      routeHandler.throws(new DomainErrors.EntityValidationError({ invalidAttributes }));

      // when
      const response = await server.requestObject(request);

      // then
      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);

      const payload = JSON.parse(response.payload);
      expect(payload.errors).to.have.lengthOf(1);

      const unprocessableErrorOnFirstname = payload.errors[0];
      expect(unprocessableErrorOnFirstname.status).to.equal('422');
      expect(unprocessableErrorOnFirstname.source.pointer).to.equal('/data/attributes/participant-external-id');
      expect(unprocessableErrorOnFirstname.title).to.equal('Invalid data attribute "participantExternalId"');
      expect(unprocessableErrorOnFirstname.detail).to.equal(
        'Un identifiant externe est requis pour accèder à la campagne.',
      );
    });

    it('responds Unprocessable Entity with invalid data attribute, if attribute is undefined', async function () {
      // given
      const invalidAttributes = [
        {
          attribute: undefined,
          message: 'Vous devez renseigner une adresse e-mail et/ou un identifiant.',
        },
      ];
      routeHandler.throws(new DomainErrors.EntityValidationError({ invalidAttributes }));

      // when
      const response = await server.requestObject(request);

      // then
      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);

      const payload = JSON.parse(response.payload);
      expect(payload.errors).to.have.lengthOf(1);

      const unprocessableErrorOnFirstname = payload.errors[0];
      expect(unprocessableErrorOnFirstname.status).to.equal('422');
      expect(unprocessableErrorOnFirstname.source).to.be.undefined;
      expect(unprocessableErrorOnFirstname.title).to.equal('Invalid data attributes');
      expect(unprocessableErrorOnFirstname.detail).to.equal(
        'Vous devez renseigner une adresse e-mail et/ou un identifiant.',
      );
    });

    it('should create a new JSONAPI unprocessable with multiple invalid attributes', async function () {
      // given
      const invalidAttributes = [
        {
          attribute: 'firstname',
          message: "Le prénom n'est pas renseigné.",
        },
        {
          attribute: 'lastname',
          message: "Le nom n'est pas renseigné.",
        },
        {
          attribute: 'targetProfileId',
          message: "Le profile cible n'est pas renseigné.",
        },
      ];
      routeHandler.throws(new DomainErrors.EntityValidationError({ invalidAttributes }));

      // when
      const response = await server.requestObject(request);

      // then
      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);

      const payload = JSON.parse(response.payload);
      expect(payload.errors).to.have.lengthOf(3);
    });

    it('responds UnprocessableEntity when a CertificationCandidatesError occurs', async function () {
      routeHandler.throws(new DomainErrors.CertificationCandidatesError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);
    });

    it('responds UnprocessableEntity when a AuthenticationMethodAlreadyExistsError occurs', async function () {
      routeHandler.throws(new DomainErrors.AuthenticationMethodAlreadyExistsError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);
      expect(responseDetail(response)).to.equal('Authentication method already exists.');
    });

    it('responds UnprocessableEntityError when an MissingAttributes error occurs', async function () {
      routeHandler.throws(new DomainErrors.MissingAttributesError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);
      expect(responseDetail(response)).to.equal('Attributs manquants.');
    });

    it('responds Unprocessable Entity when a DomainErrors.FeatureDisabledError error occurs', async function () {
      routeHandler.throws(new DomainErrors.FeatureDisabledError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNPROCESSABLE_ENTITY_ERROR);
      expect(responseDetail(response)).to.equal('Feature is disabled.');
    });
  });

  context('401 Unauthorized', function () {
    const UNAUTHORIZED_ERROR = 401;

    it('responds Unauthorized when a MissingOrInvalidCredentialsError error occurs', async function () {
      routeHandler.throws(new MissingOrInvalidCredentialsError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNAUTHORIZED_ERROR);
      expect(responseDetail(response)).to.equal('Missing or invalid credentials');
    });

    it('responds Unauthorized when a InvalidTemporaryKeyError error occurs', async function () {
      routeHandler.throws(new DomainErrors.InvalidTemporaryKeyError('Demande de réinitialisation invalide.'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNAUTHORIZED_ERROR);
      expect(responseDetail(response)).to.equal('Demande de réinitialisation invalide.');
    });

    it('responds Unauthorized when a InvalidResultRecipientTokenError error occurs', async function () {
      routeHandler.throws(new DomainErrors.InvalidResultRecipientTokenError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNAUTHORIZED_ERROR);
      expect(responseDetail(response)).to.equal(
        'Le token de récupération des résultats de la session de certification est invalide.',
      );
    });

    it('responds Unauthorized when a UserShouldChangePasswordError error occurs', async function () {
      routeHandler.throws(new UserShouldChangePasswordError('Erreur, vous devez changer votre mot de passe.'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNAUTHORIZED_ERROR);
      expect(responseDetail(response)).to.equal('Erreur, vous devez changer votre mot de passe.');
    });

    it('responds Unauthorized when a ApplicationWithInvalidCredentialsError error occurs', async function () {
      routeHandler.throws(new DomainErrors.ApplicationWithInvalidCredentialsError());
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(UNAUTHORIZED_ERROR);
      expect(responseDetail(response)).to.equal('The client ID or secret are invalid.');
    });
  });

  context('500 Internal Server Error', function () {
    const INTERNAL_SERVER_ERROR = 500;

    it('responds Internal Server Error error when another error occurs', async function () {
      // given
      routeHandler.throws(new Error('Unexpected Error'));

      // when
      const response = await server.requestObject(request);

      // then
      const payload = JSON.parse(response.payload);
      expect(response.statusCode).to.equal(INTERNAL_SERVER_ERROR);
      expect(payload.message).to.equal('An internal server error occurred');
    });

    it('responds InternalServerError when a AnswerEvaluationError error occurs', async function () {
      const challenge = {
        id: 123456,
      };
      routeHandler.throws(new AnswerEvaluationError(challenge));

      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(INTERNAL_SERVER_ERROR);
      expect(responseDetail(response)).to.equal('Problème lors de l\'évaluation de la réponse du challenge: "123456"');
    });
  });

  context('503 Service Unavailable', function () {
    const SERVICE_UNAVAILABLE_ERROR = 503;

    it('responds ServiceUnavailable when a SendingEmailError error occurs', async function () {
      routeHandler.throws(new DomainErrors.SendingEmailError('toto@pix.fr'));
      const response = await server.requestObject(request);

      expect(response.statusCode).to.equal(SERVICE_UNAVAILABLE_ERROR);
      expect(responseDetail(response)).to.equal('Failed to send email to "toto@pix.fr" for some unknown reason.');
    });
  });
});
