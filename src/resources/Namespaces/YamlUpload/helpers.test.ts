import { afterEach, describe, it, expect, vi } from 'vitest';
import jsyaml from 'js-yaml';
import { parseYamlResources } from './helpers';

describe('parseYamlResources', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns all documents of a multi-document YAML', () => {
    const yaml = `apiVersion: v1
kind: ConfigMap
metadata:
  name: a
---
apiVersion: v1
kind: Secret
metadata:
  name: b
`;
    expect(parseYamlResources(yaml)).toEqual({
      files: [
        { apiVersion: 'v1', kind: 'ConfigMap', metadata: { name: 'a' } },
        { apiVersion: 'v1', kind: 'Secret', metadata: { name: 'b' } },
      ],
    });
  });

  it('accepts empty documents', () => {
    const yaml = `apiVersion: v1
kind: ConfigMap
metadata:
  name: a
---
`;
    expect(parseYamlResources(yaml)).toEqual({
      files: [
        { apiVersion: 'v1', kind: 'ConfigMap', metadata: { name: 'a' } },
        null,
      ],
    });
  });

  it('rejects a document that is not an object', () => {
    expect(parseYamlResources('just a string')).toEqual({
      errorKey: 'clusters.wizard.not-an-object',
    });
  });

  it('rejects an object that is not a Kubernetes resource', () => {
    expect(parseYamlResources('foo: bar')).toEqual({
      errorKey: 'upload-yaml.messages.not-a-k8s-resource',
    });
  });

  it('returns only the first line of a syntax error', () => {
    // `.` does not match newlines, so this also rejects a multi-line message.
    expect(parseYamlResources('a: [1')).toEqual({
      error: expect.stringMatching(/^unexpected end of the stream.*$/),
    });
  });

  it('returns a single-line error message unchanged', () => {
    vi.spyOn(jsyaml, 'loadAll').mockImplementation(() => {
      throw new Error('single-line message');
    });

    expect(parseYamlResources('a: 1')).toEqual({
      error: 'single-line message',
    });
  });
});
