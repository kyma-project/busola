import { describe, it, expect } from 'vitest';
import { parseYamlResources } from './helpers';

describe('parseYamlResources', () => {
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
    const result = parseYamlResources(yaml);

    expect(result.files?.map((f) => f?.metadata.name)).toEqual(['a', 'b']);
    expect(result.error).toBeUndefined();
    expect(result.errorKey).toBeUndefined();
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
    const { error } = parseYamlResources('a: [1');

    expect(error).toMatch(/^unexpected end of the stream/);
    expect(error).not.toContain('\n');
  });
});
