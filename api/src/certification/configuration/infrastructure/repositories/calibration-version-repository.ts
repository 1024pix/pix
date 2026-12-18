import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CalibrationVersion, type CalibrationVersionDTO, type Scope } from '../../domain/models/CalibrationVersion.ts';

export async function getById(id: number): Promise<CalibrationVersion | null> {
  const knexConn = DomainTransaction.getConnection();
  const calibrationVersionDTO = await knexConn<CalibrationVersionDTO>('calibration_versions').where({ id }).first();

  if (!calibrationVersionDTO) {
    return null;
  }

  return _toDomain(calibrationVersionDTO);
}

export async function createOrUpdate(calibrationVersion: CalibrationVersion): Promise<CalibrationVersion> {
  const adaptedCalibrationVersion = _adaptModelToDb(calibrationVersion);
  const knexConn = DomainTransaction.getConnection();

  const [calibrationVersionDTO] = await knexConn<CalibrationVersionRow>('calibration_versions')
    .insert(adaptedCalibrationVersion)
    .onConflict('id')
    .merge()
    .returning<CalibrationVersionDTO[]>('*');

  return _toDomain(calibrationVersionDTO);
}

export async function deleteCalibrationVersion(id: number) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('calibration_versions').where({ id }).delete();
}

function _toDomain(calibrationVersionDTO: CalibrationVersionDTO) {
  return new CalibrationVersion(calibrationVersionDTO);
}

function _adaptModelToDb(calibrationVersion: CalibrationVersion): CalibrationVersionRow {
  return {
    ...calibrationVersion,
    globalMeshes: calibrationVersion.globalMeshes ? JSON.stringify(calibrationVersion.globalMeshes) : null,
    competencesMeshes: calibrationVersion.competencesMeshes
      ? JSON.stringify(calibrationVersion.competencesMeshes)
      : null,
  };
}

export type CalibrationVersionRow = {
  id?: number | null;
  externalCalibrationId?: number | null;
  globalMeshes?: string | null;
  competencesMeshes?: string | null;
  calibratedAt?: Date | null;
  scope?: Scope | null;
};
