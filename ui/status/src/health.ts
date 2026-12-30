import type { Health } from '@starter/protocol';
export async function health(): Promise<Health> {
  const res = await fetch('/health/ready', { signal: AbortSignal.timeout(5000) });
  if (!res.ok || (await res.json()).status !== 'ok') return { status: 'unavailable' };
  return { status: 'ok' };
}
