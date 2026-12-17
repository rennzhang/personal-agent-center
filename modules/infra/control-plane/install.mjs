import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { checkSkill, fingerprint, packageState, receipts, source } from './packages.mjs';
import { local, stat } from './paths.mjs';

function git(repo, ...args) {
  return execFileSync('git', ['-C', repo, '--no-replace-objects', ...args], {
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' },
  });
}

function openSource(repo, staging, revision) {
  if (!repo) {
    repo = join(staging, 'source.git');
    git(staging, 'clone', '--quiet', '--bare', source, repo);
  }
  const origin = git(repo, 'remote', 'get-url', 'origin').toString().trim();
  if (origin !== source) throw new Error('Expected origin ' + source);
  if (git(repo, 'cat-file', '-t', revision).toString().trim() !== 'commit') {
    throw new Error('Expected a commit: ' + revision);
  }
  return repo;
}

// Read committed blobs only. Never run an upstream installer or copy an untracked file.
function extract(repo, revision, name, target) {
  const prefix = 'skills/' + name + '/';
  const tree = git(repo, 'ls-tree', '-rz', revision, '--', prefix).toString();
  for (const row of tree.split('\0').filter(Boolean)) {
    const match = /^(100644|100755) blob ([a-f0-9]{40})\t(.+)$/.exec(row);
    if (!match || !match[3].startsWith(prefix)) throw new Error('Unsupported source entry in ' + name);
    const [, mode, oid, path] = match;
    const parts = path.slice(prefix.length).split('/');
    if (parts.some(part => !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part))) {
      throw new Error('Unsupported package path: ' + path);
    }
    const file = join(target, ...parts);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, git(repo, 'cat-file', 'blob', oid), { flag: 'wx' });
    chmodSync(file, mode === '100755' ? 0o755 : 0o644);
  }
  const entry = join(target, 'SKILL.md');
  if (!stat(entry)?.isFile()) throw new Error('Missing SKILL.md for ' + name);
  checkSkill(entry, name);
}

function plan(map, action, names, records) {
  if (!['install', 'update'].includes(action) || !names.length) {
    throw new Error('Use skills install|update NAME... [--repo DIR] [--apply]');
  }
  const selected = [];
  for (const name of new Set(names)) {
    if (!map.capabilities.some(item => item.source === 'public' && item.name === name)) {
      throw new Error('Unknown public skill: ' + name);
    }
    const state = packageState(name, records[name]);
    if (state === 'available' && action === 'update') throw new Error('Install first: ' + name);
    if (state === 'ready' && action === 'install') {
      console.log('Keep ' + name + ' at ' + records[name].revision + ' (use update to change it)');
    } else if (records[name]?.revision === map.revision) {
      console.log('Already at requested revision: ' + name);
    } else {
      selected.push(name);
    }
  }
  return selected;
}

function publish(staging, selected, records, next) {
  const journal = [];
  const pending = join(staging, 'skills.json');
  writeFileSync(pending, JSON.stringify(next, null, 2) + '\n', { flag: 'wx' });
  try {
    for (const name of selected) {
      const dest = local('.agent/skills/' + name);
      const backup = join(staging, 'old-' + name);
      packageState(name, records[name]);
      if (records[name]) renameSync(dest, backup);
      journal.push({ dest, backup, name });
      renameSync(join(staging, 'new-' + name), dest);
    }
    renameSync(pending, local('.pac/skills.json'));
  } catch (error) {
    for (const { dest, backup, name } of journal.reverse()) {
      if (stat(dest)) renameSync(dest, join(staging, 'new-' + name));
      if (stat(backup)) renameSync(backup, dest);
    }
    throw error;
  }
}

export function install(map, action, args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true,
    options: { apply: { type: 'boolean' }, repo: { type: 'string' } },
  });
  if (values.repo !== undefined && !values.repo.trim()) throw new Error('Expected --repo DIR');
  const records = receipts();
  const selected = plan(map, action, positionals, records);
  if (!selected.length) return;
  console.log(source + ' @ ' + map.revision);
  for (const name of selected) console.log(action + ' .agent/skills/' + name);
  if (!values.apply) {
    console.log('Local plan only. Add --apply to read the source and save .pac/skills.json.');
    return;
  }
  const staging = local('.pac/installing');
  mkdirSync(local('.pac'), { recursive: true, mode: 0o700 });
  try {
    mkdirSync(staging, { mode: 0o700 });
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('Another installation started. Retry after it finishes.');
    throw error;
  }
  try {
    if (JSON.stringify(receipts()) !== JSON.stringify(records)) {
      throw new Error('Install records changed. Run the plan again.');
    }
    const repo = openSource(values.repo && resolve(values.repo), staging, map.revision);
    const next = { ...records };
    for (const name of selected) {
      const target = join(staging, 'new-' + name);
      extract(repo, map.revision, name, target);
      next[name] = { source, revision: map.revision, digest: fingerprint(target) };
    }
    publish(staging, selected, records, next);
    console.log('Saved ' + selected.join(', '));
  } finally {
    // If rollback itself failed, never discard the remaining original packages.
    if (stat(join(staging, 'skills.json')) && selected.some(name => stat(join(staging, 'old-' + name)))) {
      console.error('Incomplete rollback. Inspect .pac/installing before retrying.');
    } else {
      rmSync(staging, { recursive: true });
    }
  }
}
