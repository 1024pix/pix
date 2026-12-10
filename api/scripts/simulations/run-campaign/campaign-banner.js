import { buildCampaignKey, CAMPAIGN_SCRIPT } from '../shared/campaigns.js';

const LABEL_WIDTH = 10;

function toLine(label, text) {
  return `${label.padEnd(LABEL_WIDTH)}${text}`;
}

// the command split on two lines, so that the campaign UUID stands alone and is easy to copy
function toCommandLines(campaignId) {
  return [`node ${CAMPAIGN_SCRIPT} \\`, `  --campaignId ${campaignId}`];
}

/**
 * Text framed by a box, as wide as its longest line.
 * @param {string[]} lines
 * @returns {string}
 */
export function renderBanner(lines) {
  const width = Math.max(...lines.map((line) => [...line].length));
  const border = '═'.repeat(width + 4);
  return [
    `╔${border}╗`,
    ...lines.map((line) => `║  ${line}${' '.repeat(width - [...line].length)}  ║`),
    `╚${border}╝`,
  ].join('\n');
}

/**
 * Lines shown before a step runs: campaign UUID, its file, and the step chosen.
 * @param {{ campaign: object, nextStep: object, dryRun?: boolean }} params
 * @returns {string[]}
 */
export function describeCampaignStart({ campaign, nextStep, dryRun = false }) {
  const stepLabel = nextStep.run === null ? 'Rien à lancer' : dryRun ? 'À lancer' : 'Étape';
  return [
    toLine('CAMPAGNE', campaign.campaignId),
    toLine('Fichier', buildCampaignKey(campaign)),
    toLine(stepLabel, nextStep.step === null ? nextStep.description : `${nextStep.step} : ${nextStep.description}`),
    ...(dryRun && nextStep.run !== null ? toCommandLines(campaign.campaignId) : []),
  ];
}

/**
 * Lines shown after a step ran, failed or not: the run and its status, then the next step and its command.
 * @param {{ campaign: object }} params - campaign read again after the step
 * @returns {string[]}
 */
export function describeCampaignEnd({ campaign }) {
  const lastStep = campaign.steps.at(-1);
  const { nextStep } = campaign;
  return [
    toLine('CAMPAGNE', campaign.campaignId),
    ...(lastStep ? [`${lastStep.step} ${lastStep.runId} : ${lastStep.status}`] : []),
    toLine('Suivante', nextStep.step === null ? nextStep.description : `${nextStep.step} : ${nextStep.description}`),
    ...(nextStep.command === null ? [] : toCommandLines(campaign.campaignId)),
  ];
}
