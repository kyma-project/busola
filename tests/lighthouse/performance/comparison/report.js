import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createFlows } from './fixtures.js';

export const reportDir = fileURLToPath(new URL('./reports/', import.meta.url));
export const viewport = { width: 1350, height: 940 };

export function readSettings(env = process.env) {
  const number = (key, fallback, minimum) => {
    const value = Number(env[key] ?? fallback);
    if (!Number.isInteger(value) || value < minimum)
      throw new Error(`Invalid ${key}: ${env[key]}`);
    return value;
  };
  return {
    samples: number('FLOW_SAMPLES', 5, 1),
    items: number('FLOW_ITEMS', 1000, 1),
    apiDelayMs: number('FLOW_API_DELAY_MS', 50, 0),
    port: number('FLOW_PORT', 8088, 1),
    viewport,
    mode: 'warm',
    fixtureVersion: 1,
  };
}

export function median(values) {
  if (
    !values.length ||
    values.some((value) => !Number.isFinite(value) || value <= 0)
  )
    throw new Error('Expected non-empty, positive timing samples');
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function clearReport(runner) {
  fs.rmSync(`${reportDir}/${runner}.json`, { force: true });
}

export function writeReport({ runner, browserVersion, flows, settings }) {
  const expected = createFlows(settings.items).map((flow) => flow.id);
  if (
    flows.length !== expected.length ||
    expected.some((id) => flows.filter((flow) => flow.id === id).length !== 1)
  )
    throw new Error('Missing or duplicate flows');
  const summarized = flows.map((flow) => {
    if (flow.durationsMs.length !== settings.samples)
      throw new Error(`Incomplete samples for ${flow.id}`);
    return { ...flow, medianMs: median(flow.durationsMs) };
  });
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(
    `${reportDir}/${runner}.json`,
    JSON.stringify(
      {
        runner,
        browserVersion,
        settings,
        generatedAt: new Date().toISOString(),
        flows: summarized,
      },
      null,
      2,
    ),
  );
}
