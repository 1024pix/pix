import { expect } from 'chai';

import { Module } from '../../../../../../src/devcomp/domain/models/module/Module.js';
import { moduleSerializer } from '../../../../../../src/devcomp/infrastructure/serializers/jsonapi/module-serializer.js';

describe('Unit | DevComp | Infrastructure | Serializers | Jsonapi | ModuleSerializer', function () {
  describe('#serialize', function () {
    it('should serialize with redirectionUrl', function () {
      // given
      const id = 'id';
      const shortId = 'glzovn7d';
      const slug = 'bien-ecrire-son-adresse-mail';
      const title = 'Bien écrire son adresse mail';
      const redirectionUrl = 'https://app.pix.fr/parcours/COMBINIX1';
      const isBeta = true;
      const version = Symbol('version');
      const visibility = Symbol('visibility');
      const details = {
        image: 'https://assets.pix.org/modules/bien-ecrire-son-adresse-mail-details.svg',
        description:
          'Apprendre à rédiger correctement une adresse e-mail pour assurer une meilleure communication et éviter les erreurs courantes.',
        duration: 12,
        level: 'novice',
        objectives: [
          'Écrire une adresse mail correctement, en évitant les erreurs courantes',
          'Connaître les parties d’une adresse mail et les identifier sur des exemples',
          'Comprendre les fonctions des parties d’une adresse mail',
        ],
      };
      const moduleFromDomain = new Module({
        id,
        shortId,
        details,
        slug,
        title,
        sections: [],
        isBeta,
        version,
        visibility,
        glossary: [],
      });
      moduleFromDomain.setRedirectionUrl(redirectionUrl);
      const expectedJson = {
        data: {
          type: 'modules',
          id,
          attributes: {
            'redirection-url': redirectionUrl,
            'short-id': shortId,
            slug,
            title,
            'is-beta': isBeta,
            details,
            version,
            glossary: [],
          },
          relationships: {
            sections: {
              data: [],
            },
          },
        },
      };

      // when
      const json = moduleSerializer.serialize(moduleFromDomain);

      // then
      expect(json).to.deep.equal(expectedJson);
    });

    it('should serialize with empty sections list', function () {
      // given
      const id = 'id';
      const shortId = 'glzovn7d';
      const slug = 'bien-ecrire-son-adresse-mail';
      const title = 'Bien écrire son adresse mail';
      const isBeta = true;
      const version = Symbol('version');
      const visibility = Symbol('visibility');
      const details = {
        image: 'https://assets.pix.org/modules/bien-ecrire-son-adresse-mail-details.svg',
        description:
          'Apprendre à rédiger correctement une adresse e-mail pour assurer une meilleure communication et éviter les erreurs courantes.',
        duration: 12,
        level: 'novice',
        objectives: [
          'Écrire une adresse mail correctement, en évitant les erreurs courantes',
          'Connaître les parties d’une adresse mail et les identifier sur des exemples',
          'Comprendre les fonctions des parties d’une adresse mail',
        ],
      };
      const moduleFromDomain = new Module({
        id,
        shortId,
        details,
        slug,
        title,
        sections: [],
        isBeta,
        version,
        visibility,
        glossary: [],
      });
      const expectedJson = {
        data: {
          type: 'modules',
          id,
          attributes: {
            'short-id': shortId,
            slug,
            title,
            'is-beta': isBeta,
            details,
            version,
            glossary: [],
          },
          relationships: {
            sections: {
              data: [],
            },
          },
        },
      };

      // when
      const json = moduleSerializer.serialize(moduleFromDomain);

      // then
      expect(json).to.deep.equal(expectedJson);
    });

    it('should serialize with empty grains list', function () {
      // given
      const id = 'id';
      const shortId = 'glzovn7d';
      const slug = 'bien-ecrire-son-adresse-mail';
      const title = 'Bien écrire son adresse mail';
      const isBeta = true;
      const version = Symbol('version');
      const visibility = Symbol('visibility');
      const details = {
        image: 'https://assets.pix.org/modules/bien-ecrire-son-adresse-mail-details.svg',
        description:
          'Apprendre à rédiger correctement une adresse e-mail pour assurer une meilleure communication et éviter les erreurs courantes.',
        duration: 12,
        level: 'novice',
        objectives: [
          'Écrire une adresse mail correctement, en évitant les erreurs courantes',
          'Connaître les parties d’une adresse mail et les identifier sur des exemples',
          'Comprendre les fonctions des parties d’une adresse mail',
        ],
      };
      const moduleFromDomain = new Module({
        id,
        shortId,
        details,
        slug,
        title,
        sections: [{ id: 'section1', type: 'none', grains: [] }],
        isBeta,
        version,
        visibility,
        glossary: [],
      });
      const expectedJson = {
        data: {
          type: 'modules',
          id,
          attributes: {
            'short-id': shortId,
            slug,
            title,
            'is-beta': isBeta,
            details,
            version,
            glossary: [],
          },
          relationships: {
            sections: {
              data: [
                {
                  id: 'section1',
                  type: 'sections',
                },
              ],
            },
          },
        },
        included: [
          {
            attributes: {
              grains: [],
              type: 'none',
            },
            id: 'section1',
            type: 'sections',
          },
        ],
      };

      // when
      const json = moduleSerializer.serialize(moduleFromDomain);

      // then
      expect(json).to.deep.equal(expectedJson);
    });

    it('should serialize with grains list of components', function () {
      // given
      const id = 'id';
      const shortId = 'glzovn7d';
      const slug = 'bien-ecrire-son-adresse-mail';
      const title = 'Bien écrire son adresse mail';
      const isBeta = true;
      const version = Symbol('version');
      const visibility = Symbol('visibility');
      const details = {
        image: 'https://assets.pix.org/modules/bien-ecrire-son-adresse-mail-details.svg',
        description:
          'Apprendre à rédiger correctement une adresse e-mail pour assurer une meilleure communication et éviter les erreurs courantes.',
        duration: 12,
        level: 'novice',
        objectives: [
          'Écrire une adresse mail correctement, en évitant les erreurs courantes',
          'Connaître les parties d’une adresse mail et les identifier sur des exemples',
          'Comprendre les fonctions des parties d’une adresse mail',
        ],
      };
      const glossary = [
        {
          words: ['Adresse mail'],
          definition:
            "Message envoyé et reçu sous forme numérique par l'intermédiaire d'un réseau informatique, tel qu'Internet",
        },
      ];

      const components = [
        {
          type: 'stepper',
          instruction: '',
          steps: [{ elements: [{ id: '100', type: 'qrocm', isAnswerable: true, proposals: [{ type: 'text' }] }] }],
        },
        { type: 'element', element: { id: '1', type: 'text', isAnswerable: false, content: 'toto', tag: ' ' } },
        {
          type: 'element',
          element: {
            id: '2',
            type: 'qcu',
            isAnswerable: true,
            instruction: 'hello',
            proposals: [{ id: '1', content: 'toto', feedback: { diagnosis: 'Bonne réponse !' } }],
            solution: '1',
          },
        },
        {
          type: 'element',
          element: {
            id: '3',
            type: 'image',
            isAnswerable: false,
            url: 'https://assets.pix.org/modules/placeholder-details.svg',
            alt: 'alt',
            infos: { width: 400, height: 200 },
          },
        },
      ];

      const moduleFromDomain = new Module({
        id,
        shortId,
        slug,
        title,
        isBeta,
        version,
        details,
        visibility,
        sections: [
          {
            id: 'section1',
            type: 'none',
            grains: [
              {
                id: '1',
                title: 'Grain 1',
                type: 'activity',
                components,
              },
            ],
          },
        ],
        glossary,
      });

      // when
      const json = moduleSerializer.serialize(moduleFromDomain);

      // then
      const expectedJson = {
        data: {
          attributes: {
            'short-id': shortId,
            slug,
            title: 'Bien écrire son adresse mail',
            'is-beta': isBeta,
            version,
            details,
            glossary,
          },
          id: 'id',
          relationships: {
            sections: {
              data: [
                {
                  id: 'section1',
                  type: 'sections',
                },
              ],
            },
          },
          type: 'modules',
        },
        included: [
          {
            attributes: {
              type: 'none',
              grains: [
                {
                  id: '1',
                  title: 'Grain 1',
                  components,
                  type: 'activity',
                },
              ],
            },
            id: 'section1',
            type: 'sections',
          },
        ],
      };
      expect(json).to.deep.equal(expectedJson);
    });
  });
});

