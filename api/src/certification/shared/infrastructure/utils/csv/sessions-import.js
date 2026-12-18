const headers = {
  sessionId: 'Numéro de session préexistante',
  address: '* Nom du site',
  room: '* Nom de la salle',
  date: '* Date de début (format: JJ/MM/AAAA)',
  time: '* Heure de début (heure locale format: HH:MM)',
  examiner: '* Surveillant(s)',
  description: 'Observations (optionnel)',
  lastName: '* Nom de naissance',
  firstName: '* Prénom',
  birthdate: '* Date de naissance (format: JJ/MM/AAAA)',
  sex: '* Sexe (M ou F)',
  birthINSEECode: 'Code INSEE de la commune de naissance',
  birthPostalCode: 'Code postal de la commune de naissance',
  birthCity: 'Nom de la commune de naissance',
  birthCountry: '* Pays de naissance',
  resultRecipientEmail: 'E-mail du destinataire des résultats (formateur, enseignant…)',
  externalId: 'Identifiant externe',
  extraTimePercentage: 'Temps majoré ? (exemple format: 33%)',
  billingMode: '* Tarification part Pix (Gratuite, Prépayée ou Payante)',
  prepaymentCode: 'Code de prépaiement (si Tarification part Pix Prépayée)',
};

const emptySession = {
  sessionId: '',
  address: '',
  room: '',
  date: '',
  time: '',
  examiner: '',
  description: '',
  lastName: '',
  firstName: '',
  birthdate: '',
  sex: '',
  birthINSEECode: '',
  birthPostalCode: '',
  birthCity: '',
  birthCountry: '',
  resultRecipientEmail: '',
  externalId: '',
  extraTimePercentage: '',
  billingMode: '',
  prepaymentCode: '',
  candidates: [],
};

const COMPLEMENTARY_CERTIFICATION_SUFFIX = "('oui' ou laisser vide)";

// Column kept in the template, right after the results recipient email, but neither required nor read on import.
const CONVOCATION_EMAIL_HEADER = 'E-mail de convocation';

export { COMPLEMENTARY_CERTIFICATION_SUFFIX, CONVOCATION_EMAIL_HEADER, emptySession, headers };
