import type { LoggerService } from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import { ecsFormat } from '@elastic/ecs-pino-format';
import { currentId } from '@starter/request-scope';
import pino from 'pino';
export function createLogger(serviceName: string) {
  const keys = ['password', 'token', 'secret', 'apiKey', 'authorization', 'cookie'];
  return pino({
    ...ecsFormat({ serviceName }),
    level: process.env.LOG_LEVEL ?? 'info',
    redact: { paths: keys.flatMap((key) => [key, '*.' + key, '*.*.' + key]), remove: true },
    mixin() {
      const span = trace.getActiveSpan()?.spanContext();
      return { 'http.request.id': currentId(), 'trace.id': span?.traceId, 'span.id': span?.spanId };
    },
  });
}
export class AppLogger implements LoggerService {
  readonly output: ReturnType<typeof createLogger>;
  constructor(name: string) {
    this.output = createLogger(name);
  }
  log(message: unknown) {
    this.output.info(message);
  }
  warn(message: unknown) {
    this.output.warn(message);
  }
  error(message: unknown) {
    this.output.error(message);
  }
  debug(message: unknown) {
    this.output.debug(message);
  }
  verbose(message: unknown) {
    this.output.trace(message);
  }
}
