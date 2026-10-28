const SAFE_IMAGE_PROTOCOLS = new Set(['https:', 'blob:']);
const APP_BASE_URL = new URL('.', document.baseURI);

/** Retorna uma URL dentro da raiz atual da aplicação (`/` ou `/web/`). */
export function appUrl(relative = '') {
  return new URL(relative, APP_BASE_URL).href;
}

export function safeInternalPath(value, fallback = APP_BASE_URL.pathname) {
  try {
    const url = new URL(value, APP_BASE_URL);
    return url.origin === window.location.origin
      ? `${url.pathname}${url.search}${url.hash}`
      : fallback;
  } catch {
    return fallback;
  }
}

export function sanitizeImageUrl(value, fallback = 'assets/img/placeholder-animal.svg') {
  const fallbackUrl = new URL(fallback, APP_BASE_URL).href;
  try {
    const url = new URL(value, APP_BASE_URL);
    const isLocal = url.origin === window.location.origin;
    const isBlob = url.protocol === 'blob:';
    if (isLocal || isBlob || SAFE_IMAGE_PROTOCOLS.has(url.protocol)) {
      return url.href;
    }
  } catch {
    return fallbackUrl;
  }
  return fallbackUrl;
}

export function sanitizeExternalUrl(value, fallback = '#') {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : fallback;
  } catch {
    return fallback;
  }
}

export function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

export function updateQueryParams(values, { replace = true } = {}) {
  const url = new URL(window.location.href);
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, String(value));
    }
  });
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
}
