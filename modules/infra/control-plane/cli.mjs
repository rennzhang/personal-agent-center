import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { inspect, loadMap, search } from './map.mjs';
import { audit } from './audit.mjs';
import { install } from './install.mjs';
import { local, stat } from './paths.mjs';

const help = `Run from the project root with ${process.argv[2]}
  capabilities [--query TEXT] [--format json]    Find active or optional entries
  capabilities audit [--format json]             Check entries and flag skills for review
  read NAME                                      Print one installed skill
  tasks FILE                                     List open Markdown tasks
  init [--language en|zh-CN] [--apply]           Preview or create local preferences
  skills list                                    Show optional packages and revisions
  skills install|update NAME... [--repo DIR] [--apply]
  check | doctor                                 Check the map or workspace`;

function initialize(args) {
  const { values } = parseArgs({
    args, options: { language: { type: 'string' }, apply: { type: 'boolean' } },
  });
  if (values.language && !['en', 'zh-CN'].includes(values.language)) {
    throw new Error('Choose en or zh-CN');
  }
  const path = local('workspace/preferences.md');
  if (stat(path)) {
    if (!stat(path).isFile()) throw new Error('Expected a file at workspace/preferences.md');
    console.log('Keep workspace/preferences.md. Review existing preferences before editing.');
    return;
  }
  const body = values.language === 'zh-CN'
    ? '# 工作偏好\n\n请用简体中文回复，先给结论，附上验证结果。\n'
    : '# Preferences\n\nReply in English. Lead with the result and include verification.\n';
  if (values.apply) {
    writeFileSync(path, body, { flag: 'wx', mode: 0o600 });
    console.log('Created workspace/preferences.md');
  } else {
    console.log('Would create workspace/preferences.md (use --apply)\n' + body);
  }
}

function list(items, args) {
  const { values } = parseArgs({
    args, options: { query: { type: 'string' }, format: { type: 'string', default: 'human' } },
  });
  const results = search(items, values.query ?? '');
  if (values.format === 'json') {
    console.log(JSON.stringify({ count: results.length, capabilities: results }, null, 2));
  } else if (values.format === 'human') {
    for (const item of results) {
      const next = item.status === 'available' ? 'skills install ' + item.name : item.entry;
      console.log([item.name, item.kind, item.status, item.summary, next, item.revision].filter(Boolean).join('  '));
    }
    if (!results.length) console.log('No matches. Try a shorter phrase.');
  } else throw new Error('Expected --format human or json');
}

function report(state, doctor) {
  const ready = state.capabilities.filter(item => item.status === 'ready');
  const skills = ready.filter(item => item.kind === 'skill');
  const available = state.capabilities.filter(item => item.status === 'available');
  if (doctor) {
    for (const file of ['AGENTS.md', 'CLAUDE.md', '.gitignore', 'workspace/README.md']) {
      if (!stat(local(file))?.isFile()) state.problems.push('Missing ' + file);
    }
    const prefs = stat(local('workspace/preferences.md'));
    if (prefs && !prefs.isFile()) state.problems.push('Invalid preferences path');
    console.log('Preferences: ' + (prefs ? 'present' : 'not set'));
    console.log('Skills: ' + skills.length + ' ready, ' +
      skills.filter(item => item.source === 'public').length + ' public installed, ' +
      available.length + ' optional remaining');
  }
  console.log('Map: ' + ready.length + ' ready / ' + state.capabilities.length + ' registered');
  if (state.problems.length) throw new Error(state.problems.join('\n'));
  console.log('OK');
}

function main([command, ...args]) {
  if (!command || ['help', '-h', '--help'].includes(command)) return console.log(help);
  if (stat(local('.pac/installing'))) throw new Error('Install in progress or interrupted. Inspect .pac/installing.');
  const map = loadMap();
  if (command === 'capabilities' && args[0] === 'audit') return audit(map, args.slice(1));
  if (command === 'skills' && args[0] !== 'list') return install(map, args[0], args.slice(1));

  const state = inspect(map, {
    verifyAll: ['check', 'doctor', 'init'].includes(command),
    readSkill: command === 'read' ? args[0] : undefined,
  });
  const items = state.capabilities;
  if (command === 'capabilities') return list(items, args);
  if (command === 'skills') return list(items.filter(item => item.source === 'public'), args.slice(1));
  if (command === 'check' || command === 'doctor') {
    if (args.length) throw new Error('Unexpected argument: ' + args[0]);
    return report(state, command === 'doctor');
  }
  if (command === 'init') {
    if (state.problems.length) throw new Error(state.problems.join('\n'));
    return initialize(args);
  }
  if (command === 'read') {
    const item = items.find(row => row.kind === 'skill' && row.name === args[0]);
    if (!item || args.length !== 1) throw new Error('Use read NAME with one mapped skill');
    if (item.status === 'broken') throw new Error(state.problems.join('\n'));
    if (item.status !== 'ready') throw new Error('Install first: ' + item.name);
    return process.stdout.write(readFileSync(local(item.entry)));
  }
  const item = items.find(row => row.kind === 'command' && row.name === command);
  if (!item) throw new Error('Unknown command: ' + command + '. See --help.');
  if (item.status === 'broken') throw new Error(state.problems.join('\n'));
  const result = spawnSync(process.execPath, [local(item.entry), ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

try {
  main(process.argv.slice(3));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
