import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
if (args.length !== 1 || ['--help', '-h'].includes(args[0])) {
  console.log('Usage: tasks <markdown-file>');
  process.exitCode = args.length === 1 ? 0 : 2;
} else {
  try {
    const lines = readFileSync(args[0], 'utf8').split(/\r?\n/);
    const tasks = lines.filter(line => /^\s*[-*+] \[ \] \S/.test(line));
    console.log(tasks.join('\n') || 'No open tasks.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
