export interface HealthResponse {
  status: 'ok';
}

export function handleHealth(): HealthResponse {
  return { status: 'ok' };
}
