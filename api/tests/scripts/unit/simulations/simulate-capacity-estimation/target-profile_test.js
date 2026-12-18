import { expect } from 'chai';

import {
  assertTargetProfilesInBank,
  describeTargetProfileSummary,
  findTargetProfileSkillIds,
  summarizeTargetProfile,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/target-profile.js';

function buildChallenge({ id, skillId, competenceId, difficulty }) {
  return { id, difficulty, skill: { id: skillId, competenceId } };
}

const CHALLENGES = [
  buildChallenge({ id: 'challenge1', skillId: 'skill1', competenceId: 'competence1', difficulty: -1.5 }),
  buildChallenge({ id: 'challenge2', skillId: 'skill1', competenceId: 'competence1', difficulty: 0.2 }),
  buildChallenge({ id: 'challenge3', skillId: 'skill2', competenceId: 'competence2', difficulty: 2.4 }),
  buildChallenge({ id: 'challenge4', skillId: 'skill9', competenceId: 'competence3', difficulty: 0 }),
];

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | target-profile', function () {
  describe('#findTargetProfileSkillIds', function () {
    const TARGET_PROFILES = [
      { id: 'profil-1', skillIds: ['skill1', 'skill2'] },
      { id: 'profil-2', skillIds: ['skill3'] },
    ];

    it('gives the skills of the cell target profile', function () {
      const skillIds = findTargetProfileSkillIds({
        targetProfiles: TARGET_PROFILES,
        cell: { capacity: 0, targetProfileId: 'profil-2' },
      });

      expect(skillIds).to.deep.equal(['skill3']);
    });

    it('gives null for a cell without target profile (family 1)', function () {
      expect(findTargetProfileSkillIds({ cell: { capacity: 0 } })).to.be.null;
    });

    it('refuses an unknown target profile', function () {
      expect(() =>
        findTargetProfileSkillIds({
          targetProfiles: TARGET_PROFILES,
          cell: { capacity: 0, targetProfileId: 'profil-9' },
        }),
      ).to.throw(/Unknown target profile: profil-9/);
    });
  });

  describe('#summarizeTargetProfile', function () {
    it('counts the profile skills with at least one calibrated challenge', function () {
      const targetProfileSummary = summarizeTargetProfile({
        targetProfile: { id: 'profil-1', skillIds: ['skill1', 'skill2', 'skill404'] },
        challenges: CHALLENGES,
      });

      expect(targetProfileSummary).to.deep.equal({
        targetProfileId: 'profil-1',
        numberOfSkills: 3,
        numberOfSkillsInBank: 2,
      });
    });
  });

  describe('#assertTargetProfilesInBank', function () {
    it('accepts profiles with at least one skill in the bank', function () {
      expect(() =>
        assertTargetProfilesInBank([{ targetProfileId: 'profil-1', numberOfSkillsInBank: 1 }]),
      ).not.to.throw();
    });

    it('names every profile without any calibrated challenge', function () {
      expect(() =>
        assertTargetProfilesInBank([
          { targetProfileId: 'profil-1', numberOfSkillsInBank: 0 },
          { targetProfileId: 'profil-2', numberOfSkillsInBank: 4 },
          { targetProfileId: 'profil-3', numberOfSkillsInBank: 0 },
        ]),
      ).to.throw('Target profiles without any calibrated challenge: profil-1, profil-3');
    });
  });

  describe('#describeTargetProfileSummary', function () {
    it('gives one log line', function () {
      const targetProfileSummary = summarizeTargetProfile({
        targetProfile: { id: 'profil-1', skillIds: ['skill1', 'skill2', 'skill404'] },
        challenges: CHALLENGES,
      });

      expect(describeTargetProfileSummary(targetProfileSummary)).to.equal(
        'Profil profil-1 : 2/3 acquis avec des questions calibrées',
      );
    });
  });
});
