import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const cwd = process.env.DRIVEGO_GIT_CWD || rootDir;

function git(args, allowFail = false) {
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

function main() {
  if (git(['rev-parse', '--is-inside-work-tree'], true) !== 'true') {
    console.error('[ERROR] Not inside a Git repository.');
    process.exit(1);
  }

  const dirty = git(['status', '--porcelain']);
  if (dirty) {
    console.error('[ERROR] Working directory has uncommitted changes.');
    console.error('Commit them using COMMIT.bat or run "git stash push -u" before syncing.');
    process.exit(1);
  }

  const currentBranch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (['main', 'develop'].includes(currentBranch)) {
    console.error(`[ERROR] SYNC.bat is for feature branches, not "${currentBranch}".`);
    process.exit(1);
  }

  const remotes = git(['remote'], true) || '';
  if (!remotes.split(/\r?\n/).includes('origin')) {
    console.error('[ERROR] No "origin" remote configured.');
    process.exit(1);
  }

  console.log(`[INFO] Fetching origin for ${currentBranch}...`);
  git(['fetch', 'origin']);

  const remoteFeature = git(['show-ref', '--verify', `refs/remotes/origin/${currentBranch}`], true);
  if (remoteFeature) {
    const res = spawnSync('git', ['merge', '--no-edit', `origin/${currentBranch}`], {
      cwd,
      stdio: 'inherit',
    });
    if (res.status !== 0) {
      console.error('[CONFLICT] Conflict while merging remote feature branch. Resolve manually.');
      process.exit(2);
    }
  }

  const remoteDevelop = git(['show-ref', '--verify', 'refs/remotes/origin/develop'], true);
  if (remoteDevelop) {
    console.log('[INFO] Integrating latest origin/develop...');
    const res = spawnSync('git', ['merge', '--no-edit', 'origin/develop'], {
      cwd,
      stdio: 'inherit',
    });
    if (res.status !== 0) {
      console.error('[CONFLICT] Conflict while integrating origin/develop. Resolve manually.');
      process.exit(2);
    }
  }

  console.log(`[OK] Branch ${currentBranch} synchronized cleanly.`);
}

main();
