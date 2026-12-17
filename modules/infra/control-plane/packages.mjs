import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { local, stat } from './paths.mjs';

export const source = 'https://github.com/rennzhang/skills.git';
export const revisionPattern = /^[0-9a-f]{40}$/;
export const namePattern = /^[a-z][a-z0-9-]*$/;

export function checkSkill(file, name) {
  const body = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const header = /^---\n([\s\S]*?)\n---[ \t]*$/m.exec(body);
  if (header?.index !== 0 || header[1].match(/^name:[ \t]*(\S+)[ \t]*$/m)?.[1] !== name) {
    throw new Error('Expected matching name in ' + file);
  }
}

export function receipts() {
  const file = local('.pac/skills.json');
  if (!stat(file)) return {};
  const records = JSON.parse(readFileSync(file, 'utf8'));
  if (!records || typeof records !== 'object' || Array.isArray(records)) {
    throw new Error('Invalid .pac/skills.json');
  }
  for (const [name, record] of Object.entries(records)) {
    if (!namePattern.test(name) || record?.source !== source ||
        typeof record.revision !== 'string' || typeof record.digest !== 'string' ||
        !revisionPattern.test(record.revision) || !/^[a-f0-9]{64}$/.test(record.digest)) {
      throw new Error('Invalid installation record for ' + name);
    }
  }
  return records;
}

export function fingerprint(directory) {
  const hash = createHash('sha256');
  function visit(path, prefix) {
    for (const name of readdirSync(path).sort()) {
      const file = join(path, name);
      const info = stat(file);
      hash.update(JSON.stringify([prefix + name, info.mode & 0o111, info.isDirectory()]));
      if (info.isDirectory()) visit(file, prefix + name + '/');
      else if (info.isFile()) hash.update(createHash('sha256').update(readFileSync(file)).digest());
      else throw new Error('Unsupported file in skill: ' + file);
    }
  }
  visit(directory, '');
  return hash.digest('hex');
}

export function packageState(name, record, verify = true) {
  const dir = local('.agent/skills/' + name);
  if (!stat(dir)) {
    if (record) throw new Error(name + ' is missing from disk');
    return 'available';
  }
  if (!record) throw new Error(name + ' conflicts with an existing directory or file');
  if (verify && fingerprint(dir) !== record.digest) throw new Error(name + ' has local changes');
  return 'ready';
}
