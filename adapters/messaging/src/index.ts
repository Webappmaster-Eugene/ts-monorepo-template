import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Envelope } from '@starter/protocol';
import { currentId, requestId, withRequest } from '@starter/request-scope';
import { connect } from 'amqplib';
import { Kafka } from 'kafkajs';

export function event<T>(type: string, payload: T): Envelope<T> {
  return {
    type,
    payload,
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    requestId: currentId() ?? requestId(),
  };
}
export interface Publisher {
  publish(message: Envelope): Promise<void>;
  close(): Promise<void>;
}
export async function rabbit(url: string, exchange: string): Promise<Publisher> {
  const connection = await connect(url);
  const channel = await connection.createConfirmChannel();
  await channel.assertExchange(exchange, 'topic', { durable: true });
  return {
    async publish(msg) {
      const ready = channel.publish(exchange, msg.type, Buffer.from(JSON.stringify(msg)), {
        persistent: true,
        messageId: msg.id,
        contentType: 'application/json',
      });
      if (!ready) await once(channel, 'drain');
      await channel.waitForConfirms();
    },
    async close() {
      await channel.close();
      await connection.close();
    },
  };
}
export async function kafka(brokers: string[], topic: string): Promise<Publisher> {
  const producer = new Kafka({ brokers }).producer();
  await producer.connect();
  return {
    async publish(msg) {
      await producer.send({ topic, messages: [{ key: msg.id, value: JSON.stringify(msg) }] });
    },
    close: () => producer.disconnect(),
  };
}
export async function consume<T>(
  msg: Envelope<T>,
  handle: (payload: T) => Promise<void>,
  deadLetters: Publisher,
) {
  await withRequest(async () => {
    try {
      await handle(msg.payload);
    } catch {
      await deadLetters.publish(msg);
    }
  }, msg.requestId);
}
