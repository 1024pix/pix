import Joi from 'joi';

import { EntityValidationError } from '../errors.js';

const validationConfiguration = { abortEarly: false, allowUnknown: true };

const userValidationJoiSchema = Joi.object({
  firstName: Joi.string().required().max(255).messages({
    'string.empty': 'EMPTY_FIRST_NAME',
    'string.max': 'MAX_SIZE_FIRST_NAME',
  }),

  lastName: Joi.string().required().max(255).messages({
    'string.empty': 'EMPTY_LAST_NAME',
    'string.max': 'MAX_SIZE_LAST_NAME',
  }),

  email: Joi.string().max(255).email({ ignoreLength: true }).messages({
    'string.empty': 'EMPTY_EMAIL',
    'string.max': 'MAX_SIZE_EMAIL',
    'string.email': 'WRONG_EMAIL_FORMAT',
  }),

  username: Joi.string()
    .messages({
      'string.empty': 'EMPTY_USERNAME',
    })
    .empty(null),

  hasSeenAssessmentInstructions: Joi.boolean(),
})
  .xor('username', 'email')
  .required()
  .messages({
    'any.required': 'EMPTY_INPUT',
    'object.missing': 'FILL_USERNAME_OR_EMAIL',
  });

/**
 * @param {object} args
 * @param {object} args.user
 * @return {boolean}
 */
function validate({ user }) {
  const { error } = userValidationJoiSchema.validate(user, validationConfiguration);
  if (error) {
    throw EntityValidationError.fromJoiErrors(error.details);
  }
  return true;
}

/**
 * @typedef {Object} UserValidator
 * @property {function} validate
 */

export { validate };
