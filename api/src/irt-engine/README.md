# IRT engine context

`irt-engine` contains the IRT (Item Response Theory) engine used for IRT-based assessments.

## Core entities

- `FlashAssessmentAlgorithm` — orchestrates challenge selection and capacity estimation
- `FlashAssessmentAlgorithmConfiguration` — parameters for the algorithm (max length, rules, capacity defaults…)
- `FlashAssessmentAlgorithmRuleEngine` — applies filtering rules to candidate challenges
- `flash` service — IRT math: capacity estimation, challenge scoring, next-challenge selection
- `pick-challenge-service` — selects the next challenge from IRT-ranked candidates

## Important notes

This context is intentionally free of certification-specific concepts (scope, certification-course,...) so it can be reused by any IRT-based assessment (certification, diagnostic, etc.).
