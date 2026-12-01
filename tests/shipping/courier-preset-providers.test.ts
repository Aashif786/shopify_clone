import { describe, expect, it } from "vitest";
import {
  BlueDartCarrierProvider,
  CompositeCarrierProvider,
  DelhiveryCarrierProvider,
  InvalidCarrierDispatchError,
  ShiprocketCarrierProvider,
} from "../../modules/shipping/src/application/carrier-provider.js";

const presets = [
  { provider: new DelhiveryCarrierProvider(), code: "delhivery", host: "delhivery.com" },
  { provider: new BlueDartCarrierProvider(), code: "bluedart", host: "bluedart.com" },
  { provider: new ShiprocketCarrierProvider(), code: "shiprocket", host: "shiprocket.co" },
];

describe.each(presets)("$code courier preset", ({ provider, code, host }) => {
  it("refuses to dispatch without a courier-issued AWB instead of inventing one", async () => {
    await expect(provider.dispatch({ carrierName: "X" })).rejects.toBeInstanceOf(
      InvalidCarrierDispatchError,
    );
    await expect(
      provider.dispatch({ carrierName: "X", trackingNumber: "   " }),
    ).rejects.toBeInstanceOf(InvalidCarrierDispatchError);
  });

  it("keeps the merchant's AWB and builds a tracking link from it", async () => {
    const result = await provider.dispatch({
      carrierName: "",
      trackingNumber: " 1234 5/6 ",
    });
    expect(result.providerCode).toBe(code);
    expect(result.trackingNumber).toBe("1234 5/6");
    expect(result.trackingUrl).toContain(host);
    expect(result.trackingUrl).toContain(encodeURIComponent("1234 5/6"));
    expect(result.carrierStatus).toBe("Handed to carrier");
  });

  it("prefers an explicit tracking URL and still validates its scheme", async () => {
    const ok = await provider.dispatch({
      carrierName: "X",
      trackingNumber: "A1",
      trackingUrl: "https://track.example/A1",
    });
    expect(ok.trackingUrl).toBe("https://track.example/A1");

    await expect(
      provider.dispatch({
        carrierName: "X",
        trackingNumber: "A1",
        trackingUrl: "javascript:alert(1)",
      }),
    ).rejects.toBeInstanceOf(InvalidCarrierDispatchError);
  });
});

describe("CompositeCarrierProvider", () => {
  const composite = new CompositeCarrierProvider();

  it("routes by provider code and never generates a tracking number", async () => {
    await expect(
      composite.dispatch({ carrierName: "Delhivery Express", providerCode: "delhivery" }),
    ).rejects.toBeInstanceOf(InvalidCarrierDispatchError);

    const manual = await composite.dispatch({ carrierName: "Local Courier" });
    expect(manual.providerCode).toBe("manual");
    expect(manual.trackingNumber).toBeNull();
  });
});
