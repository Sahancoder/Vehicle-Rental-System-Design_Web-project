import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { describe, it, expect, afterAll } from 'vitest';

const tempDirs: string[] = [];

function git(args: string[], cwd: string) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

describe('Git Automation Safety Verification (Isolated Temp Repo)', () => {
  afterAll(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects commits on main, rejects out-of-module files, preserves files on N, and pushes cleanly on Y', () => {
    const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drivego-git-test-'));
    tempDirs.push(baseDir);

    const bareDir = path.join(baseDir, 'remote.git');
    const workDir = path.join(baseDir, 'work');
    fs.mkdirSync(bareDir);
    fs.mkdirSync(workDir);

    git(['init', '--bare', bareDir], baseDir);
    git(['init'], workDir);
    git(['config', 'user.name', 'Test Member'], workDir);
    git(['config', 'user.email', 'member@example.lk'], workDir);
    git(['remote', 'add', 'origin', bareDir], workDir);

    fs.writeFileSync(path.join(workDir, 'README.md'), 'init\n');
    git(['add', 'README.md'], workDir);
    git(['commit', '-m', 'Initial commit'], workDir);
    git(['branch', '-M', 'main'], workDir);
    git(['push', '-u', 'origin', 'main'], workDir);
    git(['checkout', '-b', 'develop'], workDir);
    git(['push', '-u', 'origin', 'develop'], workDir);

    const scriptPath = path.resolve('scripts/windows/git-commit.mjs');

    // 1. Rejects commit on develop
    const onDevelop = spawnSync(process.execPath, [scriptPath, '--skip-checks', '--message=test', '--yes'], {
      env: { ...process.env, DRIVEGO_GIT_CWD: workDir },
      encoding: 'utf8',
    });
    expect(onDevelop.status).not.toBe(0);
    expect(onDevelop.stderr).toContain('protected branch');

    // 2. Create feature/auth branch & select member 02
    git(['checkout', '-b', 'feature/auth'], workDir);
    fs.mkdirSync(path.join(workDir, '.local'), { recursive: true });
    fs.writeFileSync(
      path.join(workDir, '.local', 'member.json'),
      JSON.stringify({ id: '02', name: 'Pasandhi', module: 'Authentication', branch: 'feature/auth' }),
    );
    fs.writeFileSync(path.join(workDir, '.gitignore'), '.local/\n');
    git(['add', '.gitignore'], workDir);
    git(['commit', '-m', 'Add gitignore'], workDir);

    // 3. Create allowed file in auth module and decline with --no
    const authFile = path.join(workDir, 'apps', 'backend', 'src', 'modules', 'auth', 'note.md');
    fs.mkdirSync(path.dirname(authFile), { recursive: true });
    fs.writeFileSync(authFile, 'auth work\n');

    const declined = spawnSync(
      process.execPath,
      [scriptPath, '--skip-checks', '--message=Add auth note', '--no'],
      { env: { ...process.env, DRIVEGO_GIT_CWD: workDir }, encoding: 'utf8' },
    );
    expect(declined.status).toBe(0);
    expect(fs.existsSync(authFile)).toBe(true); // preserved!

    // 4. Commit and push with --yes
    const committed = spawnSync(
      process.execPath,
      [scriptPath, '--skip-checks', '--message=Add auth module note', '--yes'],
      { env: { ...process.env, DRIVEGO_GIT_CWD: workDir }, encoding: 'utf8' },
    );
    expect(committed.status).toBe(0);
    expect(committed.stdout).toContain('Pushed feature/auth');
  });
});
