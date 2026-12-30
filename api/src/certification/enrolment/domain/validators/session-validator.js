import { JoiDate } from '@joi/date';
import BaseJoi from 'joi';

import { CERTIFICATION_SESSIONS_ERRORS } from '../../../shared/domain/constants/sessions-errors.js';

const Joi = BaseJoi.extend(JoiDate);

const validationConfiguration = { abortEarly: false, allowUnknown: true };

const sessionValidationForMassImportJoiSchema = Joi.object({
  address: Joi.string().required().messages({
    'string.base': CERTIFICATION_SESSIONS_ERRORS.SESSION_ADDRESS_REQUIRED.code,
    'string.empty': CERTIFICATION_SESSIONS_ERRORS.SESSION_ADDRESS_REQUIRED.code,
  }),

  room: Joi.string().required().messages({
    'string.base': CERTIFICATION_SESSIONS_ERRORS.SESSION_ROOM_REQUIRED.code,
    'string.empty': CERTIFICATION_SESSIONS_ERRORS.SESSION_ROOM_REQUIRED.code,
  }),

  date: Joi.date().format('YYYY-MM-DD').required().empty(['', null]).messages({
    'any.required': CERTIFICATION_SESSIONS_ERRORS.SESSION_DATE_REQUIRED.code,
    'date.format': CERTIFICATION_SESSIONS_ERRORS.SESSION_DATE_NOT_VALID.code,
  }),

  time: Joi.string()
    .pattern(/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/)
    .required()
    .messages({
      'string.base': CERTIFICATION_SESSIONS_ERRORS.SESSION_TIME_REQUIRED.code,
      'string.empty': CERTIFICATION_SESSIONS_ERRORS.SESSION_TIME_REQUIRED.code,
      'string.pattern.base': CERTIFICATION_SESSIONS_ERRORS.SESSION_TIME_NOT_VALID.code,
    }),

  examiner: Joi.string().required().messages({
    'string.base': CERTIFICATION_SESSIONS_ERRORS.SESSION_EXAMINER_REQUIRED.code,
    'string.empty': CERTIFICATION_SESSIONS_ERRORS.SESSION_EXAMINER_REQUIRED.code,
  }),
});

export function validateForMassSessionImport(session) {
  const { error } = sessionValidationForMassImportJoiSchema.validate(session, validationConfiguration);
  if (error) {
    return error.details.map(({ message }) => message);
  }
}
