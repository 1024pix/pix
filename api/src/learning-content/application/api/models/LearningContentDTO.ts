import { FRENCH_SPOKEN } from '../../../../shared/domain/services/locale-service.js';
import type { AreaView } from '../../../domain/models/AreaView.js';
import type { CompetenceView } from '../../../domain/models/CompetenceView.js';
import type { FrameworkView } from '../../../domain/models/FrameworkView.js';
import type { LearningContentView } from '../../../domain/models/LearningContentView.js';
import type { ThematicView } from '../../../domain/models/ThematicView.js';
import type { TubeView } from '../../../domain/models/TubeView.js';

type Translations = Record<string, string>;

export class LearningContentDTO {
  readonly frameworkDTOs: FrameworkDTO[];

  constructor({ frameworkDTOs }: { frameworkDTOs: FrameworkDTO[] }) {
    this.frameworkDTOs = frameworkDTOs;
  }

  static buildFromView(learningContentView: LearningContentView, locale: string) {
    return new LearningContentDTO({
      frameworkDTOs: learningContentView.frameworkViews.map((frameworkView) =>
        FrameworkDTO.buildFromView(frameworkView, locale),
      ),
    });
  }
}

class FrameworkDTO {
  readonly id: string;
  readonly name: string;
  readonly areaDTOs: AreaDTO[];

  constructor({ id, name, areaDTOs }: { id: string; name: string; areaDTOs: AreaDTO[] }) {
    this.id = id;
    this.name = name;
    this.areaDTOs = areaDTOs;
  }

  static buildFromView(frameworkView: FrameworkView, locale: string) {
    return new FrameworkDTO({
      id: frameworkView.id,
      name: frameworkView.name,
      areaDTOs: frameworkView.areaViews.map((areaView) => AreaDTO.buildFromView(areaView, locale)),
    });
  }
}

class AreaDTO {
  readonly id: string;
  readonly title: string | null;
  readonly code: string;
  readonly color: string;
  readonly competenceDTOs: CompetenceDTO[];

  constructor({
    id,
    title,
    code,
    color,
    competenceDTOs,
  }: {
    id: string;
    title: string | null;
    code: string;
    color: string;
    competenceDTOs: CompetenceDTO[];
  }) {
    this.id = id;
    this.title = title;
    this.code = code;
    this.color = color;
    this.competenceDTOs = competenceDTOs;
  }

  static buildFromView(areaView: AreaView, locale: string) {
    return new AreaDTO({
      id: areaView.id,
      title: translate(areaView.title_i18n as Translations, locale),
      code: areaView.code,
      color: areaView.color,
      competenceDTOs: areaView.competenceViews.map((competenceView) =>
        CompetenceDTO.buildFromView(competenceView, locale),
      ),
    });
  }
}

class CompetenceDTO {
  readonly id: string;
  readonly name: string | null;
  readonly index: string;
  readonly thematicDTOs: ThematicDTO[];

  constructor({
    id,
    name,
    index,
    thematicDTOs,
  }: {
    id: string;
    name: string | null;
    index: string;
    thematicDTOs: ThematicDTO[];
  }) {
    this.id = id;
    this.name = name;
    this.index = index;
    this.thematicDTOs = thematicDTOs;
  }

  static buildFromView(competenceView: CompetenceView, locale: string) {
    return new CompetenceDTO({
      id: competenceView.id,
      name: translate(competenceView.name_i18n as Translations, locale),
      index: competenceView.index,
      thematicDTOs: competenceView.thematicViews.map((thematicView) => ThematicDTO.buildFromView(thematicView, locale)),
    });
  }
}

class ThematicDTO {
  readonly id: string;
  readonly name: string | null;
  readonly index: number;
  readonly tubeDTOs: TubeDTO[];

  constructor({ id, name, index, tubeDTOs }: { id: string; name: string | null; index: number; tubeDTOs: TubeDTO[] }) {
    this.id = id;
    this.name = name;
    this.index = index;
    this.tubeDTOs = tubeDTOs;
  }

  static buildFromView(thematicView: ThematicView, locale: string) {
    return new ThematicDTO({
      id: thematicView.id,
      name: translate(thematicView.name_i18n as Translations, locale),
      index: thematicView.index,
      tubeDTOs: thematicView.tubeViews.map((tubeView) => TubeDTO.buildFromView(tubeView, locale)),
    });
  }
}

class TubeDTO {
  readonly id: string;
  readonly name: string;
  readonly practicalTitle: string | null;

  constructor({ id, name, practicalTitle }: { id: string; name: string; practicalTitle: string | null }) {
    this.id = id;
    this.name = name;
    this.practicalTitle = practicalTitle;
  }

  static buildFromView(tubeView: TubeView, locale: string) {
    return new TubeDTO({
      id: tubeView.id,
      name: tubeView.name,
      practicalTitle: translate(tubeView.practicalTitle_i18n as Translations, locale),
    });
  }
}

function translate(translations: Translations, locale: string) {
  return translations?.[locale] ?? translations[FRENCH_SPOKEN] ?? null;
}
