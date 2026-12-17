import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer } = jsonapiSerializer;

const attributes = [
  'firstName',
  'middleName',
  'thirdName',
  'lastName',
  'birthdate',
  'nationalStudentId',
  'status',
  'pixScore',
  'verificationCode',
  'date',
  'deliveredAt',
  'competenceResults',
  'certificationCenter',
];

export function serialize({ certifications, competences }) {
  const referential = competences.map((competence) => ({
    id: competence.code,
    name: competence.name,
    area: { id: competence.area.code, name: competence.area.name },
  }));

  return new Serializer('certificationsResults', {
    attributes: ['certifications', 'competences'],
    certifications: {
      attributes: [...attributes],
      competenceResults: {
        attributes: ['competence-id', 'level'],
      },
    },
    competences: {
      ref: 'id',
      attributes: ['name', 'area'],
      area: {
        ref: 'id',
        attributes: ['name'],
      },
    },
  }).serialize({ certifications, competences: referential });
}
