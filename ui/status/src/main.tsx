import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { health } from './health';
import './style.css';

function Status() {
  const query = useQuery({
    queryKey: ['health'],
    queryFn: health,
    retry: false,
    refetchInterval: 30000,
  });
  const ready = query.isSuccess && query.data.status === 'ok';
  return (
    <section>
      <header>Service status</header>
      <h1 aria-live="polite" data-ready={ready}>
        {query.isPending ? 'Checking…' : ready ? 'Ready' : 'Unavailable'}
      </h1>
      <footer>
        <code>GET /health/ready</code>
        <button disabled={query.isFetching} onClick={() => query.refetch()}>
          Refresh
        </button>
      </footer>
    </section>
  );
}
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <BrowserRouter basename="/console">
      <Routes>
        <Route path="/" element={<Status />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
