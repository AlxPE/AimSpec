import fs from 'node:fs';
import path from 'node:path';

/** Let initial fixture writes settle on synced filesystems before starting a mutation test.
 * This never retries a CLI operation or relaxes its runtime input-change checks.
 */
function snapshot(root: string, warm = false): string {
  const entries: string[] = [];
  const walk = (directory: string) => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (['node_modules', '.git', '.cache', 'npm-cache'].includes(entry.name)) continue;
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(file);
      else {
        if (warm && entry.isFile()) fs.readFileSync(file);
        if (warm && entry.isSymbolicLink()) {
          try {
            const referent = fs.realpathSync(file);
            if (referent.startsWith(root + path.sep) && fs.statSync(referent).isFile()) fs.readFileSync(referent);
          } catch { /* A deliberately dangling test link has no content to hydrate. */ }
        }
        const s = fs.lstatSync(file, { bigint: true });
        entries.push(`${file}:${s.dev}:${s.ino}:${s.mode}:${s.size}:${s.mtimeNs}:${s.ctimeNs}`);
      }
    }
  };
  walk(root);
  return entries.sort().join('\n');
}

export function settleFixtureSync(root: string): void {
  const deadline = Date.now() + 5000;
  const timer = new Int32Array(new SharedArrayBuffer(4));
  let previous = snapshot(root, true);
  let quiet = 0;
  while (Date.now() < deadline) {
    Atomics.wait(timer, 0, 0, 100);
    const current = snapshot(root);
    quiet = current === previous ? quiet + 1 : 0;
    if (quiet >= 3) return;
    previous = current;
  }
  throw new Error('Fixture files did not become stable before starting the CLI.');
}

export async function settleFixture(root: string): Promise<void> {
  const deadline = Date.now() + 5000;
  let previous = snapshot(root, true);
  let quiet = 0;
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 100));
    const current = snapshot(root);
    quiet = current === previous ? quiet + 1 : 0;
    if (quiet >= 3) return;
    previous = current;
  }
  throw new Error('Fixture files did not become stable before starting the CLI.');
}
