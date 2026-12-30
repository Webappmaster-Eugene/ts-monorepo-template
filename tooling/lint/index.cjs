const path = require('node:path');
const ts = require('typescript-eslint');
const hooks = require('eslint-plugin-react-hooks');
const layers = ['domain', 'application', 'infrastructure', 'api'];
const allowed = {
  domain: ['domain'],
  application: ['domain', 'application'],
  api: ['application', 'api'],
  infrastructure: ['domain', 'application', 'infrastructure'],
};
const boundaries = {
  meta: { type: 'problem', schema: [] },
  create(ctx) {
    const from = ctx.filename;
    const parts = from.split(path.sep);
    const src = parts.lastIndexOf('src');
    const owner = parts[src + 1];
    const layer = parts[src + 2];
    function check(node) {
      const ref = node.source?.value;
      if (typeof ref !== 'string') return;
      const fail = (message) => ctx.report({ node, message });
      const local = ref.startsWith('.');
      if (!local) {
        if (ref === 'pino' || ref === 'nestjs-pino') {
          if (parts[src - 1] !== 'telemetry') fail('Use @starter/telemetry');
        }
        if (
          layer === 'domain' &&
          !['@starter/kernel', 'neverthrow'].includes(ref) &&
          !ref.startsWith('node:')
        )
          fail('Keep domain independent of frameworks');
        if (
          layer === 'application' &&
          /^(typeorm|mongodb|pg|bullmq|ioredis|@starter\/(relational|documents|queue|messaging|rest))/.test(
            ref,
          )
        )
          fail('Depend on an application port');
        return;
      }
      const root = parts.slice(0, src + 1).join(path.sep);
      const target = path.relative(root, path.resolve(path.dirname(from), ref)).split(path.sep);
      if (target[0] === '..') return fail('Use a workspace dependency');
      if (
        target[0] !== owner &&
        target[0] !== 'core' &&
        target.length > 1 &&
        !(target.length === 2 && /^public-api(\.js|\.ts)?$/.test(target[1]))
      )
        fail('Import through public-api.ts');
      if (
        layers.includes(layer) &&
        ((target[0] !== owner && layer === 'domain') ||
          (target[0] === owner && !allowed[layer].includes(target[1])))
      )
        fail('Layer dependency is forbidden');
    }
    return {
      ImportDeclaration: check,
      ExportAllDeclaration: check,
      ExportNamedDeclaration: check,
      ImportExpression: check,
    };
  },
};
module.exports = [
  { ignores: ['**/dist/**', '**/coverage/**', '**/.turbo/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: ts.parser },
    plugins: { '@typescript-eslint': ts.plugin },
    rules: {
      ...ts.plugin.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['**/src/**/*.{ts,tsx}'],
    plugins: { architecture: { rules: { boundaries } } },
    rules: { 'architecture/boundaries': 'error' },
  },
  {
    files: ['**/*.tsx'],
    plugins: { 'react-hooks': hooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
];
