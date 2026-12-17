import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../../', import.meta.url));

export function stat(path) {
  return lstatSync(path, { throwIfNoEntry: false });
}

// Keep reads and writes inside the checkout, even if a parent is a link.
export function local(relative) {
  let path = root;
  for (const part of relative.split('/')) {
    if (!/^[a-zA-Z0-9._-]+$/.test(part) || part === '..' || part === '.') {
      throw new Error('Invalid project path: ' + relative);
    }
    path = join(path, part);
    if (stat(path)?.isSymbolicLink()) throw new Error('Linked path: ' + relative);
  }
  return path;
}
