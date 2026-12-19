# Answer 11: Release and rollout

**Question.** How is the product released? Proposed: built in GitHub Actions, packaged as a Docker image, run with Docker Compose; each change is previewed with a stand-in sign-in provider, then staged against the real provider; no data migration from an earlier system. Is that right?

**Answer.** Yes: GitHub Actions builds and tests, a Docker image is produced, Docker Compose runs it; previews use a stand-in sign-in provider, staging uses Entra ID; the database schema (tables, view, stored procedure) is created by versioned migrations; no data is migrated from another system.

**Answered by.** the autopilot policy (no person read it)

## Facts

- release.pipeline: GitHub Actions
- release.package: Docker image
- release.run: Docker Compose
- release.migration: none from earlier system
