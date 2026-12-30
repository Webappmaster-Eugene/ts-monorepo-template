import { withRequest, currentId, requestId } from './index';
test('isolates concurrent requests', async () => {
  const ids = await Promise.all(
    ['one', 'two'].map((id) =>
      withRequest(async () => {
        await new Promise((resolve) => setImmediate(resolve));
        return currentId();
      }, id),
    ),
  );
  expect(ids).toEqual(['one', 'two']);
  expect(currentId()).toBeUndefined();
});
test('rejects unsafe input', () => expect(requestId('bad\nid')).toMatch(/^[a-f0-9-]{36}$/));
