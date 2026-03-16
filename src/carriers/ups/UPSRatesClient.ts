import { z } from 'zod';
import type { HttpClient } from '../../http/HttpClient';
import { Carrier } from '../../domain/types';
import type { RateQuote, RateRequest, ServiceLevel } from '../../domain/types';
import type { UPSAuthClient } from './UPSAuthClient';
import type { Logger } from '../../logging/Logger';
import { BadResponseError } from '../../domain/errors';
import { mapHttpError } from '../../errors/mapper';
import { loadConfig } from '../../config';

const upsMonetaryValueSchema = z.object({
  currencyCode: z.string(),
  monetaryValue: z.string()
});

const upsChargeSchema = z.object({
  chargeType: z.string().optional(),
  chargeAmount: upsMonetaryValueSchema
});

const upsRatedShipmentSchema = z.object({
  service: z.object({
    code: z.string(),
    description: z.string().optional()
  }),
  totalCharges: upsMonetaryValueSchema,
  transportationCharges: upsMonetaryValueSchema.optional(),
  serviceOptionsCharges: upsMonetaryValueSchema.optional(),
  timeInTransit: z
    .object({
      daysInTransit: z.number().int().optional(),
      pickupDate: z.string().optional(),
      deliveryDate: z.string().optional()
    })
    .optional()
});

const upsRatingResponseSchema = z.object({
  rateResponse: z.object({
    ratedShipment: z.array(upsRatedShipmentSchema)
  })
});

type UpsRatingResponse = z.infer<typeof upsRatingResponseSchema>;

export class UPSRatesClient {
  private readonly httpClient: HttpClient;
  private readonly authClient: UPSAuthClient;
  private readonly logger?: Logger;

  constructor(httpClient: HttpClient, authClient: UPSAuthClient, logger?: Logger) {
    this.httpClient = httpClient;
    this.authClient = authClient;
    this.logger = logger;
  }

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    const config = loadConfig();
    const token = await this.authClient.getAccessToken();

    const body = this.buildUpsRequestBody(request, config.UPS_ACCOUNT_NUMBER);

    this.logger?.debug('Sending UPS rating request', { body });

    try {
      const response = await this.httpClient.request<unknown>({
        method: 'POST',
        url: `${config.UPS_BASE_URL}/rating/v1/rates`,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        data: body,
        timeoutMs: config.UPS_TIMEOUT_MS
      });

      const parsed = upsRatingResponseSchema.safeParse(response.data);

      if (!parsed.success) {
        throw new BadResponseError('UPS rating response did not match the expected shape', {
          carrier: Carrier.UPS,
          httpStatus: response.status,
          raw: response.data
        });
      }

      const payload: UpsRatingResponse = parsed.data;
      return this.mapToRateQuotes(payload);
    } catch (error) {
      if (error instanceof BadResponseError) {
        this.logger?.error('UPS rating response validation failed', { error });
        throw error;
      }

      const mapped = mapHttpError(Carrier.UPS, error);
      this.logger?.error('UPS rating request failed', { error: mapped });
      throw mapped;
    }
  }

  private buildUpsRequestBody(request: RateRequest, accountNumber: string) {
    const firstPackage = request.packages[0];

    return {
      rateRequest: {
        customerClassification: {
          code: '01'
        },
        requestOptions: request.serviceLevel ? 'Rate' : 'Shop',
        pickupType: {
          code: '01'
        },
        shipment: {
          shipper: {
            name: request.origin.name,
            shipperNumber: accountNumber,
            address: {
              addressLine: [request.origin.line1, request.origin.line2].filter(Boolean),
              city: request.origin.city,
              stateProvinceCode: request.origin.stateProvince,
              postalCode: request.origin.postalCode,
              countryCode: request.origin.country
            }
          },
          shipTo: {
            name: request.destination.name,
            address: {
              addressLine: [request.destination.line1, request.destination.line2].filter(Boolean),
              city: request.destination.city,
              stateProvinceCode: request.destination.stateProvince,
              postalCode: request.destination.postalCode,
              countryCode: request.destination.country,
              residentialAddressIndicator: request.destination.residential ? 'Y' : undefined
            }
          },
          package: [
            {
              packagingType: {
                code: '02'
              },
              dimensions: {
                unitOfMeasurement: {
                  code: firstPackage.dimensions.unit
                },
                length: firstPackage.dimensions.length.toString(),
                width: firstPackage.dimensions.width.toString(),
                height: firstPackage.dimensions.height.toString()
              },
              packageWeight: {
                unitOfMeasurement: {
                  code: firstPackage.weight.unit
                },
                weight: firstPackage.weight.value.toString()
              }
            }
          ]
        }
      }
    };
  }

  private mapToRateQuotes(response: UpsRatingResponse): RateQuote[] {
    return response.rateResponse.ratedShipment.map((shipment) => {
      const service: ServiceLevel = {
        code: 'GROUND',
        carrierCode: shipment.service.code,
        description: shipment.service.description
      };

      const totalChargeAmount = Number(shipment.totalCharges.monetaryValue);
      const currency = shipment.totalCharges.currencyCode;

      const baseChargeAmount = Number(
        shipment.transportationCharges?.monetaryValue ?? shipment.totalCharges.monetaryValue
      );

      const estimatedTransitDays =
        shipment.timeInTransit && shipment.timeInTransit.daysInTransit
          ? shipment.timeInTransit.daysInTransit
          : undefined;

      return {
        carrier: Carrier.UPS,
        serviceLevel: service,
        totalCharge: {
          amount: totalChargeAmount,
          currency
        },
        baseCharge: {
          amount: baseChargeAmount,
          currency
        },
        surcharges: [],
        estimatedTransitDays,
        deliveryDate: shipment.timeInTransit?.deliveryDate,
        currency
      };
    });
  }
}

