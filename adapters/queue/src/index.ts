import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { currentId, requestId, withRequest } from '@starter/request-scope';
export function job<T>(payload: T) {
  return { payload, requestId: currentId() ?? requestId() };
}
export function openQueue<T>(name: string, url: string) {
  const connection = new Redis(url, { maxRetriesPerRequest: 1 });
  const queue = new Queue<ReturnType<typeof job<T>>>(name, { connection });
  return {
    queue,
    async close() {
      await queue.close();
      await connection.quit();
    },
  };
}
export function startWorker<T>(name: string, url: string, handle: (payload: T) => Promise<void>) {
  const connection = new Redis(url, { maxRetriesPerRequest: null });
  const worker = new Worker<ReturnType<typeof job<T>>>(
    name,
    ({ data }) => withRequest(() => handle(data.payload), data.requestId),
    { connection },
  );
  return {
    worker,
    async close() {
      await worker.close();
      await connection.quit();
    },
  };
}
