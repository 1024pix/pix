import { expect } from 'chai';

import { findTargetProfileSkillIds } from '../../../../../scripts/simulations/simulate-capacity-estimation/target-profile.js';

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
});
