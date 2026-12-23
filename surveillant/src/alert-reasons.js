// Same order as the E1 to E12 codes used in Pix Certif
const REASONS = [
  { value: 'IMAGE_NOT_DISPLAYING', label: "L'image ne s'affiche pas", requires: 'hasImage' },
  { value: 'EMBED_NOT_WORKING', label: "Le simulateur/l'application ne s'affiche pas", requires: 'hasEmbed' },
  {
    value: 'FILE_NOT_OPENING',
    label: "Le fichier à télécharger ne se télécharge pas ou ne s'ouvre pas",
    requires: 'hasAttachment',
  },
  { value: 'WEBSITE_UNAVAILABLE', label: 'Le site à visiter est indisponible/en maintenance/inaccessible' },
  {
    value: 'WEBSITE_BLOCKED',
    label: "Le site est bloqué par les restrictions réseau de l'établissement (réseaux sociaux par ex.)",
  },
  {
    value: 'EXTRA_TIME_EXCEEDED',
    label: "Le candidat bénéficie d'un temps majoré et n'a pas pu répondre à la question dans le temps imparti",
  },
  { value: 'SOFTWARE_NOT_WORKING', label: "Le logiciel installé sur l'ordinateur n'a pas fonctionné" },
  {
    value: 'UNINTENTIONAL_FOCUS_OUT',
    label: 'Le candidat a été contraint de cliquer en dehors du cadre autorisé pour une question en mode focus',
    requires: 'isFocus',
  },
  {
    value: 'SKIP_ON_OOPS',
    label: 'Un problème technique lié à la plateforme Pix a empêché le candidat de répondre à la question',
  },
  { value: 'ACCESSIBILITY_ISSUE', label: "Problème avec l'accessibilité de la question (ex : daltonisme)" },
];

/** The reasons that make sense for the question the candidate is on */
export function getAlertReasons(challengeLiveAlert) {
  return REASONS.filter(({ requires }) => !requires || challengeLiveAlert[requires]);
}
