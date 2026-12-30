import { consume, event } from './index';
import { currentId, withRequest } from '@starter/request-scope';
test('passes context and routes failures to a separate destination', async () => {
  const msg = withRequest(() => event('test', null), 'original');
  const dead = { publish: jest.fn(), close: jest.fn() };
  await consume(
    msg,
    async () => {
      expect(currentId()).toBe('original');
    },
    dead,
  );
  expect(dead.publish).not.toHaveBeenCalled();
  await consume(
    msg,
    async () => {
      throw Error();
    },
    dead,
  );
  expect(dead.publish).toHaveBeenCalledWith(msg);
  dead.publish.mockRejectedValueOnce(Error('offline'));
  await expect(
    consume(
      msg,
      async () => {
        throw Error();
      },
      dead,
    ),
  ).rejects.toThrow('offline');
});
