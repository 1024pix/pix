import { acceptPixAppTermsOfService } from '../common/tooling/legal-documents.js';

function _buildUserWithShouldChangePassword(databaseBuilder) {
  const user = databaseBuilder.factory.buildUser.withRawPassword({
    firstName: 'Kaa',
    lastName: 'Reboot',
    email: 'change-password@example.net',
    username: 'kaa.reboot',
    shouldChangePassword: true,
  });
  acceptPixAppTermsOfService(databaseBuilder, user.id);
}

export function buildResetPasswordUsers(databaseBuilder) {
  _buildUserWithShouldChangePassword(databaseBuilder);
}
