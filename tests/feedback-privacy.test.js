// Feedback becomes an issue in a public repo, so it must not carry the
// submitter's email or IP address.
import { describe, expect, it, vi } from 'vitest';
import Module, { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// The AWS SDK comes with the Lambda runtime, so it is not installed here.
const load = Module._load;
Module._load = (id, ...rest) =>
  id === '@aws-sdk/client-secrets-manager'
    ? { SecretsManagerClient: class {}, GetSecretValueCommand: class {} }
    : load(id, ...rest);
const { _createHandler } = require('../lambda/feedback.js');
Module._load = load;

describe('feedback issue body', () => {
  it('omits the email and source IP', async () => {
    const create = vi.fn().mockResolvedValue({ data: { number: 42 } });
    const handler = _createHandler({
      smClient: { send: async () => ({ SecretString: '{"GITHUB_TOKEN":"test"}' }) },
      Octokit: class {
        rest = { issues: { create } };
      },
      checkRateLimit: () => ({ allowed: true }),
    });
    const res = await handler(
      {
        httpMethod: 'POST',
        headers: {},
        requestContext: { identity: { sourceIp: '203.0.113.77' } },
        body: JSON.stringify({
          type: 'bug',
          description: 'Something is broken here',
          email: 'a@example.com',
        }),
      },
      { awsRequestId: 'r' },
    );

    expect(res.statusCode).toBe(201);
    const { body } = create.mock.calls[0][0];
    expect(body).toContain('Something is broken here');
    expect(body).not.toContain('a@example.com');
    expect(body).not.toContain('203.0.113.77');
  });
});
