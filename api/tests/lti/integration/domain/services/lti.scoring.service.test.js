import { expect } from 'chai';
import nock from 'nock';

import { LtiLineItemsInitializationError, LtiScoreSendingError } from '../../../../../src/lti/domain/errors.js';
import { ltiScoringService } from '../../../../../src/lti/domain/services/lti.scoring.service.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Integration | LTI | Domain | Services | LTI Scoring', function () {
  describe('initializeLineItems', function () {
    const platformOrigin = 'https://moodle.example.net';
    const lineItemsUrl = `${platformOrigin}/mod/lti/services.php/2/lineitems?type_id=3`;
    const accessToken = { token_type: 'Bearer', access_token: 'platform-access-token' };
    const resourceLinkId = '123456';
    const tag = 'pix-campaign-123';

    const competence1LineItem = {
      label: 'ABCD12345 : 1.1 Mener une recherche',
      resourceId: 'pix:campaign:123:competence:recCompetence1',
      scoreMaximum: 3,
      tag,
      resourceLinkId,
    };
    const competence2LineItem = {
      label: 'ABCD12345 : 1.2 Gérer des données',
      resourceId: 'pix:campaign:123:competence:recCompetence2',
      scoreMaximum: 5,
      tag,
      resourceLinkId,
    };
    const masteryRateLineItem = {
      label: 'ABCD12345 : Taux de réussite',
      resourceId: 'pix:campaign:123:mastery-rate',
      scoreMaximum: 100,
      tag,
      resourceLinkId,
    };
    const lineItems = [competence1LineItem, competence2LineItem, masteryRateLineItem];

    // Mocks the platform's line items listing: the platform already holds `existingLineItems`.
    function mockLineItemsListing({ existingLineItems = [] } = {}) {
      return nock(platformOrigin, {
        reqheaders: {
          authorization: 'Bearer platform-access-token',
          accept: 'application/vnd.ims.lis.v2.lineitemcontainer+json',
        },
      })
        .get('/mod/lti/services.php/2/lineitems')
        .query({ type_id: '3', resource_link_id: resourceLinkId, tag, limit: '1000' })
        .reply(200, existingLineItems);
    }

    // Mocks the creation of exactly `lineItem` on the platform: a POST with any other body gets no match and fails.
    // Use `scope.isDone()` to check whether this creation was requested.
    function mockLineItemCreation(lineItem, { status = 201 } = {}) {
      return nock(platformOrigin, {
        reqheaders: {
          authorization: 'Bearer platform-access-token',
          'content-type': 'application/vnd.ims.lis.v2.lineitem+json',
        },
      })
        .post('/mod/lti/services.php/2/lineitems', lineItem)
        .query({ type_id: '3' })
        .reply(status, {});
    }

    function initializeLineItems(args = {}) {
      return ltiScoringService.initializeLineItems({
        lineItemsUrl,
        resourceLinkId,
        tag,
        lineItems,
        accessToken,
        ...args,
      });
    }

    it('creates the given line items on the platform', async function () {
      // given
      mockLineItemsListing();
      const competence1Creation = mockLineItemCreation(competence1LineItem);
      const competence2Creation = mockLineItemCreation(competence2LineItem);
      const masteryRateCreation = mockLineItemCreation(masteryRateLineItem);

      // when
      await initializeLineItems();

      // then
      expect(competence1Creation.isDone()).to.be.true;
      expect(competence2Creation.isDone()).to.be.true;
      expect(masteryRateCreation.isDone()).to.be.true;
    });

    it('does not create line items that already exist on the platform', async function () {
      // given
      mockLineItemsListing({
        existingLineItems: [
          { id: `${platformOrigin}/1`, resourceId: competence1LineItem.resourceId },
          { id: `${platformOrigin}/3`, resourceId: masteryRateLineItem.resourceId },
        ],
      });
      // only the missing line item is mocked: creating any other one would get no match and make the call fail
      const competence2Creation = mockLineItemCreation(competence2LineItem);

      // when
      await initializeLineItems();

      // then
      expect(competence2Creation.isDone()).to.be.true;
    });

    it('creates nothing when every line item already exists', async function () {
      // given
      const listing = mockLineItemsListing({ existingLineItems: lineItems });
      const competence1Creation = mockLineItemCreation(competence1LineItem);

      // when
      await initializeLineItems();

      // then
      expect(listing.isDone()).to.be.true;
      expect(competence1Creation.isDone()).to.be.false;
    });

    describe('when the line items URL is missing', function () {
      it('throws a LtiLineItemsInitializationError', async function () {
        // when
        const error = await catchErr(initializeLineItems)({ lineItemsUrl: undefined });

        // then
        expect(error).to.be.instanceOf(LtiLineItemsInitializationError);
      });
    });

    describe('when existing line items cannot be listed', function () {
      it('throws a LtiLineItemsInitializationError without creating anything', async function () {
        // given
        nock(platformOrigin).get('/mod/lti/services.php/2/lineitems').query(true).reply(500);
        const competence1Creation = mockLineItemCreation(competence1LineItem);

        // when
        const error = await catchErr(initializeLineItems)();

        // then
        expect(error).to.be.instanceOf(LtiLineItemsInitializationError);
        expect(competence1Creation.isDone()).to.be.false;
      });
    });

    describe('when a line item cannot be created', function () {
      it('throws a LtiLineItemsInitializationError and stops creating line items', async function () {
        // given
        mockLineItemsListing();
        const failingCompetence1Creation = mockLineItemCreation(competence1LineItem, { status: 500 });
        const competence2Creation = mockLineItemCreation(competence2LineItem);

        // when
        const error = await catchErr(initializeLineItems)();

        // then
        expect(error).to.be.instanceOf(LtiLineItemsInitializationError);
        expect(failingCompetence1Creation.isDone()).to.be.true;
        expect(competence2Creation.isDone()).to.be.false;
      });
    });
  });

  describe('sendScores', function () {
    const platformOrigin = 'https://moodle.example.net';
    const lineItemsUrl = `${platformOrigin}/mod/lti/services.php/2/lineitems?type_id=3`;
    const accessToken = { token_type: 'Bearer', access_token: 'platform-access-token' };
    const resourceLinkId = '123456';
    const tag = 'pix-campaign-123';
    const timestamp = new Date('2026-01-01T10:00:00Z');

    const competenceScore = {
      resourceId: 'pix:campaign:123:competence:recCompetence1',
      scoreGiven: 2,
      scoreMaximum: 3,
    };
    const masteryRateScore = { resourceId: 'pix:campaign:123:mastery-rate', scoreGiven: 75, scoreMaximum: 100 };

    function mockLineItemsListing({ existingLineItems }) {
      return nock(platformOrigin, {
        reqheaders: {
          authorization: 'Bearer platform-access-token',
          accept: 'application/vnd.ims.lis.v2.lineitemcontainer+json',
        },
      })
        .get('/mod/lti/services.php/2/lineitems')
        .query({ type_id: '3', resource_link_id: resourceLinkId, tag, limit: '1000' })
        .reply(200, existingLineItems);
    }

    // Mocks the publication of exactly `score` on the line item `lineItemId`: any other body gets no match and fails.
    function mockScoreSending(lineItemId, { scoreGiven, scoreMaximum }, { status = 200 } = {}) {
      return nock(platformOrigin, {
        reqheaders: {
          authorization: 'Bearer platform-access-token',
          'content-type': 'application/vnd.ims.lis.v1.score+json',
        },
      })
        .post(`/mod/lti/services.php/2/lineitems/${lineItemId}/lineitem/scores`, {
          userId: 'lti-user-id',
          scoreGiven,
          scoreMaximum,
          activityProgress: 'Completed',
          gradingProgress: 'FullyGraded',
          timestamp: '2026-01-01T10:00:00.000Z',
        })
        .query({ type_id: '3' })
        .reply(status, {});
    }

    function lineItem(lineItemId, resourceId) {
      return { id: `${platformOrigin}/mod/lti/services.php/2/lineitems/${lineItemId}/lineitem?type_id=3`, resourceId };
    }

    function sendScores(args = {}) {
      return ltiScoringService.sendScores({
        lineItemsUrl,
        resourceLinkId,
        tag,
        ltiUserId: 'lti-user-id',
        scores: [competenceScore, masteryRateScore],
        timestamp,
        accessToken,
        ...args,
      });
    }

    it('sends each score on its line item', async function () {
      // given
      mockLineItemsListing({
        existingLineItems: [lineItem(1, competenceScore.resourceId), lineItem(3, masteryRateScore.resourceId)],
      });
      const competenceScoreSending = mockScoreSending(1, competenceScore);
      const masteryRateScoreSending = mockScoreSending(3, masteryRateScore);

      // when
      await sendScores();

      // then
      expect(competenceScoreSending.isDone()).to.be.true;
      expect(masteryRateScoreSending.isDone()).to.be.true;
    });

    it('skips the scores whose line item does not exist on the platform', async function () {
      // given
      mockLineItemsListing({ existingLineItems: [lineItem(3, masteryRateScore.resourceId)] });
      // only the existing line item is mocked: sending any other score would get no match and make the call fail
      const masteryRateScoreSending = mockScoreSending(3, masteryRateScore);

      // when
      await sendScores();

      // then
      expect(masteryRateScoreSending.isDone()).to.be.true;
    });

    describe('when the line items URL is missing', function () {
      it('throws a LtiScoreSendingError', async function () {
        // when
        const error = await catchErr(sendScores)({ lineItemsUrl: undefined });

        // then
        expect(error).to.be.instanceOf(LtiScoreSendingError);
      });
    });

    describe('when the line items cannot be listed', function () {
      it('throws a LtiScoreSendingError', async function () {
        // given
        nock(platformOrigin).get('/mod/lti/services.php/2/lineitems').query(true).reply(500);

        // when
        const error = await catchErr(sendScores)();

        // then
        expect(error).to.be.instanceOf(LtiScoreSendingError);
      });
    });

    describe('when the platform rejects a score', function () {
      it('throws a LtiScoreSendingError and stops sending scores', async function () {
        // given
        mockLineItemsListing({
          existingLineItems: [lineItem(1, competenceScore.resourceId), lineItem(3, masteryRateScore.resourceId)],
        });
        const failingCompetenceScoreSending = mockScoreSending(1, competenceScore, { status: 403 });
        const masteryRateScoreSending = mockScoreSending(3, masteryRateScore);

        // when
        const error = await catchErr(sendScores)();

        // then
        expect(error).to.be.instanceOf(LtiScoreSendingError);
        expect(failingCompetenceScoreSending.isDone()).to.be.true;
        expect(masteryRateScoreSending.isDone()).to.be.false;
      });
    });
  });
});
