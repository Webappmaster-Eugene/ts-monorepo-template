import { settings } from '../src/core/config';
test('starts with no external resources', () =>
  expect(settings({})).toEqual({ port: 3000, url: undefined, console: false, docs: false }));
test.each([
  { PORT: '0' },
  { PORT: '3000.5' },
  { DATABASE_URL: 'http://localhost' },
  { DOCS_ENABLED: 'yes' },
])('rejects invalid input %j', (env) => expect(() => settings(env)).toThrow());
