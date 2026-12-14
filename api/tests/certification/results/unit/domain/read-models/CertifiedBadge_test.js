import { expect } from 'chai';

import { CertifiedBadge } from '../../../../../../src/certification/results/domain/read-models/CertifiedBadge.js';
import { ComplementaryCertificationCourseResult } from '../../../../../../src/certification/shared/domain/models/ComplementaryCertificationCourseResult.js';

describe('Certification | Results | Unit | Domain | Read-models | CertifiedBadge', function () {
  describe('#getAcquiredCertifiedBadgesDTO', function () {
    context('when badge has no external jury', function () {
      context('when badge is not acquired', function () {
        it('should return an empty array', function () {
          // given
          const complementaryCertificationCourseResults = [
            {
              acquired: false,
              complementaryCertificationBadgeId: 99,
              hasExternalJury: false,
            },
          ];
          // when
          const certifiedBadgesDTO = CertifiedBadge.fromComplementaryCertificationCourseResults(
            complementaryCertificationCourseResults,
          );

          // then
          expect(certifiedBadgesDTO).to.be.empty;
        });
      });

      context('when badge is acquired', function () {
        it(`returns a non temporary acquired badge`, function () {
          // given
          const complementaryCertificationCourseResults = [
            {
              complementaryCertificationCourseId: 456,
              complementaryCertificationBadgeId: 99,
              acquired: true,
              label: 'Pix+ Test',
              hasExternalJury: false,
              imageUrl: 'https://wwww.pix-badge-image-url.com',
              stickerUrl: 'https://wwww.pix-sticker-url.com',
            },
          ];

          // when
          const certifiedBadgesDTO = CertifiedBadge.fromComplementaryCertificationCourseResults(
            complementaryCertificationCourseResults,
          );

          // then
          expect(certifiedBadgesDTO).to.deepEqualArray([
            new CertifiedBadge({
              complementaryCertificationBadgeId: 99,
              isTemporaryBadge: false,
              label: 'Pix+ Test',
              imageUrl: 'https://wwww.pix-badge-image-url.com',
              stickerUrl: 'https://wwww.pix-sticker-url.com',
              message: undefined,
            }),
          ]);
        });
      });
    });

    context('when badge has external jury', function () {
      context('when there is only one complementary certification course result', function () {
        it(`returns a temporary badge`, function () {
          // given
          const complementaryCertificationCourseResults = [
            {
              complementaryCertificationCourseId: 456,
              complementaryCertificationBadgeId: 99,
              label: 'Pix+ Test',
              acquired: true,
              source: ComplementaryCertificationCourseResult.sources.PIX,
              hasExternalJury: true,
              imageUrl: 'https://wwww.pix-badge-image-url.com',
              stickerUrl: 'https://wwww.pix-sticker-url.com',
              temporaryCertificateMessage: 'You temporarily acquired this magnificent badge',
            },
          ];

          // when
          const certifiedBadgesDTO = CertifiedBadge.fromComplementaryCertificationCourseResults(
            complementaryCertificationCourseResults,
          );

          // then
          expect(certifiedBadgesDTO).to.deepEqualArray([
            new CertifiedBadge({
              complementaryCertificationBadgeId: 99,
              isTemporaryBadge: true,
              label: 'Pix+ Test',
              imageUrl: 'https://wwww.pix-badge-image-url.com',
              stickerUrl: 'https://wwww.pix-sticker-url.com',
              message: 'You temporarily acquired this magnificent badge',
            }),
          ]);
        });

        it(`returns an empty array for non acquired badge`, function () {
          // given
          const complementaryCertificationCourseResults = [
            new CertifiedBadge({
              complementaryCertificationCourseId: 456,
              complementaryCertificationBadgeId: 99,
              source: ComplementaryCertificationCourseResult.sources.PIX,
              acquired: false,
              hasExternalJury: true,
            }),
          ];

          // when
          const certifiedBadgesDTO = CertifiedBadge.fromComplementaryCertificationCourseResults(
            complementaryCertificationCourseResults,
          );

          // then
          expect(certifiedBadgesDTO).to.deepEqualArray([]);
        });
      });

      context('when there is more than one complementary certification course result', function () {
        describe('when there is an "EXTERNAL" and acquired badge', function () {
          it(`returns a non temporary badge`, function () {
            // given
            const complementaryCertificationCourseResult = {
              complementaryCertificationCourseId: 456,
              complementaryCertificationBadgeId: 99,
              label: 'Pix+ Test',
              level: 3,
              source: ComplementaryCertificationCourseResult.sources.PIX,
              acquired: true,
              hasExternalJury: true,
              imageUrl: 'https://wwww.pix-badge-image-url.com',
              stickerUrl: 'https://wwww.pix-sticker-url.com',
              certificateMessage: 'Vous avez obtenu la certification, wunderbar',
              temporaryCertificateMessage: 'NOT ME',
            };

            const complementaryCertificationCourseResults = [
              {
                ...complementaryCertificationCourseResult,
                source: ComplementaryCertificationCourseResult.sources.PIX,
              },
              {
                ...complementaryCertificationCourseResult,
                source: ComplementaryCertificationCourseResult.sources.EXTERNAL,
              },
            ];

            // when
            const certifiedBadgesDTO = CertifiedBadge.fromComplementaryCertificationCourseResults(
              complementaryCertificationCourseResults,
            );

            // then
            expect(certifiedBadgesDTO).to.deepEqualArray([
              new CertifiedBadge({
                complementaryCertificationBadgeId: 99,
                isTemporaryBadge: false,
                label: 'Pix+ Test',
                imageUrl: 'https://wwww.pix-badge-image-url.com',
                stickerUrl: 'https://wwww.pix-sticker-url.com',
                message: 'Vous avez obtenu la certification, wunderbar',
              }),
            ]);
          });
        });

        describe('when there is an "EXTERNAL" and not acquired badge', function () {
          it(`returns an empty array`, function () {
            // given
            const complementaryCertificationCourseResults = [
              {
                complementaryCertificationCourseId: 456,
                complementaryCertificationBadgeId: 99,
                label: 'Pix+ Test',
                level: 2,
                source: ComplementaryCertificationCourseResult.sources.PIX,
                acquired: true,
                hasExternalJury: true,
              },
              {
                complementaryCertificationCourseId: 456,
                complementaryCertificationBadgeId: 99,
                label: 'Pix+ Test',
                level: 2,
                source: ComplementaryCertificationCourseResult.sources.EXTERNAL,
                acquired: false,
                hasExternalJury: true,
              },
            ];

            // when
            const certifiedBadgesDTO = CertifiedBadge.fromComplementaryCertificationCourseResults(
              complementaryCertificationCourseResults,
            );

            // then
            expect(certifiedBadgesDTO).to.deepEqualArray([]);
          });
        });

        it(`should return the complementary certification course result with the lowest level`, function () {
          // given
          const complementaryCertificationCourseResults = [
            {
              label: 'Pix+ Test 2',
              level: 4,
              complementaryCertificationCourseId: 456,
              source: ComplementaryCertificationCourseResult.sources.PIX,
              acquired: true,
              hasExternalJury: true,
              imageUrl: 'https://wwww.pix-badge-image-url2.com',
              stickerUrl: 'https://wwww.pix-sticker-url2.com',
              certificateMessage: 'XXX Vous avez obtenu la certification, wunderbar',
              temporaryCertificateMessage: 'XXX NOT ME',
            },
            {
              label: 'Pix+ Test 1',
              level: 2,
              complementaryCertificationCourseId: 456,
              source: ComplementaryCertificationCourseResult.sources.EXTERNAL,
              acquired: true,
              hasExternalJury: true,
              imageUrl: 'https://wwww.pix-badge-image-url1.com',
              stickerUrl: 'https://wwww.pix-sticker-url1.com',
              certificateMessage: 'Vous avez obtenu la certification, wunderbar',
              temporaryCertificateMessage: 'NOT ME',
            },
          ];

          // when
          const certifiedBadgesDTO = CertifiedBadge.fromComplementaryCertificationCourseResults(
            complementaryCertificationCourseResults,
          );

          // then
          expect(certifiedBadgesDTO).to.deepEqualArray([
            new CertifiedBadge({
              label: 'Pix+ Test 1',
              isTemporaryBadge: false,
              imageUrl: 'https://wwww.pix-badge-image-url1.com',
              stickerUrl: 'https://wwww.pix-sticker-url1.com',
              message: 'Vous avez obtenu la certification, wunderbar',
            }),
          ]);
        });
      });
    });
  });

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
