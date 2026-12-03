export interface PricingConfig {
  serviceFeeRate: number;
  weeklyDiscountRate: number;
  longTermDiscountRate: number;
  defaultDepositPercent: number;
  currency: string;
  policyVersion: string;
}

export function getPricingConfig(): PricingConfig {
  return {
    serviceFeeRate: Number(process.env.SOAP_SERVICE_FEE_RATE ?? 0.05),
    weeklyDiscountRate: Number(process.env.SOAP_WEEKLY_DISCOUNT_RATE ?? 0.1),
    longTermDiscountRate: Number(process.env.SOAP_LONG_TERM_DISCOUNT_RATE ?? 0.15),
    defaultDepositPercent: Number(process.env.SOAP_DEFAULT_DEPOSIT_PERCENT ?? 0.25),
    currency: 'LKR',
    policyVersion: '2026.1',
  };
}

function assertPositiveInt(value: unknown, fieldName: string): number {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) {
    throw {
      Fault: {
        Code: { Value: 'soap:Client' },
        Reason: { Text: `Invalid ${fieldName}: must be a positive integer.` },
      },
    };
  }
  return num;
}

function assertNonNegativeInt(value: unknown, fieldName: string): number {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
    throw {
      Fault: {
        Code: { Value: 'soap:Client' },
        Reason: { Text: `Invalid ${fieldName}: must be a non-negative integer.` },
      },
    };
  }
  return num;
}

export function calculateDiscount(args: {
  rentalCharge: unknown;
  rentalDays: unknown;
  promoCode?: string;
}) {
  const config = getPricingConfig();
  const rentalCharge = assertPositiveInt(args.rentalCharge, 'rentalCharge');
  const rentalDays = assertPositiveInt(args.rentalDays, 'rentalDays');
  const promo = (args.promoCode || '').trim().toUpperCase();

  let rate = 0;
  let reason = 'No discount applicable';

  if (rentalDays >= 14) {
    rate = config.longTermDiscountRate;
    reason = `Long-term rental discount (${Math.round(rate * 100)}% for 14+ days)`;
  } else if (rentalDays >= 7) {
    rate = config.weeklyDiscountRate;
    reason = `Weekly rental discount (${Math.round(rate * 100)}% for 7-13 days)`;
  }

  if (promo === 'SUSL10' && rate < 0.1) {
    rate = 0.1;
    reason = 'Academic promo code SUSL10 (10% discount)';
  } else if (promo === 'DRIVEGO5' && rate < 0.05) {
    rate = 0.05;
    reason = 'Welcome promo code DRIVEGO5 (5% discount)';
  }

  const discountAmount = Math.round(rentalCharge * rate);

  return {
    discountAmount,
    discountRate: rate,
    reason,
  };
}

export function calculateSecurityDeposit(args: {
  rentalCharge: unknown;
  baseDeposit?: unknown;
  categoryName?: string;
}) {
  const config = getPricingConfig();
  const rentalCharge = assertPositiveInt(args.rentalCharge, 'rentalCharge');
  const baseDeposit =
    args.baseDeposit !== undefined && args.baseDeposit !== null && args.baseDeposit !== ''
      ? assertNonNegativeInt(args.baseDeposit, 'baseDeposit')
      : 0;

  if (baseDeposit > 0) {
    return {
      securityDeposit: baseDeposit,
      ruleApplied: 'Authoritative vehicle base security deposit',
    };
  }

  const calculated = Math.round(rentalCharge * config.defaultDepositPercent);
  const category = (args.categoryName || '').toLowerCase();
  const minDeposit = category.includes('suv') || category.includes('van') ? 3000000 : 1500000;
  const securityDeposit = Math.max(calculated, minDeposit);

  return {
    securityDeposit,
    ruleApplied: `Policy percentage (${Math.round(config.defaultDepositPercent * 100)}%) with category floor`,
  };
}

export function calculateRentalCost(args: {
  dailyRate: unknown;
  rentalDays: unknown;
  baseDeposit?: unknown;
  categoryName?: string;
  promoCode?: string;
}) {
  const config = getPricingConfig();
  const dailyRate = assertPositiveInt(args.dailyRate, 'dailyRate');
  const rentalDays = assertPositiveInt(args.rentalDays, 'rentalDays');
  if (rentalDays > 365) {
    throw {
      Fault: {
        Code: { Value: 'soap:Client' },
        Reason: { Text: 'Invalid rentalDays: maximum rental duration is 365 days.' },
      },
    };
  }

  const rentalCharge = dailyRate * rentalDays;
  const serviceFee = Math.round(rentalCharge * config.serviceFeeRate);
  const subtotal = rentalCharge + serviceFee;

  const discountResult = calculateDiscount({
    rentalCharge,
    rentalDays,
    promoCode: args.promoCode,
  });

  const depositResult = calculateSecurityDeposit({
    rentalCharge,
    baseDeposit: args.baseDeposit,
    categoryName: args.categoryName,
  });

  const totalAmount = subtotal - discountResult.discountAmount + depositResult.securityDeposit;

  return {
    dailyRate,
    rentalDays,
    rentalCharge,
    serviceFee,
    subtotal,
    discount: discountResult.discountAmount,
    discountReason: discountResult.reason,
    securityDeposit: depositResult.securityDeposit,
    totalAmount,
    currency: config.currency,
  };
}

export function getPricingPolicy() {
  const config = getPricingConfig();
  return {
    currency: config.currency,
    serviceFeeRate: config.serviceFeeRate,
    weeklyDiscountRate: config.weeklyDiscountRate,
    longTermDiscountRate: config.longTermDiscountRate,
    defaultDepositPercent: config.defaultDepositPercent,
    supportedPromoCodes: 'SUSL10 (10%), DRIVEGO5 (5%)',
    policyVersion: config.policyVersion,
  };
}
