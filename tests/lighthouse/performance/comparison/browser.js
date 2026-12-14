// These functions are self-contained so Playwright can serialize them into the
// page and Cypress can call them with the AUT window. Never time the runner queue.
export function seedBrowser({ cluster, win = window }) {
  win.localStorage.clear();
  win.sessionStorage.clear();
  win.localStorage.setItem(
    'busola.clusters',
    JSON.stringify({ perf: cluster }),
  );
  win.localStorage.setItem('busola.current-cluster-name', 'perf');
}

export function armFlow({ flow, win = window }) {
  win.__disposeFlow?.();
  win.__flowSample = null;
  let frame;
  let readyOnPreviousFrame = false;
  const startMark = `${flow.id}:start`;
  const endMark = `${flow.id}:ready`;
  win.performance.clearMarks(startMark);
  win.performance.clearMarks(endMark);
  win.performance.clearMeasures(flow.id);

  const isReady = () =>
    win.location.pathname === `${flow.path}/${flow.name}` &&
    [...win.document.querySelectorAll('ui5-title')].some(
      (title) => title.innerText.trim() === flow.name,
    ) &&
    flow.markers.every((marker) =>
      win.document.body.innerText.includes(marker),
    );

  const dispose = () => {
    win.document.removeEventListener('click', onClick, true);
    win.cancelAnimationFrame(frame);
  };
  const check = () => {
    const ready = isReady();
    // Two consecutive frames provide a paint opportunity and reject transient
    // readiness. This is sampled UI readiness, not an exact paint timestamp.
    if (ready && readyOnPreviousFrame) {
      win.performance.mark(endMark);
      const { duration } = win.performance.measure(flow.id, startMark, endMark);
      win.__flowSample = { id: flow.id, durationMs: duration };
      dispose();
      return;
    }
    readyOnPreviousFrame = ready;
    frame = win.requestAnimationFrame(check);
  };
  const onClick = (event) => {
    const clickedRow = event
      .composedPath()
      .some(
        (element) =>
          element.matches?.('ui5-table-row') &&
          element.innerText.includes(flow.name),
      );
    if (!clickedRow) return;
    win.performance.mark(startMark);
    win.document.removeEventListener('click', onClick, true);
    frame = win.requestAnimationFrame(check);
  };

  if (isReady())
    throw new Error('Flow must start on the list, not stale details');
  win.__disposeFlow = dispose;
  win.document.addEventListener('click', onClick, true);
}
