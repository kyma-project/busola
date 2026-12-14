import { describe, expect, it } from 'vitest';
import { armFlow } from '../performance/comparison/browser.js';
import { createFixtureApi, createFlows } from '../performance/comparison/fixtures.js';
import { median, readSettings } from '../performance/comparison/report.js';

describe('user-flow comparison', () => {
  it('validates settings and timing samples', () => {
    expect(readSettings({}).samples).toBe(5);
    expect(() => readSettings({ FLOW_SAMPLES: '0' })).toThrow('FLOW_SAMPLES');
    expect(() => readSettings({ FLOW_ITEMS: 'NaN' })).toThrow('FLOW_ITEMS');
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(() => median([NaN])).toThrow();
    expect(() => median([])).toThrow();
  });

  it('uses exact list sizes and separate list/detail readiness values', () => {
    const api = createFixtureApi(10);
    const list = api(new URL('http://fixture/api/v1/namespaces/default/configmaps'), 'GET');
    expect(list.items).toHaveLength(10);
    expect(list.items[0].data.value).toBe('native-ready-0000');
    const item = api(new URL('http://fixture/apis/perf.busola.io/v1/namespaces/default/perfitems/perf-item-0000'), 'GET');
    expect(item.spec.value).toBe('extension-ready-0000');
    expect(createFlows(10)[1].markers).toContain('Related resources: 10');
  });

  it('starts on the matching click, rejects stale state, and waits for data/frames', () => {
    const flow = createFlows(10)[1];
    const frames = [];
    let onClick;
    let clock = 0;
    const marks = new Map();
    const win = {
      location: { pathname: flow.path },
      document: {
        body: { innerText: '' },
        querySelectorAll: () => [{ innerText: flow.name }],
        addEventListener: (_event, listener) => { onClick = listener; },
        removeEventListener: () => {},
      },
      performance: {
        clearMarks: () => {},
        clearMeasures: () => {},
        mark: (id) => marks.set(id, clock),
        measure: (_id, start, end) => ({ duration: marks.get(end) - marks.get(start) }),
      },
      requestAnimationFrame: (callback) => { frames.push(callback); return frames.length; },
      cancelAnimationFrame: () => {},
    };
    armFlow({ flow, win });
    clock = 100; // Time spent waiting in a runner before clicking is excluded.
    onClick({ composedPath: () => [] });
    expect(frames).toHaveLength(0);
    onClick({ composedPath: () => [{ matches: () => true, innerText: flow.name }] });
    win.location.pathname += `/${flow.name}`;
    win.document.body.innerText = flow.markers[0];
    clock = 150;
    frames.shift()();
    expect(win.__flowSample).toBeNull();
    win.document.body.innerText = flow.markers.join('\n');
    clock = 170;
    frames.shift()();
    expect(win.__flowSample).toBeNull();
    clock = 190;
    frames.shift()();
    expect(win.__flowSample).toEqual({ id: flow.id, durationMs: 90 });
    expect(() => armFlow({ flow, win })).toThrow('stale details');
  });
});
