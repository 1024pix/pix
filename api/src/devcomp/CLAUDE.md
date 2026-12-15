# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Purpose

**Devcomp** (Développement de Compétences) manages interactive learning modules and trainings. It covers:

- **Modules** — interactive learning content, delivered through grains and elements, stored in the `learningcontent.modules` PostgreSQL table
- **Passages** — user sessions tracking progress through a module
- **Trainings** — curated resources (modules, external links) tied to target profiles and recommendation triggers
- **Tutorials** — supplementary learning content users can save and rate
- **Recommendations** — trigger-based engine suggesting trainings based on user competency levels

## Commands

From `api/`:

```bash
# Run all devcomp tests
npm run test:api:path -- 'tests/devcomp/unit/**/*test.js'

# Run a specific test file
npm run test:api:path -- tests/devcomp/unit/domain/usecases/get-module_test.js

# Load only DevComp seeds (faster local DB reset)
export SEEDS_CONTEXT=DEVCOMP
npm run db:reset
```

Local dev note: `learningcontent.modules` is not seeded by `db:reset` — run `npm run cache:refresh` to populate module content locally.

## Architecture

### Module content

Modules are stored in the `learningcontent.modules` PostgreSQL table, populated from Pix Editor. They are read through `module-repository.js`, which uses `LearningContentRepository`/`LearningContentRedisRepository` (in-memory or Redis cache depending on the `isLearningContentCacheRedis` toggle). The `version` column serves as the module version; a SHA256 hash is computed as a fallback when absent.

Module content (`sections → grains → components → elements`) is validated by Pix Editor (Joi schema, also exposed as JSON Schema at `GET /api/module-schema/module-json-schema.json`) and kept as plain JSON in the `Module`: the API does not re-type it. For Pix App, `getModuleByShortId` enriches it through `domain/services/module-content-enricher.js` (`isAnswerable`, Pix Assets image metadata, flashcards images without url removed), then highlights glossary words.

### Element types

Elements have no domain class: they stay plain JSON, as published by Pix Editor. They are either **non-answerable** (text, video, audio, image, separator, expand…) or **answerable** (qcm, qcu, qcu-declarative, qcu-discovery, qcm-declarative, qrocm, embed with `isCompletionRequired`, flashcards, qab); the list lives in `module-content-enricher.js`.

Answers verified by the API (qcu, qcm, qrocm, embed) go through `ElementForVerificationFactory` (`infrastructure/factories/element-for-verification-factory.js`), which builds a `*ForAnswerVerification` model (`domain/models/element/`) with an `assess()` method and a `Validator*` class from `domain/models/validator/`.

### Passage lifecycle

1. `createPassage()` — creates a DB row, returns a `Passage` with `id`, `moduleId`, `userId`
2. `verifyAndSaveAnswer()` — delegates to `ElementAnswer` which calls `element.assess()`; saves result
3. `recordPassageEvents()` — stores typed events (`PassageEvent` subclasses) with `sequenceNumber` and `contentHash` (the module version hash)
4. `terminatePassage()` — sets `terminatedAt`

### Training recommendation

`TrainingTrigger` has type `PREREQUISITE` or `GOAL` and a skill threshold. `isFulfilled()` checks knowledge elements against that threshold. `Training.shouldBeObtained()` iterates triggers to determine if a training applies. The recommendation event flow goes through `handleTrainingRecommendation()`.

### Cross-context integration

Devcomp imports external repositories by name (injected via DI) from:

- `prescription` context — campaigns, target profiles
- `shared` context — knowledge elements, skills, tubes
- `identity-access-management` context — users

These are never imported directly; they arrive as injected parameters.

### Domain errors

Defined in `domain/errors.js`: `ModuleDoesNotExistError`, `PassageDoesNotExistError`, `PassageTerminatedError`, `ElementInstantiationError`.

## Key files

| Concern            | Path                                               |
| ------------------ | -------------------------------------------------- |
| Route registration | `routes.js`                                        |
| Usecase DI wiring  | `domain/usecases/index.js`                         |
| Repository exports | `infrastructure/repositories/index.js`             |
| Module repository  | `infrastructure/repositories/module-repository.js` |
| Content enricher   | `domain/services/module-content-enricher.js`       |
| Domain errors      | `domain/errors.js`                                 |
