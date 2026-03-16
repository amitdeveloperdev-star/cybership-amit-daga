import { z } from 'zod';
import type {
  Address,
  Money,
  Package,
  PackageDimensions,
  PackageWeight,
  RateRequest,
  RateQuote,
  ServiceLevel,
  ServiceLevelCode
} from './types';
import { Carrier } from './types';

export const countryCodeSchema = z.string().min(2).max(2);

export const addressSchema: z.ZodType<Address> = z.object({
  name: z.string().min(1).optional(),
  company: z.string().min(1).optional(),
  line1: z.string().min(1),
  line2: z.string().min(1).optional(),
  city: z.string().min(1),
  stateProvince: z.string().min(1).optional(),
  postalCode: z.string().min(1),
  country: countryCodeSchema,
  residential: z.boolean().optional()
});

export const moneySchema: z.ZodType<Money> = z.object({
  amount: z.number().nonnegative(),
  currency: z.string().min(3).max(3)
});

export const packageDimensionsSchema: z.ZodType<PackageDimensions> = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  unit: z.enum(['IN', 'CM'])
});

export const packageWeightSchema: z.ZodType<PackageWeight> = z.object({
  value: z.number().positive(),
  unit: z.enum(['LBS', 'KGS'])
});

export const packageSchema: z.ZodType<Package> = z.object({
  id: z.string().min(1).optional(),
  dimensions: packageDimensionsSchema,
  weight: packageWeightSchema,
  declaredValue: moneySchema.optional()
});

export const serviceLevelCodeSchema: z.ZodType<ServiceLevelCode> = z.enum([
  'GROUND',
  'EXPRESS',
  'EXPRESS_SAVER',
  'NEXT_DAY',
  'SECOND_DAY',
  'STANDARD',
  'ECONOMY'
]);

export const carrierNameSchema = z.nativeEnum(Carrier);

export const serviceLevelSchema: z.ZodType<ServiceLevel> = z.object({
  code: serviceLevelCodeSchema,
  carrierCode: z.string().min(1).optional(),
  description: z.string().min(1).optional()
});

export const rateRequestSchema: z.ZodType<RateRequest> = z.object({
  carrier: carrierNameSchema,
  origin: addressSchema,
  destination: addressSchema,
  packages: z.array(packageSchema).min(1),
  serviceLevel: serviceLevelCodeSchema.optional(),
  pickupDate: z.string().optional(),
  currency: z.string().min(3).max(3).optional()
});

export const rateQuoteSchema: z.ZodType<RateQuote> = z.object({
  carrier: carrierNameSchema,
  serviceLevel: serviceLevelSchema,
  totalCharge: moneySchema,
  baseCharge: moneySchema,
  surcharges: z.array(moneySchema).optional(),
  estimatedTransitDays: z.number().int().positive().optional(),
  deliveryDate: z.string().optional(),
  currency: z.string().min(3).max(3),
  carrierMetadata: z.record(z.unknown()).optional()
});

export function validateRateRequest(input: unknown): RateRequest {
  return rateRequestSchema.parse(input);
}

