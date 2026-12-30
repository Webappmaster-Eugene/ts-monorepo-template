import type { DataSource, EntityManager } from 'typeorm';
import type { Envelope } from '@starter/protocol';

export const createOutbox =
  'CREATE TABLE outbox (id uuid PRIMARY KEY, body jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now())';
export async function enqueue(tx: EntityManager, msg: Envelope) {
  if (!tx.queryRunner?.isTransactionActive) throw Error('An active transaction is required');
  await tx.query('INSERT INTO outbox (id,body) VALUES ($1,$2)', [msg.id, JSON.stringify(msg)]);
}
export function flushOne(db: DataSource, publisher: { publish(message: Envelope): Promise<void> }) {
  return db.transaction(async (tx) => {
    const [row]: { id: string; body: Envelope }[] = await tx.query(
      'SELECT id,body FROM outbox ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED',
    );
    if (!row) return false;
    await publisher.publish(row.body);
    await tx.query('DELETE FROM outbox WHERE id=$1', [row.id]);
    return true;
  });
}
