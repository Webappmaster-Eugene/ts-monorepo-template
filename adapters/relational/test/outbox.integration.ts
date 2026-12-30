import { DataSource } from 'typeorm';
import { createOutbox, enqueue, flushOne } from '../src';
const databaseTest = process.env.TEST_DATABASE_URL ? test : test.skip;

databaseTest(
  'rolls back changes and keeps unpublished messages available for retry',
  async () => {
    const source = await new DataSource({
      type: 'postgres',
      url: process.env.TEST_DATABASE_URL,
      poolSize: 1,
    }).initialize();
    try {
      // A single pooled session keeps this temporary table isolated from the real schema.
      await source.query(createOutbox.replace('CREATE TABLE', 'CREATE TEMPORARY TABLE'));
      const msg = {
        id: crypto.randomUUID(),
        type: 'probe',
        payload: null,
        requestId: 'test',
        timestamp: new Date().toISOString(),
      };
      const publisher = { publish: jest.fn(), close: jest.fn() };
      await expect(
        source.transaction(async (manager) => {
          await enqueue(manager, msg);
          throw Error('rollback');
        }),
      ).rejects.toThrow('rollback');
      expect(await flushOne(source, publisher)).toBe(false);
      await source.transaction((manager) => enqueue(manager, msg));
      publisher.publish.mockRejectedValueOnce(Error('offline'));
      await expect(flushOne(source, publisher)).rejects.toThrow('offline');
      expect(await flushOne(source, publisher)).toBe(true);
      expect(publisher.publish).toHaveBeenLastCalledWith(msg);
      expect(await flushOne(source, publisher)).toBe(false);
    } finally {
      await source.destroy();
    }
  },
  15000,
);
