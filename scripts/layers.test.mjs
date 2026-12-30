import test from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';
const lint = new ESLint();
async function messages(layer, from) {
  const [report] = await lint.lintText("import '" + from + "'", {
    filePath: 'apps/api/src/feature/' + layer + '/check.ts',
  });
  return report.messages.map((item) => item.ruleId);
}
test('domain excludes framework dependencies', async () => {
  assert.deepEqual(await messages('domain', '@nestjs/common'), ['architecture/boundaries']);
  assert.deepEqual(await messages('domain', '@starter/kernel'), []);
});
test('module boundary and application ports', async () => {
  assert.deepEqual(await messages('application', '../../other/infrastructure/private'), [
    'architecture/boundaries',
  ]);
  assert.deepEqual(await messages('application', '../../other/public-api'), []);
  assert.deepEqual(await messages('application', '../infrastructure/database'), [
    'architecture/boundaries',
  ]);
  assert.deepEqual(await messages('infrastructure', '../application/ports/database'), []);
});
