import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { ClsModule, ClsServiceManager } from 'nestjs-cls';
import type { Request, Response } from 'express';

export function requestId(candidate?: string): string {
  return candidate && /^[a-zA-Z0-9._:-]{1,128}$/.test(candidate) ? candidate : randomUUID();
}
export function currentId(): string | undefined {
  return ClsServiceManager.getClsService().get<string>('requestId');
}
export function withRequest<T>(action: () => T, id?: string): T {
  const cls = ClsServiceManager.getClsService();
  return cls.run({ ifNested: 'override' }, () => {
    cls.set('requestId', requestId(id));
    return action();
  });
}
@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        setup(cls, req: Request, res: Response) {
          const id = requestId(req.get('x-request-id'));
          cls.set('requestId', id);
          res.setHeader('x-request-id', id);
        },
      },
    }),
  ],
})
export class ContextModule {}
