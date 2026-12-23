# Certification context

`certification` is a context used to XXX.

## Core entities

XXX

## Important notes

XXX

## Known debt

- `results/infrastructure/repositories/result-recipient-repository.ts` (`findCleaReferersBySession`) reads `certification-center-memberships` and `users` directly. These tables belong to another team (`src/team`): the read should go through an internal API exposed by `team`.
