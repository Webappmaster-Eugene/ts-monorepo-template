import 'reflect-metadata';
import { DataSource, type EntityManager, type DataSourceOptions } from 'typeorm';
type PgOptions = Extract<DataSourceOptions, { type: 'postgres' }>;
export function postgres(url: string, options: Pick<PgOptions, 'entities' | 'migrations'> = {}) {
  return new DataSource({
    type: 'postgres',
    url,
    ...options,
    synchronize: false,
    migrationsRun: false,
    connectTimeoutMS: 3000,
    extra: { statement_timeout: 5000 },
  });
}
export function transaction<T>(source: DataSource, action: (manager: EntityManager) => Promise<T>) {
  return source.transaction(action);
}
export * from './outbox';
