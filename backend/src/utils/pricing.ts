export const COLLEGE_EMAIL_REGEX = /^\d{4}nitsgr\d+@nitsri\.ac\.in$/i;

export function isCollegeEmail(email: string): boolean {
  return COLLEGE_EMAIL_REGEX.test(email.trim());
}

export function calculateExtraItemFee(
  itemsCount: number,
  extraItemFeeInr: number,
): number {
  return (itemsCount - 1) * extraItemFeeInr;
}

export function calculateDeliveryFare(input: {
  baseFareInr: number;
  itemsCount: number;
  extraItemFeeInr: number;
  rainMode: boolean;
  rainSurchargeInr: number;
}) {
  const extraItemsFeeInr = calculateExtraItemFee(
    input.itemsCount,
    input.extraItemFeeInr,
  );
  const rainSurchargeInr = input.rainMode ? input.rainSurchargeInr : 0;
  return {
    baseFareInr: input.baseFareInr,
    extraItemsFeeInr,
    rainSurchargeInr,
    totalFareInr:
      input.baseFareInr + extraItemsFeeInr + rainSurchargeInr,
  };
}

export function calculateBillTotal(
  items: Array<{ qty: number; unitPriceInr: number }>,
  deliveryFeeInr: number,
) {
  const subtotalInr = items.reduce(
    (sum, item) => sum + item.qty * item.unitPriceInr,
    0,
  );
  return {
    subtotalInr,
    deliveryFeeInr,
    totalInr: subtotalInr + deliveryFeeInr,
  };
}
