export function unwrapResponse({ data, error }) {
  if (error) throw error;
  return data;
}

export function requireResponse(response) {
  const data = unwrapResponse(response);
  if (data !== null && data !== undefined) return data;
  const error = new Error('NOT_FOUND');
  error.code = 'P0002';
  throw error;
}
