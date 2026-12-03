# Git Conflict Recovery Guide

When `COMMIT.bat` or `SYNC.bat` detects a merge conflict, it stops immediately without pushing and preserves all your local files.

## Step-by-Step Recovery
1. Inspect conflicted files: `git status`
2. Open each marked file in VS Code and resolve `<<<<<<<`, `=======`, `>>>>>>>` blocks cleanly (do not discard another teammate's code).
3. Run `npm run lint && npm run typecheck && npm test` to verify everything compiles and passes.
4. Mark resolved files and finish the merge:
   ```bash
   git add <resolved-file>
   git commit --no-edit
   ```
5. Re-run `COMMIT.bat` or push your assigned feature branch (`git push origin <your-feature-branch>`).
6. If you want to cancel the merge and return to your pre-merge commit safely: `git merge --abort`.
