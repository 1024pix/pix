/**
 * Slack layout used by playwright-slack-report (see slack-reporter-cli-config.json).
 * CIRCLE_WORKFLOW_ID and CIRCLE_BRANCH are provided by CircleCI in every job.
 */
export function generateBuildSummary(summary) {
  const { CIRCLE_WORKFLOW_ID: workflowId, CIRCLE_BRANCH: branch } = process.env;

  const blocks = [
    {
      type: 'header',
      text: plainText(getRunOutcome(summary)),
    },
    {
      type: 'section',
      fields: [
        plainText(`✅ Passed\n${summary.passed}`),
        plainText(`🔴 Failed\n${summary.failed}`),
        plainText(`🟡 Flaky\n${summary.flaky ?? 0}`),
        plainText(`⏭ Skipped\n${summary.skipped}`),
      ],
    },
  ];

  if (branch) {
    blocks.push({ type: 'context', elements: [plainText(`Branch: ${branch}`)] });
  }

  if (workflowId) {
    const workflowUrl = `https://app.circleci.com/workflow/${workflowId}`;
    blocks.push({ type: 'section', text: { type: 'mrkdwn', text: `<${workflowUrl}|View CI build>` } });
  }

  return blocks;
}

// playwright-slack-report looks up the layout function on the default export
export default { generateBuildSummary };

function plainText(text) {
  return { type: 'plain_text', text, emoji: true };
}

function getRunOutcome({ runStatus, runErrors, passed, failed, flaky }) {
  if (runStatus === 'timedout') return '⏱ Run timed out';
  if (runStatus === 'interrupted') return '⏹ Run interrupted';
  if (failed > 0 || runErrors?.length || runStatus === 'failed') return '🔴 Run failed';
  if (flaky) return '🟡 Passed with flaky tests';
  if (passed === 0) return '⚪ No passing tests';
  return '✅ Run passed';
}
