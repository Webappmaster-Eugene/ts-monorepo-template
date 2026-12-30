import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { currentId, withRequest } from '@starter/request-scope';
import { job, openQueue, startWorker } from '../src';

const redisTest = process.env.TEST_REDIS_URL ? test : test.skip;
redisTest(
  'a Redis worker restores the request context',
  async () => {
    const url = process.env.TEST_REDIS_URL!;
    const name = 'verify-' + randomUUID();
    const producer = openQueue<string>(name, url);
    const seen: string[] = [];
    const consumer = startWorker<string>(name, url, async (payload) => {
      seen.push(payload, currentId() ?? '');
    });
    try {
      await consumer.worker.waitUntilReady();
      const done = once(consumer.worker, 'completed', { signal: AbortSignal.timeout(8000) });
      await withRequest(
        () => producer.queue.add('probe', job('ping'), { removeOnComplete: true }),
        'integration',
      );
      await done;
      expect(seen).toEqual(['ping', 'integration']);
    } finally {
      await consumer.close();
      await producer.close();
    }
  },
  15000,
);
