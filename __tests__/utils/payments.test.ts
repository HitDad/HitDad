import { formatVnd, parseVndAmount } from '@/utils/format';
import { resolvePaymentTotals } from '@/utils/payments';
import {
  formatBankAccountNumber,
  getVietBankName,
  parseVietQrAmount,
  toQrImageUri,
} from '@/utils/qr-code';
import type { PaymentItem, SessionPaymentsResponse } from '@/types';

function makePayment(id: string, amount: number | string): PaymentItem {
  return {
    id,
    amount: amount as number,
    status: 'PENDING',
    orderCode: null,
    checkoutUrl: null,
    paymentLinkId: null,
    accountNumber: null,
    accountName: null,
    bin: null,
    qrCode: null,
    description: null,
    paidAt: null,
    confirmedAt: null,
    sessionId: 'session-1',
    userId: `user-${id}`,
  };
}

function makePaymentsResponse(
  payments: PaymentItem[],
  overrides?: {
    sessionTotalCost?: number | string | null;
    summaryTotalCost?: number | string;
    summaryTotal?: number;
  },
): SessionPaymentsResponse {
  return {
    session: {
      id: 'session-1',
      totalCost: (overrides?.sessionTotalCost ?? null) as number | null,
      status: 'COMPLETED',
      payer: null,
    },
    payments,
    summary: {
      totalCost: (overrides?.summaryTotalCost ?? 0) as number,
      pending: payments.length,
      paid: 0,
      confirmed: 0,
      total: overrides?.summaryTotal ?? payments.length,
    },
  };
}

describe('format currency helpers', () => {
  it('parses VND amounts from numbers, formatted strings, decimals, and invalid inputs', () => {
    expect(parseVndAmount(50000)).toBe(50000);
    expect(parseVndAmount(-25000)).toBe(-25000);
    expect(parseVndAmount(Number.NaN)).toBe(0);
    expect(parseVndAmount(Number.POSITIVE_INFINITY)).toBe(0);
    expect(parseVndAmount('')).toBe(0);
    expect(parseVndAmount('   ')).toBe(0);
    expect(parseVndAmount(null)).toBe(0);
    expect(parseVndAmount(undefined)).toBe(0);
    expect(parseVndAmount('1.200.000')).toBe(1200000);
    expect(parseVndAmount('50,000')).toBe(50000);
    expect(parseVndAmount('1,250.5')).toBe(1250.5);
    expect(parseVndAmount('50000đ')).toBe(50000);
    expect(parseVndAmount({ toString: () => '75000' })).toBe(75000);
  });

  it('formats VND values cleanly with dot separators and rounding', () => {
    expect(formatVnd(50000)).toBe('50.000đ');
    expect(formatVnd(1234567.6)).toBe('1.234.568đ');
    expect(formatVnd(-50000)).toBe('-50.000đ');
    expect(formatVnd('1.200.000')).toBe('1.200.000đ');
    expect(formatVnd(null)).toBe('0đ');
    expect(formatVnd(undefined)).toBe('0đ');
  });
});

describe('resolvePaymentTotals', () => {
  it('returns zeros when paymentsData is null or undefined', () => {
    expect(resolvePaymentTotals(null)).toEqual({
      totalCost: 0,
      splitCount: 0,
      perPerson: 0,
      paymentsSum: 0,
    });
    expect(resolvePaymentTotals(undefined)).toEqual({
      totalCost: 0,
      splitCount: 0,
      perPerson: 0,
      paymentsSum: 0,
    });
  });

  it('respects totalCost precedence: session > sessionMeta > summary > paymentsSum', () => {
    const payments = [makePayment('1', 50000), makePayment('2', 50000)];

    expect(
      resolvePaymentTotals(
        makePaymentsResponse(payments, { sessionTotalCost: 300000, summaryTotalCost: 200000 }),
        { totalCost: 250000 },
      ).totalCost,
    ).toBe(300000);

    expect(
      resolvePaymentTotals(
        makePaymentsResponse(payments, { sessionTotalCost: null, summaryTotalCost: 200000 }),
        { totalCost: 250000 },
      ).totalCost,
    ).toBe(250000);

    expect(
      resolvePaymentTotals(
        makePaymentsResponse(payments, { sessionTotalCost: null, summaryTotalCost: 200000 }),
      ).totalCost,
    ).toBe(200000);

    expect(
      resolvePaymentTotals(
        makePaymentsResponse(payments, { sessionTotalCost: null, summaryTotalCost: 0 }),
      ).totalCost,
    ).toBe(100000);
  });

  it('infers splitCount including guests when uniform server share matches totalCost', () => {
    const tenMembers = Array.from({ length: 10 }, (_, i) => makePayment(String(i + 1), 50000));
    const response = makePaymentsResponse(tenMembers, {
      sessionTotalCost: 600000,
      summaryTotalCost: 600000,
      summaryTotal: 10,
    });

    expect(resolvePaymentTotals(response)).toEqual({
      totalCost: 600000,
      splitCount: 12,
      perPerson: 50000,
      paymentsSum: 500000,
    });
  });

  it('falls back to metadata/summary/length splitCount for non-uniform amounts', () => {
    const mixed = [makePayment('1', 40000), makePayment('2', 60000)];
    expect(
      resolvePaymentTotals(makePaymentsResponse(mixed, { sessionTotalCost: 300000 }), {
        splitCount: 3,
      }),
    ).toEqual({
      totalCost: 300000,
      splitCount: 3,
      perPerson: 100000,
      paymentsSum: 100000,
    });

    expect(
      resolvePaymentTotals(
        makePaymentsResponse(mixed, { sessionTotalCost: 300000, summaryTotal: 4 }),
      ),
    ).toEqual({
      totalCost: 300000,
      splitCount: 4,
      perPerson: 75000,
      paymentsSum: 100000,
    });

    expect(
      resolvePaymentTotals(
        makePaymentsResponse(mixed, { sessionTotalCost: 300000, summaryTotal: 0 }),
      ),
    ).toEqual({
      totalCost: 300000,
      splitCount: 2,
      perPerson: 150000,
      paymentsSum: 100000,
    });
  });

  it('handles Prisma Decimal-like numeric strings cleanly', () => {
    const payments = [makePayment('1', '50000'), makePayment('2', '50000')];
    const response = makePaymentsResponse(payments, {
      sessionTotalCost: '150000',
      summaryTotal: 2,
    });

    expect(resolvePaymentTotals(response)).toEqual({
      totalCost: 150000,
      splitCount: 3,
      perPerson: 50000,
      paymentsSum: 100000,
    });
  });

  it('rejects inferred attendee count when less than payments.length', () => {
    const fourPayments = Array.from({ length: 4 }, (_, i) => makePayment(String(i + 1), 50000));
    const response = makePaymentsResponse(fourPayments, {
      sessionTotalCost: 150000,
      summaryTotal: 4,
    });

    expect(resolvePaymentTotals(response)).toEqual({
      totalCost: 150000,
      splitCount: 4,
      perPerson: 37500,
      paymentsSum: 200000,
    });
  });

  it('computes perPerson from sessionMeta when payments list is empty', () => {
    const response = makePaymentsResponse([], { sessionTotalCost: null, summaryTotal: 0 });
    expect(resolvePaymentTotals(response, { totalCost: 600000, splitCount: 12 })).toEqual({
      totalCost: 600000,
      splitCount: 12,
      perPerson: 50000,
      paymentsSum: 0,
    });
  });

  it('handles waived zero-amount payments alongside uniform positive shares', () => {
    const payments = [
      makePayment('1', 0),
      makePayment('2', 50000),
      makePayment('3', 50000),
    ];
    const response = makePaymentsResponse(payments, {
      sessionTotalCost: 150000,
      summaryTotal: 3,
    });

    expect(resolvePaymentTotals(response)).toEqual({
      totalCost: 150000,
      splitCount: 3,
      perPerson: 50000,
      paymentsSum: 100000,
    });
  });
});

describe('qr-code utilities', () => {
  it('resolves Vietnamese bank names from NAPAS BINs', () => {
    expect(getVietBankName('970422')).toBe('MB Bank');
    expect(getVietBankName('970436')).toBe('Vietcombank');
    expect(getVietBankName(' 999999 ')).toBe('Ngân hàng (999999)');
    expect(getVietBankName('')).toBeNull();
    expect(getVietBankName(null)).toBeNull();
    expect(getVietBankName(undefined)).toBeNull();
  });

  it('formats bank account numbers into 4-digit groups when numeric and >= 6 digits', () => {
    expect(formatBankAccountNumber('1234567890')).toBe('1234 5678 90');
    expect(formatBankAccountNumber('1234 5678 9012')).toBe('1234 5678 9012');
    expect(formatBankAccountNumber('12345')).toBe('12345');
    expect(formatBankAccountNumber('  ACC-123  ')).toBe('ACC-123');
    expect(formatBankAccountNumber('')).toBe('');
    expect(formatBankAccountNumber(null)).toBe('');
  });

  it('parses transaction amount tag 54 from valid EMVCo VietQR strings only', () => {
    expect(parseVietQrAmount('0002010102125405500005802VN6304ABCD')).toBe(50000);
    expect(parseVietQrAmount('000201010212540850000.505802VN6304ABCD')).toBe(50001);
    expect(parseVietQrAmount('000201010212540105802VN6304ABCD')).toBeNull();
    expect(parseVietQrAmount('0002010102125405500005802VN6304ABCD99')).toBeNull();
    expect(parseVietQrAmount('0002010102115802VN6304ABCD')).toBeNull();
    expect(parseVietQrAmount('data:image/png;base64,AAAA')).toBeNull();
    expect(parseVietQrAmount('https://img.vietqr.io/image.png')).toBeNull();
    expect(parseVietQrAmount('http://example.com/qr.png')).toBeNull();
    expect(parseVietQrAmount('010201010212540550000')).toBeNull();
    expect(parseVietQrAmount('0002015499')).toBeNull();
    expect(parseVietQrAmount('000201XX02VN')).toBeNull();
    expect(parseVietQrAmount(null)).toBeNull();
  });

  it('passes through image URIs and renders raw EMVCo payloads as valid PNG data URIs', () => {
    const existingDataUri = 'data:image/png;base64,iVBORw0KGgo=';
    const existingUrl = 'https://img.vietqr.io/sample.png';

    expect(toQrImageUri(existingDataUri)).toBe(existingDataUri);
    expect(toQrImageUri(existingUrl)).toBe(existingUrl);
    expect(toQrImageUri('')).toBeNull();
    expect(toQrImageUri('   ')).toBeNull();
    expect(toQrImageUri(null)).toBeNull();

    const rendered = toQrImageUri('0002010102125405500005802VN6304ABCD', 2, 1);
    expect(rendered).toMatch(/^data:image\/png;base64,/);

    const base64Body = (rendered ?? '').replace(/^data:image\/png;base64,/, '');
    const bytes = Buffer.from(base64Body, 'base64');
    expect(Array.from(bytes.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(bytes.includes(Buffer.from('IHDR'))).toBe(true);
    expect(bytes.includes(Buffer.from('IDAT'))).toBe(true);
    expect(bytes.includes(Buffer.from('IEND'))).toBe(true);
  });
});
