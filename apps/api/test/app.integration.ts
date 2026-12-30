import { createApp } from '../src/bootstrap';
import { DataSource } from 'typeorm';
test('probes, request IDs, errors and metrics', async () => {
  const app = await createApp({
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    DOCS_ENABLED: 'true',
    CONSOLE_ENABLED: 'true',
  });
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const get = (path: string) =>
      fetch(base + path, { headers: { 'x-request-id': 'integration' } });
    const live = await get('/health/live');
    expect(live.headers.get('x-request-id')).toBe('integration');
    expect(await live.json()).toEqual({ status: 'ok' });
    expect((await get('/health/ready')).status).toBe(200);
    const invalid = await fetch(base + '/health/ready', { headers: { 'x-request-id': 'bad id' } });
    expect(invalid.headers.get('x-request-id')).toMatch(/^[a-f0-9-]{36}$/);
    expect((await get('/docs-json')).ok).toBe(true);
    expect(await (await get('/console/')).text()).toContain('id="root"');
    expect(await (await get('/missing')).json()).toMatchObject({
      statusCode: 404,
      requestId: 'integration',
    });
    expect(await (await get('/metrics')).text()).toContain('http_request_seconds_count');
    if (process.env.TEST_DATABASE_URL) {
      await app.get(DataSource).destroy();
      expect((await get('/health/ready')).status).toBe(503);
      expect((await get('/health/live')).status).toBe(200);
    }
  } finally {
    await app.close();
  }
}, 20000);
