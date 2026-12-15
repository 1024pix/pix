import { z } from 'zod';

import { ACCESS_MODALITIES, CERTIFICATION_RESULT_STATUSES } from './constants.ts';
export type CertificationResultStatus =
  (typeof CERTIFICATION_RESULT_STATUSES)[keyof typeof CERTIFICATION_RESULT_STATUSES];

export type AccessModality = (typeof ACCESS_MODALITIES)[keyof typeof ACCESS_MODALITIES];

export type CertificationResultIdentity = {
  firstName: string | null;
  lastName: string | null;
  birthdate: string | null;
  sex: string | null;
  birthplace: string | null;
  birthCountry: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
};

export const CertificationResultStatusSchema = z.enum(Object.values(CERTIFICATION_RESULT_STATUSES));

export const AccessModalitySchema = z.enum(Object.values(ACCESS_MODALITIES));
