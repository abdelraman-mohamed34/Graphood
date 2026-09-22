const ALLOWED_SCHEMES = new Set(["http:", "https:"]);

export function isAllowedUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return ALLOWED_SCHEMES.has(url.protocol);
  } catch {
    return false;
  }
}

export function isAllowedOrigin(value: string, allowedOrigins: readonly string[]): boolean {
  try {
    const candidate = new URL(value);
    if (!ALLOWED_SCHEMES.has(candidate.protocol)) return false;
    return allowedOrigins.some((allowed) => {
      const configured = new URL(allowed);
      return ALLOWED_SCHEMES.has(configured.protocol) && configured.origin === candidate.origin;
    });
  } catch {
    return false;
  }
}

export function isAllowedMessageOrigin(origin: string, allowedOrigins: readonly string[]): boolean {
  return isAllowedOrigin(origin, allowedOrigins);
}
