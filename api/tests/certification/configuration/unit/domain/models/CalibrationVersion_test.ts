import { expect } from 'chai';

import { CalibrationVersion } from '../../../../../../src/certification/configuration/domain/models/CalibrationVersion.ts';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';

describe('Certification | Configuration | Unit | Domain | Models | CalibrationVersion', function () {
  describe('#updateExternalCalibration', function () {
    it('updates the externalCalibrationId and calibratedAt on the version', function () {
      const calibrationVersion = new CalibrationVersion({
        id: 1,
        externalCalibrationId: 987,
        globalMeshes: null,
        competencesMeshes: null,
        calibratedAt: new Date('2000-12-21'),
        scope: SCOPES.CORE,
      });
      const updatedData = {
        externalCalibrationId: 789,
        calibratedAt: new Date('2020-12-21'),
      };
      const ExpectedUpdatedCalibrationVersion = new CalibrationVersion({
        id: 1,
        externalCalibrationId: 789,
        globalMeshes: null,
        competencesMeshes: null,
        calibratedAt: new Date('2020-12-21'),
        scope: SCOPES.CORE,
      });

      calibrationVersion.updateExternalCalibration(updatedData);

      expect(calibrationVersion).to.deep.equal(ExpectedUpdatedCalibrationVersion);
    });
  });
  describe('#updateMeshes', function () {
    it('updates the meshes on the version', function () {
      const calibrationVersion = new CalibrationVersion({
        id: 1,
        externalCalibrationId: 987,
        globalMeshes: [{ bounds: { max: 3, min: -3 }, meshLevel: 1 }],
        competencesMeshes: [
          { values: { bounds: { max: 3, min: -3 }, competenceLevel: 0 }, competenceId: 'updatedCompetenceId' },
        ],
        calibratedAt: new Date('2000-12-21'),
        scope: SCOPES.CORE,
      });
      const updatedData = {
        globalMeshes: [{ bounds: { max: 2, min: -2 }, meshLevel: 0 }],
        competencesMeshes: [
          { values: { bounds: { max: 2, min: -2 }, competenceLevel: 0 }, competenceId: 'updatedCompetenceId' },
        ],
      };
      const ExpectedUpdatedCalibrationVersion = new CalibrationVersion({
        id: 1,
        externalCalibrationId: 987,
        globalMeshes: [{ bounds: { max: 2, min: -2 }, meshLevel: 0 }],
        competencesMeshes: [
          { values: { bounds: { max: 2, min: -2 }, competenceLevel: 0 }, competenceId: 'updatedCompetenceId' },
        ],
        calibratedAt: new Date('2000-12-21'),
        scope: SCOPES.CORE,
      });

      calibrationVersion.updateMeshes(updatedData);

      expect(calibrationVersion).to.deep.equal(ExpectedUpdatedCalibrationVersion);
    });
  });
});
