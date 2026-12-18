import type { SCOPES } from '../../../shared/domain/models/Scopes.js';

export type Scope = (typeof SCOPES)[keyof typeof SCOPES];
export type Bounds = {
  max: number;
  min: number;
};
export type Mesh = {
  bounds: Bounds;
  meshLevel: number;
};
export type CompetenceMesh = {
  values: { bounds: Bounds; competenceLevel: number };
  competenceId: string;
};

export type CalibrationVersionDTO = {
  id?: number | null;
  externalCalibrationId?: number | null;
  globalMeshes?: Mesh[] | null;
  competencesMeshes?: CompetenceMesh[] | null;
  calibratedAt?: Date | null;
  scope?: Scope | null;
};

export class CalibrationVersion {
  id?: number | null;
  externalCalibrationId?: number | null;
  globalMeshes?: Mesh[] | null;
  competencesMeshes?: CompetenceMesh[] | null;
  calibratedAt?: Date | null;
  scope?: Scope | null;
  constructor(props: CalibrationVersionDTO) {
    this.id = props.id;
    this.externalCalibrationId = props.externalCalibrationId;
    this.globalMeshes = props.globalMeshes;
    this.competencesMeshes = props.competencesMeshes;
    this.calibratedAt = props.calibratedAt;
    this.scope = props.scope;
  }

  updateExternalCalibration({
    calibratedAt,
    externalCalibrationId,
  }: {
    calibratedAt: Date;
    externalCalibrationId: number;
  }) {
    this.calibratedAt = calibratedAt;
    this.externalCalibrationId = externalCalibrationId;
  }

  updateMeshes({
    globalMeshes,
    competencesMeshes,
  }: {
    globalMeshes: Mesh[];
    competencesMeshes?: CompetenceMesh[] | null;
  }) {
    this.globalMeshes = globalMeshes;
    this.competencesMeshes = competencesMeshes;
  }
}
