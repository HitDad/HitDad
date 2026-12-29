import type { DashboardPayment, PaymentDashboard } from '@/types';

export type PaymentFilter = 'ALL' | 'PENDING' | 'PAID';

export function overview(data: PaymentDashboard, userId: string, admin: boolean) {
  if (!userId) return { mine: [], sessions: [] };
  const open = (p: DashboardPayment) =>
    (p.status === 'PENDING' || p.status === 'PAID') && Number.isSafeInteger(p.amount) && p.amount > 0;
  const mine = data.my.payments.filter(p =>
    open(p) && p.userId === userId && p.session?.id === p.sessionId,
  );
  const sessions = (data.canManage ? data.manage?.sessions ?? [] : [])
    .filter(s => (admin && data.roleScope === 'ADMIN') ||
      (data.roleScope === 'PAYER' && s.payerId === userId))
    .map(s => ({
      ...s,
      payments: s.payments.filter(p => open(p) && p.sessionId === s.id && p.user?.id === p.userId),
    }))
    .filter(s => s.payments.length > 0);
  return { mine, sessions };
}

export function stillAwaiting(data: PaymentDashboard, userId: string, admin: boolean, item: DashboardPayment) {
  return item.status === 'PAID' && overview(data, userId, admin).sessions.some(s =>
    s.id === item.sessionId && s.payments.some(p => p.id === item.id && p.userId === item.userId &&
      p.status === 'PAID' && p.amount === item.amount),
  );
}
