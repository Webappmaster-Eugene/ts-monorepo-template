import { fetch } from 'undici';
import {
  circuitBreaker,
  ConsecutiveBreaker,
  handleAll,
  retry,
  ExponentialBackoff,
  wrap,
} from 'cockatiel';
import { currentId } from '@starter/request-scope';
export function createReader(timeout = 2500) {
  const policy = wrap(
    circuitBreaker(handleAll, { halfOpenAfter: 15000, breaker: new ConsecutiveBreaker(5) }),
    retry(handleAll, { maxAttempts: 2, backoff: new ExponentialBackoff() }),
  );
  return (url: URL) =>
    policy.execute(async () => {
      const id = currentId();
      const response = await fetch(url, {
        headers: id ? { 'x-request-id': id } : {},
        signal: AbortSignal.timeout(timeout),
        redirect: 'error',
      });
      if (response.status >= 500) {
        await response.body?.cancel();
        throw new Error('Upstream returned ' + response.status);
      }
      return response;
    });
}
