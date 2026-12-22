export const TERMINAL_USER_CONFIG_KEY = 'busola.terminal.userConfig';

export type TerminalUserConfig = {
  image: string;
  entrypoint: string;
};

export function readTerminalUserConfig(): Partial<TerminalUserConfig> {
  try {
    const raw = localStorage.getItem(TERMINAL_USER_CONFIG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const { image, entrypoint } = parsed as Partial<TerminalUserConfig>;
      return {
        ...(typeof image === 'string' && image.trim() ? { image } : {}),
        ...(typeof entrypoint === 'string' && entrypoint.trim()
          ? { entrypoint }
          : {}),
      };
    }
    return {};
  } catch {
    return {};
  }
}

export function writeTerminalUserConfig(cfg: TerminalUserConfig): void {
  try {
    localStorage.setItem(TERMINAL_USER_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // storage unavailable (private mode / quota) — non-fatal
  }
}

export function clearTerminalUserConfig(): void {
  try {
    localStorage.removeItem(TERMINAL_USER_CONFIG_KEY);
  } catch {
    // storage unavailable (private mode / quota) — non-fatal
  }
}
