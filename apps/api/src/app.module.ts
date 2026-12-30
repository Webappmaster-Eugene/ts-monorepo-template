import { Module, type DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { ScheduleModule } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { ContextModule } from '@starter/request-scope';
import { HealthModule } from '@starter/web';
import { FeatureModule } from './feature/public-api';
import { database } from './core/storage';

@Module({})
class StorageModule {}
@Module({})
export class AppModule {
  static register(url?: string): DynamicModule {
    const db = url ? database(url) : undefined;
    const storage: DynamicModule = {
      module: StorageModule,
      global: true,
      providers: db
        ? [
            { provide: DataSource, useFactory: () => db.initialize() },
            {
              provide: 'CLOSE_DB',
              useValue: {
                async onApplicationShutdown() {
                  if (db.isInitialized) await db.destroy();
                },
              },
            },
          ]
        : [],
      exports: db ? [DataSource] : [],
    };
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ContextModule,
        CqrsModule.forRoot(),
        ScheduleModule.forRoot(),
        storage,
        HealthModule.register(
          ...(db
            ? [
                async () => {
                  await db.query('SELECT 1');
                },
              ]
            : []),
        ),
        FeatureModule,
      ],
    };
  }
}
