import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkName, inspect, normalize } from './map.mjs';
import { checkSkill } from './packages.mjs';
import { local, root, stat } from './paths.mjs';

function findLocalSkills({ capabilities, installed, problems }) {
  const mapped = new Map(capabilities.map(item => [item.name, item.kind]));
  const packages = new Set(installed);
  const candidates = [];
  const directory = local('.agent/skills');
  if (!stat(directory)) return candidates;
  for (const name of readdirSync(directory).sort()) {
    if (mapped.get(name) === 'skill' || packages.has(name)) continue;
    const folder = join(directory, name);
    const entry = '.agent/skills/' + name + '/SKILL.md';
    try {
      const info = stat(folder);
      if (info?.isSymbolicLink()) throw new Error('Linked skill directory');
      if (!info?.isDirectory()) continue;
      const file = stat(join(folder, 'SKILL.md'));
      if (!file) continue;
      if (file.isSymbolicLink()) throw new Error('Linked skill entry');
      if (!file.isFile() || !file.size) throw new Error('Expected a non-empty regular SKILL.md');
      checkName(name, mapped);
      checkSkill(local(entry), name);
      candidates.push({ kind: 'unregistered-skill', name, entry });
    } catch (error) {
      problems.push(error.message.includes(entry) ? error.message : entry + ' — ' + error.message);
    }
  }
  return candidates;
}

function sharedTriggers(items) {
  const owners = new Map();
  for (const item of items) {
    for (const trigger of new Set(item.triggers.map(normalize))) {
      if (!owners.has(trigger)) owners.set(trigger, []);
      owners.get(trigger).push(item.name);
    }
  }
  const candidates = [];
  for (const [trigger, names] of owners) {
    if (names.length > 1) candidates.push({ kind: 'shared-trigger', trigger, names });
  }
  return candidates;
}

export function audit(map, args) {
  const { values } = parseArgs({
    args, options: { format: { type: 'string', default: 'human' } },
  });
  if (!['human', 'json'].includes(values.format)) throw new Error('Expected --format human or json');
  const state = inspect(map, { verifyAll: true });
  const { capabilities, problems } = state;
  const ready = capabilities.filter(item => item.status === 'ready').map(item => item.name);
  const available = capabilities.filter(item => item.status === 'available').map(item => item.name);
  const reviewCandidates = [...findLocalSkills(state), ...sharedTriggers(capabilities)];
  const report = {
    ready,
    available,
    problems: problems.map(problem => problem.replaceAll(root, '')),
    reviewCandidates,
  };
  if (problems.length) process.exitCode = 1;
  if (values.format === 'json') return console.log(JSON.stringify(report, null, 2));

  console.log('Map: ' + ready.length + ' ready / ' + capabilities.length + ' registered');
  console.log('Available (optional, not installed): ' + (available.join(', ') || 'none'));
  for (const problem of report.problems) console.log('Broken: ' + problem);
  for (const candidate of reviewCandidates) {
    if (candidate.kind === 'unregistered-skill') console.log('Review unregistered skill: ' + candidate.entry);
    else console.log('Review shared trigger ' + JSON.stringify(candidate.trigger) + ': ' + candidate.names.join(', '));
  }
  if (reviewCandidates.length) console.log('AI review instructions: ' + process.argv[2] + ' read capability-sync');
  if (!problems.length && !reviewCandidates.length) console.log('OK');
}
