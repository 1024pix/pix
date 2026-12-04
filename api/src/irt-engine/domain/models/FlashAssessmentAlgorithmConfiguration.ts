import { z } from 'zod';

const schema = z.object({
  maximumAssessmentLength: z.number().int().min(0),
  challengesBetweenSameCompetence: z.number().int().min(0),
  limitToOneQuestionPerTube: z.boolean(),
  enablePassageByAllCompetences: z.boolean(),
  variationPercent: z.number().min(0).max(1),
  defaultCandidateCapacity: z.number(),
  defaultProbabilityToPickChallenge: z.number().min(0).max(100),
});

type FlashAssessmentAlgorithmConfigurationProps = z.infer<typeof schema>;

export class FlashAssessmentAlgorithmConfiguration {
  maximumAssessmentLength: number;
  challengesBetweenSameCompetence: number;
  limitToOneQuestionPerTube: boolean;
  enablePassageByAllCompetences: boolean;
  variationPercent: number;
  defaultCandidateCapacity: number;
  defaultProbabilityToPickChallenge: number;

  constructor(props: FlashAssessmentAlgorithmConfigurationProps) {
    const parsed = schema.parse(props);
    this.maximumAssessmentLength = parsed.maximumAssessmentLength;
    this.challengesBetweenSameCompetence = parsed.challengesBetweenSameCompetence;
    this.limitToOneQuestionPerTube = parsed.limitToOneQuestionPerTube;
    this.enablePassageByAllCompetences = parsed.enablePassageByAllCompetences;
    this.variationPercent = parsed.variationPercent;
    this.defaultCandidateCapacity = parsed.defaultCandidateCapacity;
    this.defaultProbabilityToPickChallenge = parsed.defaultProbabilityToPickChallenge;
  }
}
