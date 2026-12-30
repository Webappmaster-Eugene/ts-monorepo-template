import {
  Catch,
  Controller,
  Get,
  Inject,
  Module,
  ServiceUnavailableException,
  ValidationPipe,
  HttpException,
} from '@nestjs/common';
import type {
  ArgumentsHost,
  DynamicModule,
  ExceptionFilter,
  INestApplication,
} from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import type { Request, Response, NextFunction } from 'express';
import { collectDefaultMetrics, Registry, Histogram } from '@prometheus-io/client';
import { currentId, requestId } from '@starter/request-scope';
import type { Failure, Health } from '@starter/protocol';
import type { AppLogger } from '@starter/telemetry';

type Probe = () => Promise<void>;
const checks = Symbol('readiness');
@Controller('health')
class HealthController {
  constructor(@Inject(checks) private readonly probes: Probe[]) {}
  @Get('live') live(): Health {
    return { status: 'ok' };
  }
  @Get('ready') async ready(): Promise<Health> {
    try {
      await Promise.all(this.probes.map((check) => check()));
    } catch {
      throw new ServiceUnavailableException('unavailable');
    }
    return { status: 'ok' };
  }
}
@Module({})
export class HealthModule {
  static register(...probes: Probe[]): DynamicModule {
    return {
      module: HealthModule,
      providers: [{ provide: checks, useValue: probes }],
      controllers: [HealthController],
    };
  }
}
@Catch()
class ErrorFilter implements ExceptionFilter {
  constructor(private readonly logger: AppLogger) {}
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const code = error instanceof HttpException ? error.getStatus() : 500;
    if (code >= 500)
      this.logger.error({
        status: code,
        errorType: error instanceof Error ? error.name : 'unknown',
      });
    const result: Failure = {
      statusCode: code,
      message:
        code === 503
          ? 'unavailable'
          : code >= 500
            ? 'Internal server error'
            : error instanceof Error
              ? error.message
              : 'Invalid request',
      requestId: currentId() ?? requestId(),
    };
    if (!res.headersSent) res.status(code).json(result);
  }
}
export function configureHttp(app: INestApplication, logger: AppLogger, docs = false) {
  app.useGlobalPipes(
    new ValidationPipe({
      validationError: { target: false, value: false },
      forbidUnknownValues: true,
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new ErrorFilter(logger));
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  const latency = new Histogram({
    registers: [registry],
    name: 'http_request_seconds',
    help: 'HTTP duration',
    labelNames: ['method', 'status'],
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/metrics' && req.method === 'GET') {
      registry
        .metrics()
        .then((body) => res.type(registry.contentType).send(body))
        .catch(next);
      return;
    }
    const end = latency.startTimer();
    res.once('finish', () => {
      const seconds = end({ method: req.method, status: String(res.statusCode) });
      logger.log({
        method: req.method,
        status: res.statusCode,
        durationMs: Math.round(seconds * 1000),
        'http.request.id': res.getHeader('x-request-id'),
      });
    });
    next();
  });
  if (docs)
    SwaggerModule.setup(
      'docs',
      app,
      SwaggerModule.createDocument(
        app,
        new DocumentBuilder().setTitle('Service API').setVersion('1').build(),
      ),
    );
}
