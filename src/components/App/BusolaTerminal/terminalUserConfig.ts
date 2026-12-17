export const TERMINAL_USER_CONFIG_KEY = 'busola.terminal.userConfig';

export type TerminalUserConfig = {
  image: string;
  entrypoint: string;
  inactivityTimeout: string;
  inactivityTimeoutUnit: string;
};

export function readTerminalUserConfig(): Partial<TerminalUserConfig> {
  try {
    const raw = localStorage.getItem(TERMINAL_USER_CONFIG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const { image, entrypoint, inactivityTimeout, inactivityTimeoutUnit } =
        parsed as Partial<TerminalUserConfig>;
      return {
        ...(typeof image === 'string' ? { image } : {}),
        ...(typeof entrypoint === 'string' ? { entrypoint } : {}),
        ...(typeof inactivityTimeout === 'string' ? { inactivityTimeout } : {}),
        ...(typeof inactivityTimeoutUnit === 'string'
          ? { inactivityTimeoutUnit }
          : {}),
      };
    }
    return {};
  } catch {
    return {};
  }
}

const UNIT_TO_MS: Record<string, number> = {
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
  month: 30 * 86_400_000,
  year: 365 * 86_400_000,
};

// Returns null for an invalid/non-positive value, which disables the timeout.
export function inactivityTimeoutToMs(
  value: string,
  unit: string,
): number | null {
  const amount = Number(value);
  const unitMs = UNIT_TO_MS[unit];
  if (!Number.isFinite(amount) || amount <= 0 || !unitMs) return null;
  return amount * unitMs;
}

export function writeTerminalUserConfig(cfg: TerminalUserConfig): void {
  try {
    localStorage.setItem(TERMINAL_USER_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // storage unavailable (private mode / quota) — non-fatal
  }
}
