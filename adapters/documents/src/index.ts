import { MongoClient, type ClientSession } from 'mongodb';
export function mongo(url: string) {
  return new MongoClient(url, { serverSelectionTimeoutMS: 3000 });
}
export function transaction<T>(
  client: MongoClient,
  action: (session: ClientSession) => Promise<T>,
) {
  return client.withSession((session) => session.withTransaction(() => action(session)));
}
