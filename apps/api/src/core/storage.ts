import { join } from 'node:path';
import { postgres } from '@starter/relational';
export function database(url: string) {
  return postgres(url, {
    entities: [join(__dirname, '../*/infrastructure/**/*.entity.{js,ts}')],
    migrations: [join(__dirname, '../migrations/*.{js,ts}')],
  });
}
