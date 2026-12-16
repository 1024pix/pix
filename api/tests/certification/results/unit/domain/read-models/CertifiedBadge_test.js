import { expect } from 'chai';

import { CertifiedBadge } from '../../../../../../src/certification/results/domain/read-models/CertifiedBadge.js';

describe('Certification | Results | Unit | Domain | Read-models | CertifiedBadge', function () {
  describe('#fromV2EduVolets', function () {
    const voletPix = {
      acquired: true,
      level: 2,
      label: 'Pix+ Édu Avancé',
      imageUrl: 'https://images.pix.fr/edu-avance.svg',
      stickerUrl: 'https://images.pix.fr/edu-avance-sticker.pdf',
      certificateMessage: 'Message avancé',
      temporaryCertificateMessage: 'Message temporaire avancé',
    };
    const voletExterne = {
      acquired: true,
      level: 1,
      label: 'Pix+ Édu Initié',
      imageUrl: 'https://images.pix.fr/edu-initie.svg',
      stickerUrl: 'https://images.pix.fr/edu-initie-sticker.pdf',
      certificateMessage: 'Message initié',
      temporaryCertificateMessage: 'Message temporaire initié',
    };

    it('returns null when the Pix volet is not acquired', function () {
      // when
      const certifiedBadge = CertifiedBadge.fromV2EduVolets({
        voletPix: { ...voletPix, acquired: false },
        voletExterne: null,
      });

      // then
      expect(certifiedBadge).to.be.null;
    });

    it('returns the Pix volet as a temporary badge when there is no external volet yet', function () {
      // when
      const certifiedBadge = CertifiedBadge.fromV2EduVolets({ voletPix, voletExterne: null });

      // then
      expect(certifiedBadge).to.deep.equal(
        new CertifiedBadge({
          label: 'Pix+ Édu Avancé',
          imageUrl: 'https://images.pix.fr/edu-avance.svg',
          stickerUrl: 'https://images.pix.fr/edu-avance-sticker.pdf',
          isTemporaryBadge: true,
          message: 'Message temporaire avancé',
        }),
      );
    });

    it('returns null when the external volet is not acquired', function () {
      // when
      const certifiedBadge = CertifiedBadge.fromV2EduVolets({
        voletPix,
        voletExterne: { ...voletExterne, acquired: false },
      });

      // then
      expect(certifiedBadge).to.be.null;
    });

    it('returns the lowest level volet as a final badge when both volets are acquired', function () {
      // when
      const certifiedBadge = CertifiedBadge.fromV2EduVolets({ voletPix, voletExterne });

      // then
      expect(certifiedBadge).to.deep.equal(
        new CertifiedBadge({
          label: 'Pix+ Édu Initié',
          imageUrl: 'https://images.pix.fr/edu-initie.svg',
          stickerUrl: 'https://images.pix.fr/edu-initie-sticker.pdf',
          isTemporaryBadge: false,
          message: 'Message initié',
        }),
      );
    });

    it('returns the Pix volet as a final badge when both volets are acquired at the same level', function () {
      // when
      const certifiedBadge = CertifiedBadge.fromV2EduVolets({
        voletPix,
        voletExterne: { ...voletExterne, level: voletPix.level },
      });

      // then
      expect(certifiedBadge).to.deep.equal(
        new CertifiedBadge({
          label: 'Pix+ Édu Avancé',
          imageUrl: 'https://images.pix.fr/edu-avance.svg',
          stickerUrl: 'https://images.pix.fr/edu-avance-sticker.pdf',
          isTemporaryBadge: false,
          message: 'Message avancé',
        }),
      );
    });
  });
});
