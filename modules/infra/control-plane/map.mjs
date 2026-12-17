import { readFileSync } from 'node:fs';
import { local, stat } from './paths.mjs';
import { checkSkill, namePattern, packageState, receipts, revisionPattern } from './packages.mjs';

const reserved = new Set(['capabilities', 'check', 'constructor', 'doctor', 'help', 'init', 'read', 'skills']);

export function checkName(name, names) {
  if (typeof name !== 'string' || !namePattern.test(name) || reserved.has(name) || names.has(name)) {
    throw new Error('Invalid, reserved or duplicate capability: ' + name);
  }
}

export function loadMap() {
  const map = JSON.parse(readFileSync(local('capabilities.yaml'), 'utf8'));
  if (!Array.isArray(map?.capabilities) || typeof map.revision !== 'string' || !revisionPattern.test(map.revision)) {
    throw new Error('Expected a capabilities array and a full Git revision in capabilities.yaml');
  }
  const names = new Set();
  const entries = new Set();
  for (const item of map.capabilities) {
    const { name, kind, summary, entry, triggers, source } = item;
    checkName(name, names);
    names.add(name);
    if (typeof summary !== 'string' || !summary.trim() || !Array.isArray(triggers) ||
        !triggers.length || triggers.some(t => typeof t !== 'string' || !t.trim())) {
      throw new Error('Missing summary or triggers for ' + name);
    }
    const skill = kind === 'skill' && entry === '.agent/skills/' + name + '/SKILL.md';
    const command = kind === 'command' && typeof entry === 'string' &&
      entry.startsWith('modules/tools/') && entry.endsWith('.mjs');
    if ((!skill && !command) || (source !== undefined && !(source === 'public' && skill))) {
      throw new Error('Invalid kind, source or entry for ' + name);
    }
    const key = entry.toLowerCase();
    if (entries.has(key)) throw new Error('Duplicate entry: ' + entry);
    entries.add(key);
  }
  if (!map.capabilities.some(item => item.name === 'setup' && item.kind === 'skill' && !item.source)) {
    throw new Error('Missing built-in setup skill');
  }
  return map;
}

export function inspect(map, { verifyAll = false, readSkill } = {}) {
  const records = receipts();
  const problems = [];
  const capabilities = map.capabilities.map(item => {
    try {
      const record = records[item.name];
      const verify = verifyAll || readSkill === item.name;
      if (item.source === 'public' && packageState(item.name, record, verify) === 'available') {
        return { ...item, status: 'available' };
      }
      const file = local(item.entry);
      const info = stat(file);
      if (!info?.isFile() || !info.size) throw new Error('Missing or empty ' + item.entry);
      if (verify && item.kind === 'skill') checkSkill(file, item.name);
      return { ...item, status: 'ready', revision: record?.revision };
    } catch (error) {
      problems.push(item.name + ' — ' + error.message);
      return { ...item, status: 'broken' };
    }
  });
  const installed = Object.keys(records);
  for (const name of installed) {
    if (!capabilities.some(item => item.source === 'public' && item.name === name)) {
      problems.push('Installed skill missing from public map: ' + name);
    }
  }
  return { capabilities, problems, installed };
}

export function normalize(text) {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function search(items, query) {
  const text = normalize(query);
  if (!text) return items;
  return items.filter(item => {
    const terms = [item.name, ...item.triggers].map(normalize);
    return normalize(item.summary).includes(text) || terms.some(term => {
      if (term.includes(text)) return true;
      if (/[^\x00-\x7f]/.test(term)) return text.includes(term);
      return (' ' + text.replace(/[^a-z0-9-]+/g, ' ') + ' ').includes(' ' + term + ' ');
    });
  });
}
