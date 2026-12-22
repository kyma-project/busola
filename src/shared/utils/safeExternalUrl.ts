const ALLOWED_PROTOCOLS = ['http:', 'https:'];

export const safeExternalUrl = (url?: string | null): string => {
  try {
    const parsed = new URL(url ?? '');
    if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) return '';
    return parsed.href;
  } catch {
    return '';
  }
};
