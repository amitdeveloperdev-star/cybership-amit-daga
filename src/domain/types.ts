export type CountryCode = string;

export interface Address {
  name?: string;
  company?: string;
  line1: string;
  line2?: string;
  city: string;
  stateProvince?: string;
  postalCode: string;
  country: CountryCode;
  residential?: boolean;
}

export interface PackageDimensions {
  length: number;
  width: number;
  height: number;
  unit: 'IN' | 'CM';
}

export interface PackageWeight {
  value: number;
  unit: 'LBS' | 'KGS';
}

export interface Package {
  id?: string;
  dimensions: PackageDimensions;
  weight: PackageWeight;
  declaredValue?: Money;
}

export type ServiceLevelCode =
  | 'GROUND'
  | 'EXPRESS'
  | 'EXPRESS_SAVER'
  | 'NEXT_DAY'
  | 'SECOND_DAY'
  | 'STANDARD'
  | 'ECONOMY';

export interface ServiceLevel {
  code: ServiceLevelCode;
  carrierCode?: string;
  description?: string;
}

export interface Money {
  amount: number;
  currency: string;
}

export enum Carrier {
  UPS = 'UPS'
}

export type CarrierName = Carrier;

export interface RateRequest {
  carrier: CarrierName;
  origin: Address;
  destination: Address;
  packages: Package[];
  serviceLevel?: ServiceLevelCode;
  pickupDate?: string;
  currency?: string;
}

export interface RateQuote {
  carrier: CarrierName;
  serviceLevel: ServiceLevel;
  totalCharge: Money;
  baseCharge: Money;
  surcharges?: Money[];
  estimatedTransitDays?: number;
  deliveryDate?: string;
  currency: string;
  carrierMetadata?: Record<string, unknown>;
}

