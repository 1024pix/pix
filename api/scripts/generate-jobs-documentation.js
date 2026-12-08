/**
 * Generates `JOBS.md`, the list of the pg-boss jobs of the API, from the job controllers
 * declared in `jobs.js`, one section per bounded context and one sub-section per job. The code is the only
 * source of truth: the file is not versioned, it is regenerated and published whenever the jobs change.
 *
 * Usage: `npm run doc:jobs`
 *
 * Only settings that do not depend on the environment are rendered: cron expressions and
 * feature toggles come from the configuration, so the file would differ between machines.
 */
import * as url from 'node:url';

import { jobControllersByContext } from '../jobs.js';
import { JobController } from '../src/shared/application/jobs/job-controller.js';
import { releaseInfrastructure } from '../src/shared/infrastructure/release-infrastructure.js';

const Trigger = {
  CRON: '⏰ Planifié',
  EVENT: '📣 Événement',
  ON_DEMAND: '📥 À la demande',
};

const describeTrigger = (job) => {
  // JobScheduleController always sets jobCron, possibly to an empty value
  if ('jobCron' in job) return Trigger.CRON;
  if (job.eventName) return `${Trigger.EVENT} \`${job.eventName}\``;

  return Trigger.ON_DEMAND;
};

// True when the controller, or a class it extends, redefines the `isJobEnabled` getter of JobController.
// The getter is not called: its value depends on the environment, only its existence is a fact about the job.
const isToggledByConfiguration = (ControllerClass) => {
  let Class = ControllerClass;
  while (Class !== JobController) {
    if (Object.hasOwn(Class.prototype, 'isJobEnabled')) return true;
    Class = Object.getPrototypeOf(Class);
  }

  return false;
};

const describeIdempotency = (job) =>
  job.isIdempotent ? '✅ Idempotent.' : `⚠️ Non idempotent : ${job.idempotencyDebt}`;

const describeSettings = (job, ControllerClass) => {
  const settings = [`👥 équipe \`${job.team}\``, describeTrigger(job), `⚙️ groupe \`${job.jobGroup}\``];
  if (isToggledByConfiguration(ControllerClass)) settings.push('🎚️ activable par configuration');
  if (job.isDeadLetterQueueEnabled) settings.push('🪦 dead letter queue');
  settings.push(`⏳ expiration ${job.expireIn / 3600} h`);

  return settings.join(' · ');
};

const renderJob = (ControllerClass) => {
  const job = new ControllerClass();

  return [
    `### ${job.jobName}`,
    '',
    job.description,
    '',
    describeSettings(job, ControllerClass),
    '',
    describeIdempotency(job),
  ].join('\n');
};

const describeTeamJob = (job) =>
  job.isIdempotent ? `- ✅ \`${job.jobName}\`` : `- ⚠️ \`${job.jobName}\` : ${job.idempotencyDebt}`;

// One line per team owning at least one job, so that each team sees how many of its jobs are not idempotent,
// then one sub-section per team listing its jobs, wherever they are in the bounded contexts
const renderIdempotencyByTeam = (jobControllersByContext) => {
  const jobs = Object.values(jobControllersByContext)
    .flat()
    .map((ControllerClass) => new ControllerClass());
  const teams = [...new Set(jobs.map((job) => job.team))].toSorted();
  const jobsByTeam = teams.map((team) => [team, jobs.filter((job) => job.team === team)]);
  const rows = jobsByTeam.map(([team, teamJobs]) => {
    const idempotentCount = teamJobs.filter((job) => job.isIdempotent).length;

    return `| \`${team}\` | ${teamJobs.length} | ${idempotentCount} | ${teamJobs.length - idempotentCount} |`;
  });
  const table = [
    '## Idempotence par équipe',
    '',
    '| 👥 Équipe | Jobs | ✅ Idempotents | ⚠️ Non idempotents |',
    '| --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
  const teamSections = jobsByTeam.map(([team, teamJobs]) =>
    [`### 👥 ${team}`, '', ...teamJobs.map(describeTeamJob)].join('\n'),
  );

  return [table, ...teamSections].join('\n\n');
};

const renderContext = (context, controllerClasses) =>
  [`## ${context}`, ...controllerClasses.map(renderJob)].join('\n\n');

export function renderJobsDocumentation(jobControllersByContext) {
  const header = [
    '# Jobs de l’API',
    '',
    'Ce fichier est généré à partir du code par `npm run doc:jobs`. Il n’est pas versionné : il est régénéré, puis publié, à chaque changement de job.',
    '',
    'Déclenchement :',
    '',
    `- **${Trigger.CRON}** : lancé par un cron, dont l’expression est configurée par environnement.`,
    `- **${Trigger.EVENT}** : abonné à un événement publié par l’API ; chaque abonné reçoit sa propre copie de l’événement.`,
    `- **${Trigger.ON_DEMAND}** : déposé dans sa file par un use case de l’API.`,
    '',
    'Sous la description de chaque job, une ligne rappelle son équipe, son déclenchement et ses réglages :',
    '',
    '- **👥 Équipe** : équipe responsable du job.',
    '- **⚙️ Groupe** : groupe de jobs dont le worker exécute la file (`default` pour le worker de l’API, `maddo` pour celui de Maddo).',
    '- **🎚️ Activable par configuration** : le job peut être désactivé sur un environnement par sa configuration.',
    '- **🪦 Dead letter queue** : un job qui échoue définitivement est conservé dans une file spéciale.',
    '- **⏳ Expiration** : durée au-delà de laquelle une exécution en cours est considérée comme expirée par pg-boss.',
    '',
    'Une dernière ligne indique si le job est **idempotent** :',
    '',
    '- **✅ Idempotent** : relancer le job après une exécution réussie, avec les mêmes données, ne change rien d’observable par un utilisateur, un autre job ou un système externe.',
    '- **⚠️ Non idempotent** : une seconde exécution change quelque chose (second email, second appel à un tiers, résultat différent, échec du job). La ligne précise quoi.',
    '',
    'pg-boss peut exécuter un même job plusieurs fois : nouvelle tentative après une erreur, déploiement, job déposé deux fois.',
    '',
    'Ce statut est déclaré par l’équipe responsable du job. Les réécritures techniques (date de mise à jour, ligne remplacée par une identique) ne comptent pas. Les exécutions concurrentes et la reprise après un échec en cours d’exécution ne sont pas couvertes.',
  ].join('\n');

  const contexts = Object.entries(jobControllersByContext).map(([context, controllerClasses]) =>
    renderContext(context, controllerClasses),
  );

  return [header, ...contexts, renderIdempotencyByTeam(jobControllersByContext)].join('\n\n') + '\n';
}

const isLaunchedFromCommandLine = process.argv[1] === url.fileURLToPath(import.meta.url);

if (isLaunchedFromCommandLine) {
  process.stdout.write(renderJobsDocumentation(jobControllersByContext));
  // Importing the job controllers opens connections (Redis), which would keep the process alive
  await releaseInfrastructure();
}
