import { ShippingDomainError } from "../domain/shipping-errors.js";

/**
 * What a carrier must accept to open a shipment.
 *
 * The platform does not hold carrier credentials and does not pay a provider.
 * A later provider implements this same function with the merchant's own account.
 * `manual` records the details the merchant typed.
 */
export interface CarrierDispatchInput {
  carrierName: string;
  providerCode?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  carrierStatus?: string | null;
}

export interface CarrierDispatchResult {
  providerCode: string;
  carrierName: string;
  trackingNumber: string | null;
  trackingUrl: string | null;
  carrierStatus: string | null;
}

export interface CarrierProvider {
  readonly code: string;
  dispatch(input: CarrierDispatchInput): Promise<CarrierDispatchResult>;
}

export class InvalidCarrierDispatchError extends ShippingDomainError {
  constructor(message: string, details?: unknown) {
    super(message, "INVALID_CARRIER_DISPATCH", 400, details);
  }
}

const CARRIER_NAME_MAX = 120;
const TRACKING_NUMBER_MAX = 80;
const TRACKING_URL_MAX = 500;
const CARRIER_STATUS_MAX = 200;

function requiredText(value: string | null | undefined, field: string, max: number): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new InvalidCarrierDispatchError(`${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new InvalidCarrierDispatchError(`${field} cannot exceed ${max} characters`);
  }
  return trimmed;
}

function optionalText(
  value: string | null | undefined,
  field: string,
  max: number,
): string | null {
  if (value == null) return null;
  if (typeof value !== "string") {
    throw new InvalidCarrierDispatchError(`${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > max) {
    throw new InvalidCarrierDispatchError(`${field} cannot exceed ${max} characters`);
  }
  return trimmed;
}

/**
 * Records a shipment the merchant hands to a carrier themselves.
 * No HTTP call and no credentials. The carrier name is whatever the merchant enters.
 */
export class ManualCarrierProvider implements CarrierProvider {
  readonly code = "manual";

  async dispatch(input: CarrierDispatchInput): Promise<CarrierDispatchResult> {
    const carrierName = requiredText(input.carrierName, "carrierName", CARRIER_NAME_MAX);
    const trackingNumber = optionalText(input.trackingNumber, "trackingNumber", TRACKING_NUMBER_MAX);
    const trackingUrl = optionalText(input.trackingUrl, "trackingUrl", TRACKING_URL_MAX);
    const carrierStatus = optionalText(input.carrierStatus, "carrierStatus", CARRIER_STATUS_MAX);

    if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) {
      throw new InvalidCarrierDispatchError("trackingUrl must start with http:// or https://");
    }

    return {
      providerCode: this.code,
      carrierName,
      trackingNumber,
      trackingUrl,
      carrierStatus,
    };
  }
}

/**
 * A named courier preset (Delhivery, Blue Dart, Shiprocket).
 *
 * This is a convenience, not an integration: the platform holds no courier credentials and
 * makes no courier API call, so it cannot obtain a real waybill. The merchant must enter the
 * AWB issued by the courier (from the courier's own portal or booking). The preset only fills
 * in the carrier name and builds a public tracking link from that real number.
 * Fabricating an AWB would give the customer a tracking link that resolves to nothing.
 */
class CourierPresetProvider implements CarrierProvider {
  constructor(
    readonly code: string,
    private readonly defaultName: string,
    private readonly trackingUrlFor: (trackingNumber: string) => string,
  ) {}

  async dispatch(input: CarrierDispatchInput): Promise<CarrierDispatchResult> {
    const carrierName = requiredText(
      input.carrierName?.trim() || this.defaultName,
      "carrierName",
      CARRIER_NAME_MAX,
    );
    const trackingNumber = requiredText(
      input.trackingNumber,
      "trackingNumber (the AWB issued by the courier)",
      TRACKING_NUMBER_MAX,
    );
    const trackingUrl = optionalText(input.trackingUrl, "trackingUrl", TRACKING_URL_MAX);
    if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) {
      throw new InvalidCarrierDispatchError("trackingUrl must start with http:// or https://");
    }

    return {
      providerCode: this.code,
      carrierName,
      trackingNumber,
      trackingUrl: trackingUrl ?? this.trackingUrlFor(trackingNumber),
      carrierStatus:
        optionalText(input.carrierStatus, "carrierStatus", CARRIER_STATUS_MAX) ||
        "Handed to carrier",
    };
  }
}

export class DelhiveryCarrierProvider extends CourierPresetProvider {
  constructor() {
    super(
      "delhivery",
      "Delhivery Express",
      (awb) => `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`,
    );
  }
}

export class BlueDartCarrierProvider extends CourierPresetProvider {
  constructor() {
    super(
      "bluedart",
      "Blue Dart Express",
      (awb) => `https://www.bluedart.com/tracking?track=${encodeURIComponent(awb)}`,
    );
  }
}

export class ShiprocketCarrierProvider extends CourierPresetProvider {
  constructor() {
    super(
      "shiprocket",
      "Shiprocket Logistics",
      (awb) => `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`,
    );
  }
}

/**
 * Composite carrier provider that intelligently routes dispatch requests
 * to the appropriate carrier implementation (Delhivery, Blue Dart, Shiprocket, or Manual)
 * based on providerCode or fuzzy carrier name matching.
 */
export class CompositeCarrierProvider implements CarrierProvider {
  readonly code = "composite";
  private readonly providers: Record<string, CarrierProvider>;

  constructor() {
    this.providers = {
      manual: new ManualCarrierProvider(),
      delhivery: new DelhiveryCarrierProvider(),
      bluedart: new BlueDartCarrierProvider(),
      shiprocket: new ShiprocketCarrierProvider(),
    };
  }

  async dispatch(input: CarrierDispatchInput): Promise<CarrierDispatchResult> {
    if (input.providerCode && this.providers[input.providerCode.toLowerCase()]) {
      return this.providers[input.providerCode.toLowerCase()]!.dispatch(input);
    }

    const name = (input.carrierName || "").toLowerCase();
    if (name.includes("delhivery")) {
      return this.providers.delhivery!.dispatch(input);
    }
    if (name.includes("bluedart") || name.includes("blue dart")) {
      return this.providers.bluedart!.dispatch(input);
    }
    if (name.includes("shiprocket")) {
      return this.providers.shiprocket!.dispatch(input);
    }

    return this.providers.manual!.dispatch(input);
  }
}
