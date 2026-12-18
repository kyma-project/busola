import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';

// Disconnects the terminal after `timeoutMs` without user input. The timer is
// reset on every keystroke (`term.onData`) and disabled when `timeoutMs` is
// null or non-positive.
export function useInactivityTimeout(
  term: Terminal | null,
  timeoutMs: number | null,
  onTimeout: () => void,
) {
  const onTimeoutRef = useRef(onTimeout);
  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    if (!term || !timeoutMs || timeoutMs <= 0) return;

    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => onTimeoutRef.current(), timeoutMs);
    };

    reset();
    const disposable = term.onData(reset);

    return () => {
      clearTimeout(timer);
      disposable.dispose();
    };
  }, [term, timeoutMs]);
}
