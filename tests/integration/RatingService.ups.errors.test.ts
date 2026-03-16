import { RatingService } from '../../src/service/RatingService';
import { InMemoryHttpClient } from '../support/InMemoryHttpClient';
import { UPSAuthClient } from '../../src/carriers/ups/UPSAuthClient';
import { UPSRatesClient } from '../../src/carriers/ups/UPSRatesClient';
import { NullLogger } from '../../src/logging/Logger';
import { Carrier } from '../../src/domain/types';
import { CarrierError } from '../../src/domain/errors';

describe('RatingService with UPS (error paths)', () => {
  const logger = new NullLogger();

  beforeEach(() => {
    process.env.UPS_CLIENT_ID = 'id';
    process.env.UPS_CLIENT_SECRET = 'secret';
    process.env.UPS_ACCOUNT_NUMBER = 'account';
    process.env.UPS_OAUTH_URL = 'https://example.com/oauth';
    process.env.UPS_BASE_URL = 'https://example.com/api';
    process.env.UPS_TIMEOUT_MS = '5000';
  });

  function buildServiceWithHttpClient(httpClient: InMemoryHttpClient): RatingService {
    const authClient = new UPSAuthClient(httpClient, {
      UPS_CLIENT_ID: 'id',
      UPS_CLIENT_SECRET: 'secret',
      UPS_ACCOUNT_NUMBER: 'account',
      UPS_OAUTH_URL: 'https://example.com/oauth',
      UPS_BASE_URL: 'https://example.com/api',
      UPS_TIMEOUT_MS: 5000,
      LOG_LEVEL: 'error'
    } as any);

    const upsClient = new UPSRatesClient(httpClient, authClient, logger);
    const clients = new Map();
    clients.set(Carrier.UPS, upsClient);
    return new RatingService(clients as any, { defaultCarrier: Carrier.UPS });
  }

  const baseRequest = {
    origin: {
      line1: '123 Main St',
      city: 'Seattle',
      postalCode: '98101',
      country: 'US'
    },
    destination: {
      line1: '500 Market St',
      city: 'San Francisco',
      postalCode: '94105',
      country: 'US'
    },
    packages: [
      {
        dimensions: { length: 10, width: 5, height: 3, unit: 'IN' },
        weight: { value: 2, unit: 'LBS' }
      }
    ]
  };

  it('maps 4xx errors to structured carrier errors', async () => {
    const httpClient = new InMemoryHttpClient();

    httpClient.addStub(
      (req) => req.url === 'https://example.com/oauth',
      { status: 200, headers: {}, data: { token_type: 'Bearer', access_token: 'x', expires_in: 3600 } }
    );

    httpClient.addErrorStub(
      (req) => req.url === 'https://example.com/api/rating/v1/rates',
      { status: 400, data: { error: 'Bad Request' } }
    );

    const service = buildServiceWithHttpClient(httpClient);

    await expect(service.shopRates(baseRequest as any)).rejects.toBeInstanceOf(CarrierError);
  });

  it('handles malformed JSON as bad response', async () => {
    const httpClient = new InMemoryHttpClient();

    httpClient.addStub(
      (req) => req.url === 'https://example.com/oauth',
      { status: 200, headers: {}, data: { token_type: 'Bearer', access_token: 'x', expires_in: 3600 } }
    );

    httpClient.addStub(
      (req) => req.url === 'https://example.com/api/rating/v1/rates',
      {
        status: 200,
        headers: {},
        data: { unexpected: 'shape' }
      }
    );

    const service = buildServiceWithHttpClient(httpClient);

    await expect(service.shopRates(baseRequest as any)).rejects.toBeInstanceOf(CarrierError);
  });
});

