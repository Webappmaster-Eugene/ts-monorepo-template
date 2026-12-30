import { createServer } from 'node:http';
import { once } from 'node:events';
import { withRequest } from '@starter/request-scope';
import { createReader } from './index';
test('forwards correlation and returns 4xx without retry', async () => {
  let count = 0;
  const server = createServer((req, res) => {
    count++;
    res.writeHead(400).end(req.headers['x-request-id']);
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('Missing port');
    const response = await withRequest(
      () => createReader()(new URL('http://127.0.0.1:' + address.port)),
      'test',
    );
    expect(await response.text()).toBe('test');
    expect(count).toBe(1);
  } finally {
    server.close();
  }
});
