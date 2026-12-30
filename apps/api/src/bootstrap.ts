import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { existsSync } from 'node:fs';
import { AppLogger } from '@starter/telemetry';
import { configureHttp } from '@starter/web';
import { AppModule } from './app.module';
import { settings } from './core/config';
export async function createApp(env: NodeJS.ProcessEnv) {
  const options = settings(env);
  const logger = new AppLogger('api');
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(options.url), {
    logger,
    abortOnError: false,
  });
  configureHttp(app, logger, options.docs);
  if (options.console) {
    const root = join(
      dirname(createRequire(__filename).resolve('@starter/status/package.json')),
      'dist',
    );
    if (!existsSync(join(root, 'index.html'))) throw Error('Build @starter/status first');
    app.useStaticAssets(root, { prefix: '/console/' });
  }
  return app;
}
