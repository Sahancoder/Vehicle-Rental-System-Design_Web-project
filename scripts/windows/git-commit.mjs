import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

function git(args, allowFail = false, cwd = rootDir) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (err) {
    if (allowFail) return null;
    throw new Error(err.stderr?.toString()?.trim() || err.message);
  }
}

function matchesPrefix(filePath, pattern) {
  const norm = filePath.replace(/\\/g, '/');
  if (pattern.endsWith('/')) return norm.startsWith(pattern);
  if (pattern.startsWith('*.')) return norm.endsWith(pattern.slice(1));
  if (pattern.endsWith('*')) return norm.startsWith(pattern.slice(0, -1));
  return norm === pattern || norm.startsWith(`${pattern}/`);
}

function isRestrictedFile(filePath, restrictedPatterns) {
  const norm = filePath.replace(/\\/g, '/');
  const base = path.basename(norm);
  if (base === '.env.example') return false;
  for (const pat of restrictedPatterns) {
    if (pat === '.env' && base === '.env') return true;
    if (pat === '.env.*' && base.startsWith('.env.')) return true;
    if (matchesPrefix(norm, pat) || matchesPrefix(base, pat)) return true;
  }
  return false;
}

function hasMergeOrRebaseInProgress(cwd) {
  const gitDir = git(['rev-parse', '--git-dir'], true, cwd);
  if (!gitDir) return false;
  const full = path.isAbsolute(gitDir) ? gitDir : path.join(cwd, gitDir);
  return (
    fs.existsSync(path.join(full, 'MERGE_HEAD')) ||
    fs.existsSync(path.join(full, 'REBASE_HEAD')) ||
    fs.existsSync(path.join(full, 'rebase-merge')) ||
    fs.existsSync(path.join(full, 'rebase-apply'))
  );
}

async function main() {
  const cwd = process.env.DRIVEGO_GIT_CWD || rootDir;
  const skipChecks = process.argv.includes('--skip-checks');
  const autoMessageArg = process.argv.find((a) => a.startsWith('--message='));
  const autoConfirm = process.argv.includes('--yes');
  const autoDecline = process.argv.includes('--no');

  const teamConfig = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'config', 'team.json'), 'utf8'),
  );

  // 1. Detect Git repository
  if (git(['rev-parse', '--is-inside-work-tree'], true, cwd) !== 'true') {
    console.error('[ERROR] Not inside a Git repository.');
    process.exit(1);
  }

  // 2. Check unresolved conflicts or unfinished merge/rebase
  if (hasMergeOrRebaseInProgress(cwd)) {
    console.error('[ERROR] Unfinished Git merge or rebase detected!');
    console.error('Resolve conflicts manually (see docs/CONFLICT_RECOVERY.md) before committing.');
    process.exit(1);
  }
  const unmerged = git(['diff', '--name-only', '--diff-filter=U'], true, cwd);
  if (unmerged) {
    console.error('[ERROR] Unresolved Git merge conflicts detected in:\n' + unmerged);
    process.exit(1);
  }

  // 3. Determine current branch
  const currentBranch = git(['rev-parse', '--abbrev-ref', 'HEAD'], false, cwd);
  if (teamConfig.protectedBranches.includes(currentBranch)) {
    console.error(
      `[ERROR] Direct commits on protected branch "${currentBranch}" are blocked by DriveGo workflow.`,
    );
    console.error('Switch to your assigned feature branch using your member BAT file first.');
    process.exit(1);
  }

  // 4. Verify selected member module
  const memberFile = path.join(cwd, '.local', 'member.json');
  if (!fs.existsSync(memberFile)) {
    console.error('[ERROR] No team module selected yet.');
    console.error('Run your member setup script in scripts/members/ first.');
    process.exit(1);
  }
  const selected = JSON.parse(fs.readFileSync(memberFile, 'utf8'));
  const member = teamConfig.members.find((m) => m.id === selected.id);
  if (!member) {
    console.error('[ERROR] Selected member configuration is invalid.');
    process.exit(1);
  }
  if (currentBranch !== member.branch) {
    console.error(
      `[ERROR] Branch mismatch! Current branch is "${currentBranch}", but selected module "${member.module}" requires "${member.branch}".`,
    );
    process.exit(1);
  }

  // 5. Validate configured Git author
  const authorName = git(['config', 'user.name'], true, cwd);
  const authorEmail = git(['config', 'user.email'], true, cwd);
  if (!authorName || !authorEmail) {
    console.error('[ERROR] Git author identity (user.name and user.email) is not configured.');
    console.error('Configure your own identity manually with:');
    console.error('  git config user.name "Your Name"');
    console.error('  git config user.email "your.email@example.com"');
    process.exit(1);
  }
  console.log(`[INFO] Branch : ${currentBranch} (${member.name} - ${member.module})`);
  console.log(`[INFO] Author : ${authorName} <${authorEmail}>`);

  // 6. Fetch remote references if origin exists
  const remotes = git(['remote'], true, cwd) || '';
  const hasOrigin = remotes.split(/\r?\n/).includes('origin');
  if (hasOrigin) {
    console.log('[INFO] Fetching latest remote references...');
    git(['fetch', 'origin'], true, cwd);
  }

  // 7. Inspect modified & untracked files (always expand untracked directories via -uall)
  const statusOutput = execFileSync('git', ['status', '--porcelain', '-uall'], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trimEnd();
  if (!statusOutput) {
    console.log('[INFO] Working tree is clean. Nothing to commit.');
    process.exit(0);
  }

  const changedFiles = statusOutput
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.slice(3).trim().replace(/^"(.*)"$/, '$1'));

  console.log('\nDetected changed/untracked files:');
  for (const f of changedFiles) {
    console.log(`  - ${f}`);
  }

  // 8. Check restricted / secret files
  const restricted = changedFiles.filter((f) => isRestrictedFile(f, teamConfig.restrictedPatterns));
  if (restricted.length > 0) {
    console.error('\n[ERROR] Restricted or secret files detected! Commit blocked:');
    for (const r of restricted) console.error(`  ! ${r}`);
    console.error('Remove or gitignore these files before committing.');
    process.exit(1);
  }

  // 9. Validate module ownership & shared integration files
  const sharedTouched = [];
  const outsideModule = [];
  for (const f of changedFiles) {
    const allowed = member.allowedPaths.some((p) => matchesPrefix(f, p));
    const isShared = teamConfig.sharedIntegrationPaths.some((p) => matchesPrefix(f, p));
    if (isShared && member.id !== '01') {
      sharedTouched.push(f);
    } else if (!allowed && member.id !== '01') {
      outsideModule.push(f);
    }
  }

  if (sharedTouched.length > 0) {
    console.error('\n[ERROR] Shared integration files were modified outside the Team Lead workflow:');
    for (const s of sharedTouched) console.error(`  ! ${s}`);
    console.error('Coordinate shared file updates with the Team Lead (feature/core).');
    process.exit(1);
  }

  if (outsideModule.length > 0) {
    console.error(`\n[ERROR] Files outside your assigned module (${member.module}) were modified:`);
    for (const o of outsideModule) console.error(`  ! ${o}`);
    console.error('Allowed paths:', member.allowedPaths.join(', '));
    process.exit(1);
  }

  // 10. Run validation checks
  if (!skipChecks) {
    console.log('\n[INFO] Running lint & typecheck validation...');
    const lintRes = spawnSync('cmd.exe', ['/c', 'npm', 'run', 'lint'], {
      cwd: rootDir,
      stdio: 'inherit',
    });
    if (lintRes.status !== 0) {
      console.error('[ERROR] ESLint failed. Fix lint issues before committing.');
      process.exit(1);
    }
    const typeRes = spawnSync('cmd.exe', ['/c', 'npm', 'run', 'typecheck'], {
      cwd: rootDir,
      stdio: 'inherit',
    });
    if (typeRes.status !== 0) {
      console.error('[ERROR] TypeScript check failed. Fix type errors before committing.');
      process.exit(1);
    }
  }

  // 11. Ask for commit message & confirmation
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let commitMessage = autoMessageArg ? autoMessageArg.slice('--message='.length).trim() : '';
  if (!commitMessage) {
    commitMessage = (await rl.question('\nEnter a meaningful commit message: ')).trim();
  }
  if (commitMessage.length < 5) {
    rl.close();
    console.error('[ERROR] Commit message must be at least 5 characters.');
    process.exit(1);
  }

  console.log('\nFiles to be staged and committed:');
  for (const f of changedFiles) console.log(`  + ${f}`);

  let answer = '';
  if (autoDecline) {
    answer = 'N';
  } else if (autoConfirm) {
    answer = 'Y';
  } else {
    answer = (await rl.question('\nDo you want to commit and push these changes? [Y/N] '))
      .trim()
      .toUpperCase();
  }
  rl.close();

  if (answer !== 'Y') {
    console.log('[CANCELLED] Commit and push aborted. All working files have been preserved.');
    process.exit(0);
  }

  // 12. Stage ONLY approved files explicitly
  git(['add', '--', ...changedFiles], false, cwd);
  git(['commit', '-m', commitMessage], false, cwd);
  const commitHash = git(['rev-parse', '--short', 'HEAD'], false, cwd);
  console.log(`[OK] Created commit ${commitHash} on ${currentBranch}`);

  // 13. Synchronize with remote & develop safely
  if (hasOrigin) {
    git(['fetch', 'origin'], true, cwd);
    const remoteBranchExists = git(
      ['show-ref', '--verify', `refs/remotes/origin/${currentBranch}`],
      true,
      cwd,
    );
    if (remoteBranchExists) {
      const mergeRemote = spawnSync('git', ['merge', '--no-edit', `origin/${currentBranch}`], {
        cwd,
        encoding: 'utf8',
      });
      if (mergeRemote.status !== 0) {
        console.error('\n[CONFLICT] Merging remote updates created a conflict. Push aborted!');
        console.error('Your work is preserved. Resolve conflicts manually (see docs/CONFLICT_RECOVERY.md).');
        process.exit(2);
      }
    }

    const remoteDevelopExists = git(
      ['show-ref', '--verify', 'refs/remotes/origin/develop'],
      true,
      cwd,
    );
    if (remoteDevelopExists) {
      const mergeDev = spawnSync('git', ['merge', '--no-edit', 'origin/develop'], {
        cwd,
        encoding: 'utf8',
      });
      if (mergeDev.status !== 0) {
        console.error('\n[CONFLICT] Merging origin/develop created a conflict. Push aborted!');
        console.error('Your work is preserved. Resolve conflicts manually (see docs/CONFLICT_RECOVERY.md).');
        process.exit(2);
      }
    }

    // Push ONLY the assigned feature branch (never --force)
    const pushRes = spawnSync('git', ['push', '-u', 'origin', currentBranch], {
      cwd,
      encoding: 'utf8',
    });
    if (pushRes.status !== 0) {
      const errText = `${pushRes.stderr || ''}\n${pushRes.stdout || ''}`.trim();
      console.error('\n[ERROR] Could not push branch to GitHub:');
      console.error(errText);
      if (/403|permission|denied|authentication|could not read username/i.test(errText)) {
        console.error('\n--- HOW TO FIX GITHUB PERMISSION / LOGIN ---');
        console.error(
          `1. Make sure you accepted the GitHub collaborator invite: ${teamConfig.invitationsUrl || 'Check your Gmail for the GitHub invite'}`,
        );
        console.error('2. Sign in with YOUR OWN GitHub account when the browser login popup appears.');
        console.error(
          '3. If a wrong GitHub account is cached on Windows: open Windows Credential Manager -> Windows Credentials -> remove "git:https://github.com", then re-run COMMIT.bat.',
        );
      }
      process.exit(1);
    }
    console.log(`[OK] Pushed ${currentBranch} (${commitHash}) to origin.`);

    const remoteUrl = git(['remote', 'get-url', 'origin'], true, cwd) || '';
    const ghMatch = remoteUrl.match(/github\.com[:/](.+?)(?:\.git)?$/i);
    if (ghMatch) {
      console.log(
        `[PR] Create Pull Request: https://github.com/${ghMatch[1]}/compare/develop...${currentBranch}?expand=1`,
      );
    }
  } else {
    console.log('[INFO] No "origin" remote configured; commit created locally.');
  }
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
