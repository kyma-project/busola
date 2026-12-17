import { vi } from 'vitest';

// Returns a function that hides or shows the page the way a browser tab
// switch does. Undo with vi.restoreAllMocks().
export function mockPageVisibility() {
  let state: DocumentVisibilityState = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => state);
  return (next: DocumentVisibilityState) => {
    state = next;
    document.dispatchEvent(new Event('visibilitychange'));
  };
}
