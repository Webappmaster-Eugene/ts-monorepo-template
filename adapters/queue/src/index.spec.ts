import { job } from './index';
import { withRequest } from '@starter/request-scope';
test('captures correlation at enqueue time', () =>
  expect(withRequest(() => job(null), 'task')).toEqual({ payload: null, requestId: 'task' }));
