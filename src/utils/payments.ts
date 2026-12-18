import type { SessionPaymentsResponse } from '@/types';

import { parseVndAmount } from './format';

export interface PaymentSessionMeta {
  totalCost?: number | string | null;
  splitCount?: number | string | null;
}

export interface ResolvedPaymentTotals {
  totalCost: number;
  splitCount: number;
  perPerson: number;
  paymentsSum: number;
}

function pickFirstPositive(values: unknown[]): number {
  for (const value of values) {
    const parsed = parseVndAmount(value);
    if (parsed > 0) return parsed;
  }
  return 0;
}

/**
 * Resolves total match cost, split count, and per-person fee from `SessionPaymentsResponse`
 * and optional session metadata, handling numeric strings and missing session totals cleanly.
 */
export function resolvePaymentTotals(
  paymentsData: SessionPaymentsResponse | null | undefined,
  sessionMeta?: PaymentSessionMeta | null,
): ResolvedPaymentTotals {
  const payments = paymentsData?.payments ?? [];
  const paymentsSum = payments.reduce((sum, item) => sum + parseVndAmount(item.amount), 0);

  const totalCost = pickFirstPositive([
    paymentsData?.session?.totalCost,
    sessionMeta?.totalCost,
    paymentsData?.summary?.totalCost,
    paymentsSum,
  ]);

  const firstPositiveAmount = (() => {
    for (const item of payments) {
      const amount = parseVndAmount(item.amount);
      if (amount > 0) return Math.round(amount);
    }
    return 0;
  })();

  const hasUniformPositiveAmounts =
    firstPositiveAmount > 0 &&
    payments.every((item) => {
      const amount = parseVndAmount(item.amount);
      return amount <= 0 || Math.round(amount) === firstPositiveAmount;
    });

  const inferredAttendeeCount =
    totalCost > 0 && hasUniformPositiveAmounts ? Math.round(totalCost / firstPositiveAmount) : 0;
  const matchesServerShare =
    inferredAttendeeCount >= payments.length &&
    inferredAttendeeCount > 0 &&
    Math.round(totalCost / inferredAttendeeCount) === firstPositiveAmount;

  const rawSplitCount = matchesServerShare
    ? inferredAttendeeCount
    : pickFirstPositive([
        sessionMeta?.splitCount,
        paymentsData?.summary?.total,
        payments.length,
      ]);
  const splitCount = Math.round(rawSplitCount);

  let perPerson = 0;
  if (matchesServerShare) {
    perPerson = firstPositiveAmount;
  } else if (totalCost > 0 && splitCount > 0) {
    perPerson = Math.round(totalCost / splitCount);
  } else {
    perPerson = firstPositiveAmount;
  }

  return { totalCost, splitCount, perPerson, paymentsSum };
}
