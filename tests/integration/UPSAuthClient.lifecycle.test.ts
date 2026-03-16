import { InMemoryHttpClient } from '../support/InMemoryHttpClient';
import { UPSAuthClient } from '../../src/carriers/ups/UPSAuthClient';

describe('UPSAuthClient lifecycle', () => {
  beforeEach(() => {
    process.env.UPS_CLIENT_ID = 'id';
    process.env.UPS_CLIENT_SECRET = 'secret';
    process.env.UPS_ACCOUNT_NUMBER = 'account';
    process.env.UPS_OAUTH_URL = 'https://example.com/oauth';
    process.env.UPS_BASE_URL = 'https://example.com/api';
    process.env.UPS_TIMEOUT_MS = '5000';
  });

  it('acquires and reuses token until expiry', async () => {
    const httpClient = new InMemoryHttpClient();
    let callCount = 0;

    httpClient.addStub(
      (req) => req.url === 'https://example.com/oauth' && req.method === 'POST',
      {
        status: 200,
        headers: {},
        data: {
          token_type: 'Bearer',
          access_token: 'token-1',
          expires_in: 3600
        }
      }
    );

    const originalRequest = httpClient.request.bind(httpClient);
    httpClient.request = async (options) => {
      if (options.url === 'https://example.com/oauth') {
        callCount += 1;
      }
      return originalRequest(options);
    };

    const client = new UPSAuthClient(httpClient, {
      UPS_CLIENT_ID: 'id',
      UPS_CLIENT_SECRET: 'secret',
      UPS_ACCOUNT_NUMBER: 'account',
      UPS_OAUTH_URL: 'https://example.com/oauth',
      UPS_BASE_URL: 'https://example.com/api',
      UPS_TIMEOUT_MS: 5000,
      LOG_LEVEL: 'error'
    } as any);

    const first = await client.getAccessToken();
    const second = await client.getAccessToken();

    expect(first).toBe('token-1');
    expect(second).toBe('token-1');
    expect(callCount).toBe(1);
  });
});

