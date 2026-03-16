import 'dotenv/config';
import { AxiosHttpClient } from '../http/AxiosHttpClient';
import { loadConfig } from '../config';
import { ConsoleLogger } from '../logging/Logger';
import { UPSAuthClient } from '../carriers/ups/UPSAuthClient';
import { UPSRatesClient } from '../carriers/ups/UPSRatesClient';
import { RatingService } from '../service/RatingService';
import { Carrier } from '../domain/types';
import type { RateRequest } from '../domain/types';

async function main() {
  const config = loadConfig();
  const logger = new ConsoleLogger(config.LOG_LEVEL);
  const httpClient = new AxiosHttpClient();
  const authClient = new UPSAuthClient(httpClient, config, logger);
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
        dimensions: { length: 10, width: 5, height: 3, unit: 'IN' },
        weight: { value: 2, unit: 'LBS' }
      }
    ]
  };

  const quotes = await service.shopRates(request);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(quotes, null, 2));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exitCode = 1;
});

