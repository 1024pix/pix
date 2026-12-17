import { Competence, type CompetenceProps } from '../../../../../../src/certification/lsu/domain/models/Competence.ts';

export function buildCompetence({
  id = 'recCompetence11',
  code = '1.1',
  name = 'Mener une recherche et une veille d’information',
  area = { code: '1', name: 'Information et données' },
}: Partial<CompetenceProps> = {}) {
  return new Competence({ id, code, name, area });
}
