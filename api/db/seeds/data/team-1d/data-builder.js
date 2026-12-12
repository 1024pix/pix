import {
  FEATURE_LEARNER_IMPORT_ID,
  FEATURE_MISSIONS_MANAGEMENT_ID,
  FEATURE_ORALIZATION_ID,
  IMPORT_FORMAT_GENERIC_1D_ID,
  IMPORT_FORMAT_ONDE_ID,
  USER_ID_ADMIN_ORGANIZATION,
  USER_ID_MEMBER_ORGANIZATION,
} from '../common/constants.js';
import * as tooling from '../common/tooling/index.js';
import { acceptPixAppTermsOfService, acceptPixOrgaTermsOfService } from '../common/tooling/legal-documents.js';
import { ADMINISTRATION_TEAM_ALPHA_ID, ORGANIZATION_LEARNER_TYPE_STUDENT_ID } from '../team-acquisition/constants.js';

const TEAM_1D_OFFSET_ID = 9000;

const TEAM_1D_ORGANIZATION_1_ID = TEAM_1D_OFFSET_ID;
const TEAM_1D_ORGANIZATION_2_ID = TEAM_1D_OFFSET_ID + 1;
const TEAM_1D_ORGANIZATION_WITH_GENERIC_IMPORT = TEAM_1D_OFFSET_ID + 2;

const TEAM_1D_USER_ID = TEAM_1D_OFFSET_ID;

async function team1dDataBuilder(databaseBuilder) {
  await _createSco1dUser(databaseBuilder);
  await _createSco1dOrganizations(databaseBuilder);
}

async function _createSco1dUser(databaseBuilder) {
  databaseBuilder.factory.buildUser.withRawPassword({
    id: TEAM_1D_USER_ID,
    firstName: 'Jules',
    lastName: 'Ferry',
    email: '1d-orga@example.net',
    lang: 'fr',
    pixCertifTermsOfServiceAccepted: true,
    hasSeenAssessmentInstructions: false,
  });
  acceptPixAppTermsOfService(databaseBuilder, TEAM_1D_USER_ID);
  acceptPixOrgaTermsOfService(databaseBuilder, TEAM_1D_USER_ID);
  await databaseBuilder.commit();
}

async function _createSco1dOrganizations(databaseBuilder) {
  await tooling.organization.createOrganization({
    databaseBuilder,
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
    type: 'SCO-1D',
    name: 'Ecole des Pyrénées - Pix1D',
    isManagingStudents: true,
    externalId: 'PIX1D_1',
    tagIds: [],
    adminIds: [TEAM_1D_USER_ID, USER_ID_ADMIN_ORGANIZATION],
    memberIds: [USER_ID_MEMBER_ORGANIZATION],
    features: [
      { id: FEATURE_MISSIONS_MANAGEMENT_ID },
      { id: FEATURE_ORALIZATION_ID },
      { id: FEATURE_LEARNER_IMPORT_ID, params: { organizationLearnerImportFormatId: IMPORT_FORMAT_ONDE_ID } },
    ],
    administrationTeamId: ADMINISTRATION_TEAM_ALPHA_ID,
    organizationLearnerTypeId: ORGANIZATION_LEARNER_TYPE_STUDENT_ID,
  });

  const sessionExpirationDate = new Date();
  sessionExpirationDate.setFullYear(sessionExpirationDate.getFullYear() + 1);

  await databaseBuilder.factory.buildSchool({
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
    code: 'MINIPIXOU',
    sessionExpirationDate,
  });

  await _buildSchoolStudent({
    databaseBuilder,
    division: 'CM2-A',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
    studentNb: 5,
  });

  await _buildSchoolStudent({
    databaseBuilder,
    division: 'CM2-B',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
    studentNb: 30,
  });

  await _buildSchoolStudent({
    databaseBuilder,
    division: 'CM2-C',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
    studentNb: 1,
  });

  await _buildSchoolStudent({
    databaseBuilder,
    division: 'CM1-A',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
    studentNb: 1,
  });

  // create class with namesakes
  const learner1 = await databaseBuilder.factory.prescription.organizationLearners.buildOndeOrganizationLearner({
    firstName: 'Bob (oralisé)',
    lastName: 'Le lapin',
    division: 'CM1-B',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
  });
  const learner2 = await databaseBuilder.factory.prescription.organizationLearners.buildOndeOrganizationLearner({
    firstName: 'Bob (oralisé)',
    lastName: 'Le castor',
    division: 'CM1-B',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
  });
  await databaseBuilder.factory.prescription.organizationLearners.buildOndeOrganizationLearner({
    firstName: 'BOB',
    lastName: 'Le coyotte',
    division: 'CM1-B',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
  });
  const learner3 = await databaseBuilder.factory.prescription.organizationLearners.buildOndeOrganizationLearner({
    firstName: 'Bob (oralisé)',
    lastName: 'Le CObaye',
    division: 'CM1-B',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
  });

  await databaseBuilder.factory.prescription.organizationLearners.buildOndeOrganizationLearner({
    firstName: 'Aya',
    lastName: 'Pas',
    division: 'CM1-B',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
  });
  await databaseBuilder.factory.prescription.organizationLearners.buildOndeOrganizationLearner({
    firstName: 'Aya',
    lastName: 'Pasta',
    division: 'CM1-B',
    organizationId: TEAM_1D_ORGANIZATION_1_ID,
  });

  await tooling.organization.createOrganization({
    databaseBuilder,
    organizationId: TEAM_1D_ORGANIZATION_2_ID,
    type: 'SCO-1D',
    name: 'Ecole des Alpes - Pix1D',
    isManagingStudents: true,
    externalId: 'PIX1D_2',
    tagIds: [],
    adminIds: [TEAM_1D_USER_ID],
    features: [
      { id: FEATURE_MISSIONS_MANAGEMENT_ID },
      { id: FEATURE_ORALIZATION_ID },
      { id: FEATURE_LEARNER_IMPORT_ID, params: { organizationLearnerImportFormatId: IMPORT_FORMAT_ONDE_ID } },
    ],
    administrationTeamId: ADMINISTRATION_TEAM_ALPHA_ID,
    organizationLearnerTypeId: ORGANIZATION_LEARNER_TYPE_STUDENT_ID,
  });

  await databaseBuilder.factory.prescription.organizationLearners.buildOrganizationLearnerFeature({
    featureId: FEATURE_ORALIZATION_ID,
    organizationLearnerId: learner1.id,
  });

  await databaseBuilder.factory.prescription.organizationLearners.buildOrganizationLearnerFeature({
    featureId: FEATURE_ORALIZATION_ID,
    organizationLearnerId: learner2.id,
  });

  await databaseBuilder.factory.prescription.organizationLearners.buildOrganizationLearnerFeature({
    featureId: FEATURE_ORALIZATION_ID,
    organizationLearnerId: learner3.id,
  });

  await databaseBuilder.factory.buildSchool({
    organizationId: TEAM_1D_ORGANIZATION_2_ID,
    code: 'MAXIPIXOU',
  });

  await _buildSchoolStudent({
    databaseBuilder,
    division: 'CM1-CM2',
    organizationId: TEAM_1D_ORGANIZATION_2_ID,
    studentNb: 10,
  });

  await _buildSchoolStudent({
    databaseBuilder,
    division: 'CM2-5',
    organizationId: TEAM_1D_ORGANIZATION_2_ID,
    studentNb: 25,
  });

  await tooling.organization.createOrganization({
    databaseBuilder,
    organizationId: TEAM_1D_ORGANIZATION_WITH_GENERIC_IMPORT,
    type: 'SCO-1D',
    name: 'Ecole de Belgique - Pix1D',
    isManagingStudents: true,
    externalId: 'PIX1D_IMPORT',
    tagIds: [],
    adminIds: [TEAM_1D_USER_ID, USER_ID_ADMIN_ORGANIZATION],
    features: [
      { id: FEATURE_MISSIONS_MANAGEMENT_ID },
      { id: FEATURE_ORALIZATION_ID },
      { id: FEATURE_LEARNER_IMPORT_ID, params: { organizationLearnerImportFormatId: IMPORT_FORMAT_GENERIC_1D_ID } },
    ],
    administrationTeamId: ADMINISTRATION_TEAM_ALPHA_ID,
    organizationLearnerTypeId: ORGANIZATION_LEARNER_TYPE_STUDENT_ID,
  });
  await databaseBuilder.factory.buildSchool({
    organizationId: TEAM_1D_ORGANIZATION_WITH_GENERIC_IMPORT,
    code: 'PIXJUNIOR',
    sessionExpirationDate,
  });

  await _buildSchoolGenericStudent({
    databaseBuilder,
    division: 'classe1',
    organizationId: TEAM_1D_ORGANIZATION_WITH_GENERIC_IMPORT,
    studentNb: 5,
  });
  await _buildSchoolGenericStudent({
    databaseBuilder,
    division: 'classe2',
    organizationId: TEAM_1D_ORGANIZATION_WITH_GENERIC_IMPORT,
    studentNb: 5,
  });

  databaseBuilder.factory.prescription.organizationLearners.buildOrganizationLearnerFilter({
    organizationId: TEAM_1D_ORGANIZATION_WITH_GENERIC_IMPORT,
    attributeName: 'COMMON_DIVISION',
    values: ['classe1', 'classe2'],
  });
}

const firstNames = [
  'Ichigo',
  'Light',
  'Zoro',
  'Kamina',
  'Goku',
  'Nagisa',
  'Sakura',
  'Himawari',
  'Lelouch',
  'Shizuka',
  'Zenitsu',
  'Katsuki',
  'Usagi',
  'Shinya',
  'Hana-Belle',
  'Ayame',
  'Edward',
  'Yato',
  'Lucy',
  'Yuki',
  'Spike',
  'Hikari',
  'Haruka',
  'Faye',
  'Kirito',
  'Gon',
  'Mikasa',
  'Roy',
  'Naruto',
  'Esdras',
  'Rin',
  'Kushina',
  'Yusuke',
  'Ayako',
  'Kaori',
  'Touka',
  'Chiharu',
  'Levi',
  'Sasuke-Yuri',
  'Kirishima',
];

async function _buildSchoolGenericStudent({ databaseBuilder, organizationId, division, studentNb }) {
  for (let index = 0; index < studentNb; index++) {
    const firstName = firstNames[index];
    const lastName = _generateLastName();
    const userId = await databaseBuilder.factory.buildUser({ firstName, lastName }).id;
    await databaseBuilder.factory.prescription.organizationLearners.buildOrganizationLearner({
      firstName,
      lastName,
      organizationId,
      attributes: {
        'Libellé classe': division,
        'Date de naissance': _generateBirthDate(),
      },
      userId,
    });
  }
}

async function _buildSchoolStudent({ databaseBuilder, organizationId, division, studentNb }) {
  for (let index = 0; index < studentNb; index++) {
    const firstName = firstNames[index];
    const lastName = _generateLastName();
    const userId = await databaseBuilder.factory.buildUser({ firstName, lastName }).id;
    await databaseBuilder.factory.prescription.organizationLearners.buildOndeOrganizationLearner({
      firstName,
      lastName,
      division,
      organizationId,
      userId,
    });
  }
}

function _generateLastName() {
  const syllables = [
    'de',
    'bo',
    'bu',
    'ta',
    'se',
    'tri',
    'su',
    'ke',
    'ka',
    'flo',
    'ko',
    'pi',
    'pe',
    'no',
    'go',
    'fo',
    'si',
    'pa',
    'ar',
    'es',
    'i',
    'fle',
    'o',
    'ne',
    'na',
    'le',
    'lu',
    'ma',
    'an',
  ];
  const randomLength = function () {
    return 2 + Math.floor(Math.random() * 4);
  };
  const randomSyllable = function () {
    return syllables[Math.floor(Math.random() * syllables.length)];
  };

  const result = [];
  for (let i = 0; i < randomLength(); i++) {
    result.push(randomSyllable());
  }
  return result.join('');
}

function _generateBirthDate() {
  const day = Math.round(Math.random() * 27) + 1;
  const month = Math.round(Math.random() * 11) + 1;
  const year = 2000 + Math.round(Math.random() * 5);
  return new Date(`${year}-${month}-${day}`);
}

export { TEAM_1D_USER_ID, team1dDataBuilder };
