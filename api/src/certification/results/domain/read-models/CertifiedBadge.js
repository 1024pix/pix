export class CertifiedBadge {
  constructor({ label, imageUrl, stickerUrl, isTemporaryBadge, message }) {
    this.label = label;
    this.imageUrl = imageUrl;
    this.stickerUrl = stickerUrl;
    this.isTemporaryBadge = isTemporaryBadge;
    this.message = message;
  }

  static fromV2EduVolets({ voletPix, voletExterne }) {
    if (!voletPix.acquired) {
      return null;
    }

    if (!voletExterne) {
      return new CertifiedBadge({
        label: voletPix.label,
        imageUrl: voletPix.imageUrl,
        stickerUrl: voletPix.stickerUrl,
        isTemporaryBadge: true,
        message: voletPix.temporaryCertificateMessage,
      });
    }

    if (!voletExterne.acquired) {
      return null;
    }

    const lowestVolet = voletExterne.level < voletPix.level ? voletExterne : voletPix;
    return new CertifiedBadge({
      label: lowestVolet.label,
      imageUrl: lowestVolet.imageUrl,
      stickerUrl: lowestVolet.stickerUrl,
      isTemporaryBadge: false,
      message: lowestVolet.certificateMessage,
    });
  }
}
