import { expect } from 'chai';

import { UsernameGeneratorService } from '../../../../../src/identity-access-management/domain/services/username-assigner-service.ts';

describe('Unit | Identity Access Management | Domain | Models | username-assigner-service', function () {
  describe('UsernameGeneratorService.buildUsername', function () {
    it('generates username', function () {
      const username = UsernameGeneratorService.buildUsername({
        firstName: 'prenom',
        lastName: 'nom',
        birthdate: '1980-06-01',
      });

      expect(username).to.equal('prenom.nom0106');
    });

    it('normalizes username', function () {
      const username = UsernameGeneratorService.buildUsername({
        firstName: ' pRén  om$!',
        lastName: 'no\u0300m',
        birthdate: '1980-06-01',
      });

      expect(username).to.equal('prenom.nom0106');
    });

    it('generates username with generated last part', function () {
      const username = UsernameGeneratorService.buildUsername(
        {
          firstName: 'prenom',
          lastName: 'nom',
          birthdate: '1980-06-01',
        },
        () => 'toto',
      );

      expect(username).to.equal('prenom.nomtoto');
    });
  });
});
