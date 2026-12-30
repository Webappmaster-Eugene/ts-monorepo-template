export interface Health {
  status: 'ok' | 'unavailable';
}
export interface Failure {
  statusCode: number;
  message: string;
  requestId: string;
}
export interface Envelope<T = unknown> {
  id: string;
  type: string;
  payload: T;
  requestId: string;
  timestamp: string;
}
