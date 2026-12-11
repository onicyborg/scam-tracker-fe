import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('pins the versioned echo contract', async () => {
  const contract = JSON.parse(await readFile(new URL('../contracts/echo-v1.json', import.meta.url), 'utf8'));
  assert.equal(contract.method, 'POST');
  assert.equal(contract.path, '/api/v1/foundation/echo');
  assert.equal(contract.response.requestId, 'uuid');
});
