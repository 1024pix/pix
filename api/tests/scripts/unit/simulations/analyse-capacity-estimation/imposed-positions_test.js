import { expect } from 'chai';

import {
  countProfileSkillsSeen,
  describeImposedPositions,
  findUnservedCause,
  toImposedPositionFeatures,
  UNSERVED_CAUSES,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/imposed-positions.js';

function buildEntry(skillId, competenceId) {
  return { skillId, competenceId };
}

// profile: skillA (competence1) and skillB (competence2); other skills outside the profile
const BANK_ENTRIES = [
  buildEntry('skillA', 'competence1'),
  buildEntry('skillB', 'competence2'),
  buildEntry('skillC', 'competence3'),
  buildEntry('skillX', 'competence1'),
  buildEntry('skillY', 'competence2'),
];
const PROFILE_SKILL_IDS = new Set(['skillA', 'skillB']);

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | imposed-positions', function () {
  describe('#findUnservedCause', function () {
    function findCause(previousAnswers) {
      return findUnservedCause({
        previousAnswers,
        profileSkillIds: PROFILE_SKILL_IDS,
        bankEntries: BANK_ENTRIES,
        competenceGap: 6,
      });
    }

    it('gives exhausted skills when every profile skill has been answered', function () {
      const cause = findCause([buildEntry('skillA', 'competence1'), buildEntry('skillB', 'competence2')]);

      expect(cause).to.equal(UNSERVED_CAUSES.EXHAUSTED_SKILLS);
    });

    it('gives the gap when profile skills remain only in competences of the last answers', function () {
      const cause = findCause([buildEntry('skillX', 'competence1'), buildEntry('skillY', 'competence2')]);

      expect(cause).to.equal(UNSERVED_CAUSES.GAP);
    });

    it('gives other when a profile skill remains outside the last competences', function () {
      const cause = findCause([buildEntry('skillX', 'competence1')]);

      expect(cause).to.equal(UNSERVED_CAUSES.OTHER);
    });

    it('looks only at the last answers of the gap', function () {
      const cause = findUnservedCause({
        previousAnswers: [buildEntry('skillX', 'competence1'), buildEntry('skillY', 'competence2')],
        profileSkillIds: PROFILE_SKILL_IDS,
        bankEntries: BANK_ENTRIES,
        competenceGap: 1,
      });

      expect(cause).to.equal(UNSERVED_CAUSES.OTHER);
    });
  });

  describe('#describeImposedPositions', function () {
    it('tells, for each imposed position reached, whether the profile served it and why not', function () {
      // at the 3rd position, skillB (competence2) remains, but competence2 is among the last answers
      const answers = [
        { skillId: 'skillA', competenceId: 'competence1', difficulty: 0.5 },
        { skillId: 'skillY', competenceId: 'competence2', difficulty: -1 },
        { skillId: 'skillC', competenceId: 'competence3', difficulty: 1 },
      ];

      const imposedPositions = describeImposedPositions({
        answers,
        positions: [1, 3, 9],
        profileSkillIds: PROFILE_SKILL_IDS,
        bankEntries: BANK_ENTRIES,
        competenceGap: 6,
      });

      expect(imposedPositions).to.deep.equal([
        { position: 1, served: true, cause: null, difficulty: 0.5 },
        { position: 3, served: false, cause: UNSERVED_CAUSES.GAP, difficulty: 1 },
      ]);
    });
  });

  describe('#countProfileSkillsSeen', function () {
    it('counts the distinct profile skills seen', function () {
      const answers = [{ skillId: 'skillA' }, { skillId: 'skillX' }, { skillId: 'skillA' }, { skillId: 'skillB' }];

      expect(countProfileSkillsSeen({ answers, profileSkillIds: PROFILE_SKILL_IDS })).to.equal(2);
    });
  });

  describe('#toImposedPositionFeatures', function () {
    it('gives the imposed positions and the profile skills seen of a recorded passation', function () {
      const passationRecord = {
        answers: [
          { skillId: 'skillX', competenceId: 'competence1', difficulty: 0 },
          { skillId: 'skillB', competenceId: 'competence2', difficulty: 1.5 },
        ],
      };

      const features = toImposedPositionFeatures(passationRecord, {
        positions: [2],
        profileSkillIds: PROFILE_SKILL_IDS,
        bankEntries: BANK_ENTRIES,
        competenceGap: 6,
      });

      expect(features).to.deep.equal({
        imposedPositions: [{ position: 2, served: true, cause: null, difficulty: 1.5 }],
        profileSkillsSeen: 1,
      });
    });
  });
});
