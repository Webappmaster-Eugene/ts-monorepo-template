export function settings(env: NodeJS.ProcessEnv) {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
  const url = env.DATABASE_URL;
  if (url && !/^postgres(ql)?:$/.test(new URL(url).protocol)) throw Error('Invalid DATABASE_URL');
  function flag(value: string | undefined) {
    if (value !== undefined && value !== 'true' && value !== 'false')
      throw Error('Expected true or false');
    return value === 'true';
  }
  return { port, url, docs: flag(env.DOCS_ENABLED), console: flag(env.CONSOLE_ENABLED) };
}
