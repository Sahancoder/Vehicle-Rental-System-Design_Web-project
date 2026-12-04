import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const cwd = process.env.DRIVEGO_GIT_CWD || rootDir;

const teamConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'config', 'team.json'), 'utf8'));
const memberId = process.argv[2];

function git(args, allowFail = false, options = {}) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 10 * 1024 * 1024,
      ...options,
    }).trim();
  } catch (err) {
    if (allowFail) return null;
    const stdout = err.stdout?.toString?.().trim?.() || '';
    if (stdout && err.code === 'ENOBUFS') return stdout;
    throw new Error(err.stderr?.toString()?.trim() || err.message);
  }
}

async function ensureLocalGitIdentity(member) {
  let gitUser = git(['config', 'user.name'], true);
  let gitEmail = git(['config', 'user.email'], true);
  const expectedEmail = member.email && member.email !== 'TBD' ? member.email : '';

  if (!gitUser || !gitEmail) {
    console.log('');
    console.log('[INFO] Git author identity is not configured on this PC yet.');
    console.log('       This will be saved ONLY inside this project (.git/config).');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    if (!gitUser) {
      const enteredName = (
        await rl.question(`Enter your full name for Git commits [${member.name}]: `)
      ).trim();
      gitUser = enteredName || member.name;
    }
    if (!gitEmail) {
      const promptHint = expectedEmail ? ` [${expectedEmail}]` : '';
      const enteredEmail = (
        await rl.question(`Enter your GitHub email address${promptHint}: `)
      ).trim();
      gitEmail = enteredEmail || expectedEmail;
    }
    rl.close();

    if (!gitUser || !gitEmail) {
      console.error('[ERROR] Both Git name and email are required to commit.');
      process.exit(1);
    }
    git(['config', 'user.name', gitUser]);
    git(['config', 'user.email', gitEmail]);
  } else if (expectedEmail && gitEmail.toLowerCase() !== expectedEmail.toLowerCase()) {
    console.log('');
    console.log(
      `[WARN] Your Git email (${gitEmail}) differs from your team GitHub email (${expectedEmail}).`,
    );
    console.log(
      '       GitHub only links commits to your profile if your Git email matches your GitHub account.',
    );
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const ans = (
      await rl.question(`Set repo-local Git email to ${expectedEmail}? [Y/N]: `)
    )
      .trim()
      .toUpperCase();
    rl.close();
    if (ans === 'Y') {
      git(['config', 'user.email', expectedEmail]);
      gitEmail = expectedEmail;
      console.log(`[OK] Updated repo-local user.email to ${expectedEmail}`);
    }
  }

  console.log(`Git Author : ${gitUser} <${gitEmail}>`);
}

function bootstrapZipRepository(member) {
  console.log('[INFO] Extracted ZIP folder detected (no .git directory found).');
  console.log('[INFO] Initializing local Git repository and connecting to GitHub safely...');

  git(['init']);
  const repoUrl = teamConfig.repositoryUrl;
  if (repoUrl) {
    git(['remote', 'add', 'origin', repoUrl], true);
    console.log(`[INFO] Remote origin set to ${repoUrl}`);
    console.log('[INFO] Fetching branches from GitHub (prevents unrelated-history conflicts)...');
    const fetched = git(['fetch', 'origin'], true);
    if (fetched === null) {
      console.warn(
        '[WARN] Could not fetch from origin right now (check internet or GitHub login).',
      );
      console.warn('       Creating local branch; run SYNC.bat once online.');
      git(['checkout', '-b', member.branch]);
      return;
    }

    const remoteMember = git(
      ['show-ref', '--verify', `refs/remotes/origin/${member.branch}`],
      true,
    );
    const remoteDevelop = git(['show-ref', '--verify', 'refs/remotes/origin/develop'], true);
    const remoteMain = git(['show-ref', '--verify', 'refs/remotes/origin/main'], true);

    const baseRef = remoteMember
      ? `origin/${member.branch}`
      : remoteDevelop
        ? 'origin/develop'
        : remoteMain
          ? 'origin/main'
          : null;

    if (baseRef) {
      // Attach HEAD to remote base commit WITHOUT overwriting any local files
      git(['symbolic-ref', 'HEAD', `refs/heads/${member.branch}`]);
      git(['reset', '--mixed', baseRef]);
      if (remoteMember) {
        git(['branch', `--set-upstream-to=origin/${member.branch}`, member.branch], true);
      }
      console.log(`[OK] Attached branch "${member.branch}" cleanly to ${baseRef} (zero file loss).`);
    } else {
      git(['checkout', '-b', member.branch]);
      console.log(`[OK] Created initial branch "${member.branch}".`);
    }
  } else {
    git(['checkout', '-b', member.branch]);
  }
}

async function main() {
  if (!memberId) {
    console.log('Available DriveGo Team Modules:');
    for (const m of teamConfig.members) {
      console.log(`  [${m.id}] ${m.name} - ${m.module} (${m.branch})`);
    }
    process.exit(1);
  }

  const member = teamConfig.members.find((m) => m.id === memberId.padStart(2, '0'));
  if (!member) {
    console.error(`[ERROR] Unknown member ID: ${memberId}`);
    process.exit(1);
  }

  console.log('====================================================');
  console.log(`  Module   : ${member.module}`);
  console.log(`  Member   : ${member.name}`);
  console.log(`  Branch   : ${member.branch}`);
  console.log('====================================================');

  const isRepo = git(['rev-parse', '--is-inside-work-tree'], true);
  const repoRoot = git(['rev-parse', '--show-toplevel'], true);
  const sameRepo = repoRoot && path.resolve(repoRoot) === path.resolve(rootDir);
  if (isRepo !== 'true' || !sameRepo) {
    bootstrapZipRepository(member);
  } else {
    const status = git(['status', '--porcelain', '-uall'], false, { maxBuffer: 50 * 1024 * 1024 });
    const currentBranch = git(['rev-parse', '--abbrev-ref', 'HEAD'], true) || '';

    if (status && currentBranch !== member.branch) {
      console.error('[ERROR] You have uncommitted changes on branch:', currentBranch);
      console.error('Please commit or stash your changes before switching to', member.branch);
      console.error('DriveGo will NEVER discard your existing work.');
      process.exit(1);
    }

    const remotes = git(['remote'], true) || '';
    if (remotes.split(/\r?\n/).includes('origin')) {
      console.log('[INFO] Fetching latest remote references...');
      git(['fetch', 'origin'], true);
    }

    if (currentBranch !== member.branch) {
      const localExists = git(['show-ref', '--verify', `refs/heads/${member.branch}`], true);
      const remoteExists = git(
        ['show-ref', '--verify', `refs/remotes/origin/${member.branch}`],
        true,
      );
      const remoteDevelop = git(['show-ref', '--verify', 'refs/remotes/origin/develop'], true);
      const localDevelop = git(['show-ref', '--verify', 'refs/heads/develop'], true);

      if (localExists) {
        git(['checkout', member.branch]);
      } else if (remoteExists) {
        git(['checkout', '-b', member.branch, '--track', `origin/${member.branch}`]);
      } else {
        const baseRef = remoteDevelop ? 'origin/develop' : localDevelop ? 'develop' : 'HEAD';
        git(['checkout', '-b', member.branch, baseRef]);
      }
      console.log(`[OK] Switched safely to branch ${member.branch}`);
    } else {
      console.log(`[OK] Already on assigned branch ${member.branch}`);
    }
  }

  await ensureLocalGitIdentity(member);

  const localDir = path.join(cwd, '.local');
  fs.mkdirSync(localDir, { recursive: true });
  fs.writeFileSync(
    path.join(localDir, 'member.json'),
    JSON.stringify(
      { id: member.id, name: member.name, module: member.module, branch: member.branch },
      null,
      2,
    ),
  );

  console.log('');
  console.log('Allowed Module Paths (prevents merge conflicts with teammates):');
  for (const p of member.allowedPaths) {
    console.log(`  - ${p}`);
  }
  console.log('');
  console.log('[OK] Local module selection saved to .local/member.json');
  console.log('[NEXT] Develop inside your allowed paths, then double-click COMMIT.bat to push.');
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
