const CEP_SUGGESTION_FIELDS = Object.freeze(['estado', 'bairro', 'logradouro']);

export function mergeCepSuggestion(current = {}, suggestion = {}, snapshot = {}) {
  const merged = { ...current };
  for (const field of CEP_SUGGESTION_FIELDS) {
    const currentValue = String(current[field] ?? '').trim();
    const snapshotValue = String(snapshot[field] ?? '').trim();
    const suggestedValue = String(suggestion[field] ?? '').trim();
    const changedWhilePending = currentValue !== snapshotValue;
    if (!changedWhilePending && !currentValue && !snapshotValue && suggestedValue) {
      merged[field] = suggestedValue;
    }
  }
  return merged;
}

export function createLatestRequestGuard() {
  let latestToken = 0;
  return {
    begin() {
      latestToken += 1;
      return latestToken;
    },
    isLatest(token) {
      return token === latestToken;
    },
  };
}

export async function isCurrentAfter(pending, isCurrent) {
  await pending;
  return isCurrent();
}
