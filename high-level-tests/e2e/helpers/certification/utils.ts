import { expect, type Page } from '@playwright/test';
import path from 'path';

import { CertificationSessionPage } from '../../pages/pix-admin/index.ts';
import { HomePage } from '../../pages/pix-app/index.ts';

export async function checkCertificationIsWaitingForResults(pixAppPage: Page, certificationNumber: string) {
  await pixAppPage.goto(process.env.PIX_APP_URL as string);
  const certificateListPage = await new HomePage(pixAppPage).goToMyCertificates();
  const { mainStatus, extraStatus, comment } = await certificateListPage.getCertificateData(certificationNumber);
  expect(mainStatus).toBe('En attente du résultat');
  expect(extraStatus).toBe(null);
  expect(comment).toBe(
    'Commentaire : Vos résultats seront disponibles au plus tôt 2 jours après votre test de certification, une fois la session finalisée par votre centre.',
  );
}

export async function checkSessionInformationAndExpectSuccess(
  certificationSessionPage: CertificationSessionPage,
  data: {
    address: string;
    room: string;
    invigilatorName: string;
    status: string;
    nbStartedCertifications: number;
    nbIssueReportsUnsolved: number;
    nbIssueReports: number;
    nbCertificationsInError: number;
  },
) {
  const sessionInfo = await certificationSessionPage.getInfo();

  expect(data.address).toBe(sessionInfo.address);
  expect(data.room).toBe(sessionInfo.room);
  expect(data.invigilatorName).toBe(sessionInfo.invigilatorName);
  expect(data.status).toBe(sessionInfo.status);
  expect(data.nbStartedCertifications).toBe(sessionInfo.nbStartedCertifications);
  expect(data.nbIssueReportsUnsolved).toBe(sessionInfo.nbIssueReportsUnsolved);
  expect(data.nbIssueReports).toBe(sessionInfo.nbIssueReports);
  expect(data.nbCertificationsInError).toBe(sessionInfo.nbCertificationsInError);
}

export function getTestRef(filePath: string) {
  return path.basename(filePath).split('.')[0];
}
