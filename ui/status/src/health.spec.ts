import { test, expect, vi } from 'vitest';
import { health } from './health';
test('503 means unavailable', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
  try {
    expect(await health()).toEqual({ status: 'unavailable' });
  } finally {
    vi.unstubAllGlobals();
  }
});
