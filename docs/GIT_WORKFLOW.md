# Git Collaboration Workflow

```mermaid
flowchart LR
  M["feature/* (10 Member Branches)"] -->|"Pull Request + CI Pass"| D["develop (Integration Branch)"]
  D -->|"Integration Tested PR"| MAIN["main (Release / Demo Branch)"]
```

## Non-Negotiable Rules
- Never push directly to `main` or `develop` (enforced by `COMMIT.bat`).
- Never use `git push --force`, `git reset --hard`, or blind `git add .`.
- Shared integration files (`package.json`, `prisma/schema.prisma`, `packages/shared/`, `apps/frontend/src/app/`, `apps/backend/src/app.ts`) are coordinated through the Team Lead (`feature/core`).
- Every commit is created under the individual student's real local Git identity (`git config user.name` & `user.email`).
