import {createHmac} from 'node:crypto';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {Monei} from '@monei-js/node-sdk';

const API_KEY = 'mk_test_0000000000000000000000000000000000000000';
const SIGNING_SECRET = 'mksec_test';
const env = {};
vi.mock('../../lib/monei.js', () => ({monei: new Monei(API_KEY), env}));

const {POST} = await import('./callback.js');

const BODY = '{"id":"pay_1","status":"SUCCEEDED"}';

const post = (signatures) => {
  const t = Math.floor(Date.now() / 1000);
  const parts = Object.entries(signatures).map(
    ([version, key]) => `${version}=${createHmac('sha256', key).update(`${t}.${BODY}`).digest('hex')}`
  );
  const headers = {'monei-signature': [`t=${t}`, ...parts].join(',')};
  return POST({request: new Request('https://demo.example/api/callback', {method: 'POST', body: BODY, headers})});
};

describe('callback signature', () => {
  beforeEach(() => {
    env.MONEI_SIGNING_SECRET = SIGNING_SECRET;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  // MONEI signs `v1` with the account's default key, which a server with a scoped key does not have.
  it('accepts the scoped key’s own signature next to a v1 it cannot check', async () => {
    expect((await post({v1: 'the-default-account-key', v2: SIGNING_SECRET})).status).toBe(200);
  });

  it('refuses a forged signature', async () => {
    expect((await post({v1: 'the-default-account-key', v2: 'mksec_other'})).status).toBe(401);
  });

  it('still accepts the default key without a signing secret', async () => {
    delete env.MONEI_SIGNING_SECRET;
    expect((await post({v1: API_KEY})).status).toBe(200);
  });
});
