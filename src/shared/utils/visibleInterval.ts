// setInterval that pauses while the browser tab is hidden, so background tabs
// don't keep polling. Shown again, it runs once a full interval has passed
// since the last run, so quick tab switches don't trigger extra requests.

type VisibleInterval = {
  callback: () => void;
  ms: number;
  lastRun: number;
  interval?: ReturnType<typeof setInterval>;
  resume?: ReturnType<typeof setTimeout>;
};

export type VisibleIntervalHandle = VisibleInterval;

const active = new Set<VisibleInterval>();

const isHidden = () => document.visibilityState === 'hidden';

function run(entry: VisibleInterval) {
  entry.lastRun = Date.now();
  entry.callback();
}

function stop(entry: VisibleInterval) {
  clearInterval(entry.interval);
  clearTimeout(entry.resume);
  entry.interval = undefined;
  entry.resume = undefined;
}

function start(entry: VisibleInterval) {
  const startInterval = () => {
    entry.interval = setInterval(() => run(entry), entry.ms);
  };
  const wait = entry.lastRun + entry.ms - Date.now();
  if (wait >= entry.ms) {
    startInterval();
    return;
  }
  entry.resume = setTimeout(
    () => {
      entry.resume = undefined;
      startInterval();
      run(entry);
    },
    Math.max(0, wait),
  );
}

function onVisibilityChange() {
  active.forEach((entry) => {
    stop(entry);
    if (!isHidden()) start(entry);
  });
}

export function setVisibleInterval(
  callback: () => void,
  ms: number,
): VisibleIntervalHandle {
  const entry: VisibleInterval = { callback, ms, lastRun: Date.now() };
  if (!active.size) {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  active.add(entry);
  if (!isHidden()) start(entry);
  return entry;
}

export function clearVisibleInterval(handle?: VisibleIntervalHandle | null) {
  if (!handle || !active.delete(handle)) return;
  stop(handle);
  if (!active.size) {
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }
}
