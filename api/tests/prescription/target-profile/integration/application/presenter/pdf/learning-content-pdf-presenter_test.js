import { writeFile } from 'node:fs/promises';
import * as url from 'node:url';

import { expect } from 'chai';
import { PDFPage } from 'pdf-lib';
import pdfLibUtils from 'pdf-lib/cjs/utils/index.js';
import sinon from 'sinon';

import * as learningContentPDFPresenter from '../../../../../../../src/prescription/target-profile/application/presenter/pdf/learning-content-pdf-presenter.js';
import { domainBuilder } from '../../../../../../tooling/domain-builder/domain-builder.js';
import { isSameBinary } from '../../../../../../tooling/test-utils/file.js';

const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

const REWRITE_REFERENCE_FILE = false;

describe('Integration | Application | Target-Profiles | Presenter | PDF | LearningContentPdfPresenter', function () {
  beforeEach(function () {
    _makePdfLibPredictable();
    sinon.useFakeTimers({ now: new Date('2020-12-01'), toFake: ['Date'] });
  });

  it('should generate full learning content PDF in french (non-regression test)', async function () {
    // given
    const learningContent = _buildRichLearningContent();
    const referencePdfPath = 'learning-content-fr.pdf';

    // when
    const buffer = await learningContentPDFPresenter.present(
      learningContent,
      'Mon super Titre encore une fois beaucoup trop long pour tester un retour à la ligne aligné au centre',
      'fr',
    );

    await _writeFile(buffer, referencePdfPath);

    // then
    expect(
      await isSameBinary(`${__dirname}/${referencePdfPath}`, buffer),
      referencePdfPath + ' is not generated as expected',
    ).to.be.true;
  });

  it('should generate full learning content PDF in english (non-regression test)', async function () {
    // given
    const learningContent = _buildPoorLearningContent();
    const referencePdfPath = 'learning-content-en.pdf';

    // when
    const buffer = await learningContentPDFPresenter.present(
      learningContent,
      'My awesome super title yet again that is too long to test a carriage return align center',
      'en',
    );

    await _writeFile(buffer, referencePdfPath);

    // then
    expect(
      await isSameBinary(`${__dirname}/${referencePdfPath}`, buffer),
      referencePdfPath + ' is not generated as expected',
    ).to.be.true;
  });

  [
    {
      language: 'fr',
      version: 'Version du 1 décembre 2020',
      legalMention:
        "Ceci est un document de travail. Il évolue régulièrement. Sa diffusion est restreinte et son usage limité aux utilisateurs de Pix Orga dans le cadre de la mise en oeuvre de l'accompagnement de leurs publics.",
    },
    {
      language: 'en',
      version: 'Version December 1, 2020',
      legalMention:
        'This is a working document, updated regularly. Its distribution is restricted and its use limited to Pix Orga members in the context of the implementation of the support of their users.',
    },
    {
      language: 'nl',
      version: 'Versie van 1 december 2020',
      legalMention:
        'Dit is een werkdocument. Het wordt regelmatig bijgewerkt. De verspreiding ervan is beperkt en het gebruik ervan is voorbehouden aan gebruikers van Pix Orga in het kader van de begeleiding van hun publiek.',
    },
    {
      language: 'de',
      version: 'Version vom 1. Dezember 2020',
      legalMention:
        'Dies ist ein Arbeitsdokument. Es wird regelmäßig aktualisiert. Seine Verbreitung ist eingeschränkt und seine Nutzung ist den Nutzern von Pix Orga im Rahmen der Begleitung ihrer Zielgruppen vorbehalten.',
    },
    {
      language: 'es',
      version: 'Versión del 1 de diciembre de 2020',
      legalMention:
        'Este es un documento de trabajo. Se actualiza periódicamente. Su difusión está restringida y su uso se limita a los usuarios de Pix Orga en el marco del acompañamiento de sus públicos.',
    },
    {
      language: 'it',
      version: 'Versione del 1 dicembre 2020',
      legalMention:
        'Questo è un documento di lavoro. Viene aggiornato regolarmente. La sua diffusione è limitata e il suo utilizzo è riservato agli utenti di Pix Orga nel quadro dell’accompagnamento del loro pubblico.',
    },
  ].forEach(function ({ language, version, legalMention }) {
    it(`should write legal mentions and dates in "${language}"`, async function () {
      // given
      const learningContent = _buildPoorLearningContent();
      const drawText = sinon.spy(PDFPage.prototype, 'drawText');

      // when
      await learningContentPDFPresenter.present(learningContent, 'Mon profil cible', language);

      // then
      const writtenTexts = drawText.args.map(([text]) => text);
      expect(writtenTexts).to.include.members([version, legalMention, `${legalMention} - ${version}`]);
    });
  });
});

async function _writeFile(buffer, outputFilename) {
  // Note: to update the reference pdf, set REWRITE_REFERENCE_FILE to true.
  if (REWRITE_REFERENCE_FILE) {
    await writeFile(`${__dirname}/${outputFilename}`, buffer);
  }
}

function _makePdfLibPredictable() {
  const suffixes = new Map();

  function autoIncrementSuffixByPrefix(prefix, suffixLength) {
    if (suffixLength === void 0) {
      suffixLength = 4;
    }

    const suffix = (suffixes.get(prefix) ?? Math.pow(10, suffixLength)) + 1;
    suffixes.set(prefix, suffix);

    return prefix + '-' + Math.floor(suffix);
  }

  sinon.stub(pdfLibUtils, 'addRandomSuffix').callsFake(autoIncrementSuffixByPrefix);
}

function _buildRichLearningContent() {
  const ref0 = domainBuilder.buildFramework({ id: 'recRef0', name: 'Réf 0 Jambon', areas: [] });
  const ref1 = domainBuilder.buildFramework({ id: 'recRef1', name: 'Réf 1 Fromage', areas: [] });
  _buildRichArea({
    color: 'jaffa',
    framework: ref0,
    areaIndex: '0',
    competenceCount: 5,
    thematicCountPerCompetence: [2, 1, 4, 3, 4],
    tubeCountPerCompetencePerThematic: [[2, 4], [1], [6, 3, 1, 4], [1, 2, 3], [2, 1, 3, 1]],
  });
  _buildRichArea({
    color: 'emerald',
    framework: ref0,
    areaIndex: '1',
    competenceCount: 2,
    thematicCountPerCompetence: [3, 2],
    tubeCountPerCompetencePerThematic: [
      [3, 2, 1],
      [4, 1],
    ],
  });
  _buildRichArea({
    color: 'cerulean',
    framework: ref1,
    areaIndex: '0',
    competenceCount: 1,
    thematicCountPerCompetence: [1],
    tubeCountPerCompetencePerThematic: [[1]],
  });
  _buildRichArea({
    color: 'wild-strawberry',
    framework: ref1,
    areaIndex: '1',
    competenceCount: 1,
    thematicCountPerCompetence: [2],
    tubeCountPerCompetencePerThematic: [[2, 1]],
  });
  _buildRichArea({
    color: 'butterfly-bush',
    framework: ref1,
    areaIndex: '2',
    competenceCount: 1,
    thematicCountPerCompetence: [1],
    tubeCountPerCompetencePerThematic: [[6]],
  });
  _buildRichArea({
    color: 'unknown-color',
    framework: ref0,
    areaIndex: '2',
    competenceCount: 1,
    thematicCountPerCompetence: [2],
    tubeCountPerCompetencePerThematic: [[1, 1]],
  });
  return domainBuilder.buildLearningContent([ref0, ref1]);
}

function _buildPoorLearningContent() {
  const ref0 = domainBuilder.buildFramework({ id: 'recRef0', name: 'Réf 0 Jambon', areas: [] });
  _buildRichArea({
    color: 'jaffa',
    framework: ref0,
    areaIndex: '0',
    competenceCount: 2,
    thematicCountPerCompetence: [2, 1],
    tubeCountPerCompetencePerThematic: [[2, 4], [1]],
  });
  return domainBuilder.buildLearningContent([ref0]);
}

function _buildRichArea({
  color,
  framework,
  areaIndex,
  competenceCount,
  thematicCountPerCompetence,
  tubeCountPerCompetencePerThematic,
}) {
  const superLongText =
    'Un super super super super super super super super super super long texte pour tester comment le {placeholder} va se positionner dans la page';
  const longText = 'Un long texte pour tester comment le {placeholder} va se positionner dans la page';
  const mediumText = 'Un texte de longueur moyenne pour tester {placeholder}';
  const shortText = 'Un texte court - {placeholder}';

  const area = domainBuilder.buildArea({
    id: `recArea_${framework.id.slice(-1)}_${areaIndex}`,
    title: longText.replace('{placeholder}', `Domaine_${framework.id.slice(-1)}_${areaIndex}`),
    color,
    frameworkId: framework.id,
  });
  area.competences = [];
  for (let competenceIndex = 0; competenceIndex < competenceCount; ++competenceIndex) {
    const competence = domainBuilder.buildCompetence({
      id: `recCompetence_${areaIndex}_${competenceIndex}`,
      name: shortText.replace('{placeholder}', `Competence_${areaIndex}_${competenceIndex}`),
      index: `${areaIndex}.${competenceIndex}`,
    });
    competence.thematics = [];
    const thematicCount = thematicCountPerCompetence[competenceIndex];
    for (let thematicIndex = 0; thematicIndex < thematicCount; ++thematicIndex) {
      const thematic = domainBuilder.buildThematic({
        id: `recThematic_0_${competenceIndex}_${thematicIndex}`,
        name: mediumText.replace('{placeholder}', `Thematic_${areaIndex}_${competenceIndex}_${thematicIndex}`),
        competenceId: `recCompetence_${areaIndex}_${competenceIndex}`,
      });
      thematic.tubes = [];
      const tubeCount = tubeCountPerCompetencePerThematic[competenceIndex][thematicIndex];
      for (let tubeIndex = 0; tubeIndex < tubeCount; ++tubeIndex) {
        const tube = domainBuilder.buildTube({
          id: `recTube_${areaIndex}_${competenceIndex}_${thematicIndex}_${tubeIndex}`,
          practicalTitle: mediumText.replace(
            '{placeholder}',
            `Tube_${areaIndex}_${competenceIndex}_${thematicIndex}_${tubeIndex}`,
          ),
          practicalDescription: superLongText.replace(
            '{placeholder}',
            `Tube_${areaIndex}_${competenceIndex}_${thematicIndex}_${tubeIndex}`,
          ),
        });
        thematic.tubes.push(tube);
      }
      competence.thematics.push(thematic);
    }
    area.competences.push(competence);
  }
  framework.areas.push(area);
}
