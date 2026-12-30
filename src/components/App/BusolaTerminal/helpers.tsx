import { parse } from 'shell-quote';

export function parseUserInputIntCommandLib(command: string) {
  const result = parse(command);
  const asStrings = result.map((t) =>
    typeof t === 'string' ? t : 'op' in t ? t.op : '',
  );

  const cmd = asStrings[0] || '';
  const args = asStrings.slice(1);
  return { cmd, args };
}
