import { describe, expect, it } from "vitest";
import {
  calculateBillTotal,
  calculateDeliveryFare,
  isCollegeEmail,
} from "./pricing.js";

describe("CampusRider pricing", () => {
  it("adds the extra-item fee for itemsCount greater than one", () => {
    const fare = calculateDeliveryFare({
      baseFareInr: 20,
      itemsCount: 3,
      extraItemFeeInr: 5,
      rainMode: false,
      rainSurchargeInr: 10,
    });

    expect(fare.extraItemsFeeInr).toBe(10);
    expect(fare.totalFareInr).toBe(30);
  });

  it("applies rain/snow surcharge only when rainMode is true", () => {
    const normal = calculateDeliveryFare({
      baseFareInr: 20,
      itemsCount: 1,
      extraItemFeeInr: 5,
      rainMode: false,
      rainSurchargeInr: 10,
    });
    const rainy = calculateDeliveryFare({
      baseFareInr: 20,
      itemsCount: 1,
      extraItemFeeInr: 5,
      rainMode: true,
      rainSurchargeInr: 10,
    });

    expect(normal.rainSurchargeInr).toBe(0);
    expect(normal.totalFareInr).toBe(20);
    expect(rainy.rainSurchargeInr).toBe(10);
    expect(rainy.totalFareInr).toBe(30);
  });

  it("calculates Canteen and Outside Shop bill totals server-side", () => {
    const bill = calculateBillTotal([
      { qty: 2, unitPriceInr: 25 },
      { qty: 1, unitPriceInr: 80 },
    ], 25);

    expect(bill.subtotalInr).toBe(130);
    expect(bill.deliveryFeeInr).toBe(25);
    expect(bill.totalInr).toBe(155);
  });

  it("accepts NIT Srinagar college emails and rejects Gmail", () => {
    expect(isCollegeEmail("2023nitsgr777@nitsri.ac.in")).toBe(true);
    expect(isCollegeEmail(" 2023NITSGR12@nitsri.ac.in ")).toBe(true);
    expect(isCollegeEmail("abc@gmail.com")).toBe(false);
  });
});
