import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const graph = JSON.parse(
  execFileSync('pnpm', ['exec', 'turbo', 'run', 'build', '--dry=json'], { encoding: 'utf8' }),
);
const include = readdirSync('apps', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) throw Error('Use kebab-case for application directories');
    const task = graph.tasks.find((task) => task.taskId === name + '#build');
    if (!task) throw Error('Missing build task for ' + name);
    const fingerprint = createHash('sha256').update(task.hash);
    for (const file of ['apps/' + name + '/Dockerfile', '.dockerignore', 'pnpm-workspace.yaml'])
      fingerprint.update(readFileSync(file));
    return { name, tag: 'build-' + fingerprint.digest('hex').slice(0, 20) };
  });
console.log(JSON.stringify({ include }));
