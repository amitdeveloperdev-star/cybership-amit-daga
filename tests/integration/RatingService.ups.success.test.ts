import { RatingService } from '../../src/service/RatingService';
import { InMemoryHttpClient } from '../support/InMemoryHttpClient';
import { UPSAuthClient } from '../../src/carriers/ups/UPSAuthClient';
import { ConsoleLogger } from '../../src/logging/Logger';
import { upsOAuthSuccessBody } from '../fixtures/ups/oauthSuccess';
import { upsRatingSuccessBody } from '../fixtures/ups/ratingSuccess';
import { UPSRatesClient } from '../../src/carriers/ups/UPSRatesClient';
import { Carrier } from '../../src/domain/types';
import type { RateRequest } from '../../src/domain/types';

describe('RatingService with UPS (happy path)', () => {
  const logger = new ConsoleLogger('error');

  beforeEach(() => {
    process.env.UPS_CLIENT_ID = 'id';
    process.env.UPS_CLIENT_SECRET = 'secret';
    process.env.UPS_ACCOUNT_NUMBER = 'account';
    process.env.UPS_OAUTH_URL = 'https://example.com/oauth';
    process.env.UPS_BASE_URL = 'https://example.com/api';
    process.env.UPS_TIMEOUT_MS = '5000';
  });

  it('builds the UPS payload correctly and normalizes the response', async () => {
    const httpClient = new InMemoryHttpClient();

    httpClient.addStub(
      (req) => req.url === 'https://example.com/oauth' && req.method === 'POST',
      {
        status: 200,
        headers: {},
        data: upsOAuthSuccessBody
      }
    );

    let capturedRatingRequestBody: unknown;

    httpClient.addStub(
      (req) => req.url === 'https://example.com/api/rating/v1/rates' && req.method === 'POST',
      {
        status: 200,
        headers: {},
        data: upsRatingSuccessBody
      }
    );

    const originalRequest = httpClient.request.bind(httpClient);
    httpClient.request = async (options) => {
      if (options.url === 'https://example.com/api/rating/v1/rates') {
        capturedRatingRequestBody = options.data;
      }
      return originalRequest(options);
    };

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

    const service = new RatingService(clients as any, { defaultCarrier: Carrier.UPS });

    const request: Omit<RateRequest, 'carrier'> = {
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
          dimensions: {
            length: 10,
            width: 5,
            height: 3,
            unit: 'IN'
          },
          weight: {
            value: 2,
            unit: 'LBS'
          }
        }
      ]
    };

    const quotes = await service.shopRates(request);

    expect(capturedRatingRequestBody).toMatchObject({
      rateRequest: {
        shipment: {
          shipper: {
            address: {
              postalCode: '98101',
              countryCode: 'US'
            }
          },
          shipTo: {
            address: {
              postalCode: '94105',
              countryCode: 'US'
            }
          }
        }
      }
    });

    expect(quotes).toHaveLength(1);
    expect(quotes[0].carrier).toBe(Carrier.UPS);
    expect(quotes[0].totalCharge.amount).toBeCloseTo(12.34);
    expect(quotes[0].currency).toBe('USD');
    expect(quotes[0].estimatedTransitDays).toBe(3);
  });
});

