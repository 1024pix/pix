import { expect } from 'chai';

import * as errors from '../../../../../src/certification/enrolment/domain/errors.js';

describe('Certification | Enrolment | Unit | Domain | Errors', function () {
  it('should export a UnknownCountryForStudentEnrolmentError error', function () {
    expect(errors.UnknownCountryForStudentEnrolmentError).to.exist;
  });
});
