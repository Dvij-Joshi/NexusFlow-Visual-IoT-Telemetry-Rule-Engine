# Project instructions for agents

Read `context.md` at the repository root before starting work and before any Git pull. These instructions apply throughout this repository.

## Model delegation

- GPT-6.2 Astra with medium reasoning leads each task, handles complex work, and owns final review and verification.
- Delegate simple, scoped work to GPT-6.2 Sol with medium reasoning when appropriate. Give each subagent an independent assignment so work can proceed in parallel without overlapping edits.

## Before pulling

1. Read the current `context.md` and inspect `git status --short` and the current branch.
2. Check for local changes to `context.md` and the files involved in your task. Preserve existing work.
3. Fetch the intended remote branch when network access is available. Compare its `context.md` and commit history with the local version before pulling. For example, after confirming the actual remote and branch, use `git diff HEAD origin/<branch> -- context.md` and `git log --oneline HEAD..origin/<branch>`.
4. Read relevant incoming changes and identify overlapping work. Resolve local work safely before integrating. Ask the user when resolving a conflict requires a product decision or risks losing their work.
5. After pulling, read the updated `context.md` again and check that it describes the integrated code. Reconcile documentation conflicts with both sets of changes.

## Before committing and pushing

1. Review the diff and run checks appropriate to the changed behavior.
2. Update `context.md` with what you changed, why, affected files, verification results, and any remaining issues. Update the relevant architecture, setup, or behavior sections as needed.
3. Include the `context.md` update in the same commit as the changes it describes. For a series of commits, keep it accurate at each relevant commit. Documentation-only changes also need a brief change record.
4. Stage only the intended files. Inspect the staged diff and ensure credentials, generated output, and unrelated existing work are excluded unless explicitly part of the task.
5. Before pushing, read `context.md` once more and confirm it covers every commit being pushed. If documentation is missing, add a follow-up documentation commit before pushing. Verify the destination remote and branch and use the user's existing push authorization.
6. Report which checks actually passed and any checks that could not run. Record failures and blockers honestly.

These are agent workflow instructions. Git does not automatically enforce them. Do not install hooks or change Git configuration unless requested.

## Maintaining context

- Keep `context.md` concise enough to read at task start and detailed enough for another contributor to continue the work.
- Describe current code behavior using repository evidence. Mark plans and unverified behavior explicitly.
- Never write passwords, tokens, session cookies, connection credentials, or private account details into documentation.
- Preserve unrelated local changes and existing user work.
