import { parseUserInputIntCommandLib } from 'components/App/BusolaTerminal/helpers';
import { describe, expect, it } from 'vitest';

describe('parseUserInputIntoCommand', () => {
  type Case = {
    description: string;
    input: string;
    expected: { cmd: string; args: string[] };
  };
  const cases: Case[] = [
    {
      description: 'empty input',
      input: '',
      expected: {
        cmd: '',
        args: [],
      },
    },
    {
      description: 'simple sh, no args',
      input: 'sh',
      expected: {
        cmd: 'sh',
        args: [],
      },
    },
    {
      description: 'single string arg in quote',
      input: "sh -c 'echo'",
      expected: {
        cmd: 'sh',
        args: ['-c', 'echo'],
      },
    },
    {
      description: 'double string arg in quote',
      input: "sh -c 'echo test'",
      expected: {
        cmd: 'sh',
        args: ['-c', 'echo test'],
      },
    },
    {
      description: 'double space',
      input: 'sh -c  a',
      expected: {
        cmd: 'sh',
        args: ['-c', 'a'],
      },
    },
    {
      description: 'parse command with bash operators and variables',
      input: "sh -c 'cat /etc/hostname | grep -o . > /tmp/out && echo $HOME'",
      expected: {
        cmd: 'sh',
        args: ['-c', 'cat /etc/hostname | grep -o . > /tmp/out && echo $HOME'],
      },
    },
  ];

  it.each(cases)('$description', ({ description, input, expected }) => {
    expect(parseUserInputIntCommandLib(input)).toEqual(expected);
  });
});
