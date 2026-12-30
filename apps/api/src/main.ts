import { tracing } from './instrument';
import 'reflect-metadata';
import { createApp } from './bootstrap';
import { settings } from './core/config';
async function main() {
  const app = await createApp(process.env);
  const close = async () => {
    await app.close();
    await tracing?.shutdown();
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  await app.listen(settings(process.env).port, '0.0.0.0');
}
main().catch((error: unknown) => {
  console.error('Startup failed', error instanceof Error ? error.name : 'unknown');
  process.exit(1);
});
