import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { paymentService } from '@/services/payments';
import type { DashboardMatch, DashboardPayment } from '@/types';
import { formatSessionDateParts, formatVnd } from '@/utils/format';
import { overview, stillAwaiting, type PaymentFilter } from '@/utils/payment-overview';

const labels = { ALL: 'Tất cả', PENDING: 'Chưa chuyển', PAID: 'Chờ xác nhận' };
const matchName = (s: DashboardMatch) => formatSessionDateParts(s.playDate).slashDate + ' · ' + s.title;

export function PaymentOverview({ userId, admin }: { userId: string; admin: boolean }) {
  const c = useTheme();
  const [data, setData] = useState<ReturnType<typeof overview> | null>(null);
  const [filter, setFilter] = useState<PaymentFilter>('ALL');
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const saving = useRef(false);

  const refresh = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setFailed(false);
    setData(null);
    paymentService.dashboard(controller.signal).then(result => {
      if (!controller.signal.aborted) setData(overview(result, userId, admin));
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
  }, [admin, userId]);

  useFocusEffect(useCallback(() => {
    refresh();
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [refresh]));

  function ask(match: DashboardMatch, item: DashboardPayment) {
    const current = request.current;
    if (!current || saving.current || item.status !== 'PAID') return;
    Alert.alert('Đã nhận tiền sân?', matchName(match) + '\n' + item.user?.displayName + ' · ' +
      formatVnd(item.amount) + '\nChỉ xác nhận sau khi kiểm tra tiền đã vào tài khoản.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đã nhận tiền', onPress: async () => {
        if (saving.current || current.signal.aborted) return;
        saving.current = true;
        setBusy(true);
        try {
          const latest = await paymentService.dashboard(current.signal);
          if (current.signal.aborted) return;
          if (!stillAwaiting(latest, userId, admin, item)) {
            Alert.alert('Khoản thu đã thay đổi', 'Vui lòng kiểm tra lại danh sách.');
            return;
          }
          await paymentService.confirm(item.id);
          if (!current.signal.aborted) Alert.alert('Đã xác nhận khoản thu', item.user?.displayName);
        } catch {
          if (!current.signal.aborted) Alert.alert('Chưa xác minh được kết quả', 'Kiểm tra lại trạng thái trước khi thử lại.');
        } finally {
          saving.current = false;
          setBusy(false);
          if (request.current) refresh();
        }
      } },
    ]);
  }

  const title = [Typography.title14, { color: c.text }];
  const note = [Typography.small12, { color: c.textSecondary }];
  const link = [Typography.metaStrong13, { color: c.primary }];
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  if (failed) return (
    <Pressable accessibilityRole="button" onPress={refresh} style={card}>
      <Text style={title}>Chưa tải được tiền sân</Text>
      <Text style={link}>Thử lại</Text>
    </Pressable>
  );
  if (!data || (!data.mine.length && !data.sessions.length)) return null;
  const pending = data.mine.filter(p => p.status === 'PENDING');
  const total = pending.reduce((sum, p) => sum + p.amount, 0);
  const managed = data.sessions.flatMap(s => s.payments);
  const matches = data.sessions.filter(s => filter === 'ALL' || s.payments.some(p => p.status === filter));
  return (
    <View style={card}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} disabled={busy}
        onPress={() => setExpanded(!expanded)} style={styles.row}>
        <Text style={[title, styles.fill]}>Tiền sân</Text>
        <Text style={link}>{busy ? 'Đang xác nhận…' : expanded ? 'Thu gọn' : 'Xem chi tiết ›'}</Text>
      </Pressable>
      {!!data.mine.length && <Text style={note}>
        Bạn còn {formatVnd(total)} chưa chuyển · {data.mine.length - pending.length} khoản chờ xác nhận
      </Text>}
      {!!managed.length && <Text style={note}>
        Quản lý {data.sessions.length} trận · {managed.filter(p => p.status === 'PAID').length} khoản chờ duyệt
      </Text>}
      {expanded && <>
        {data.mine.map(p => (
          <Pressable key={p.id} accessibilityRole="button" disabled={busy}
            style={[styles.line, { borderColor: c.border }]}
            onPress={() => router.push({ pathname: '/matches/payment', params: { sessionId: p.sessionId } })}>
            <Text style={title}>{matchName(p.session)}</Text>
            <Text style={note}>{formatVnd(p.amount)} · {p.status === 'PAID' ? 'Đã báo chuyển, chờ xác nhận' : 'Chưa chuyển'}</Text>
            <Text style={link}>{p.status === 'PAID' ? 'Xem trạng thái ›' : 'Mở VietQR ›'}</Text>
          </Pressable>
        ))}
        {!!managed.length && <>
          <Text style={title}>Thu tiền theo trận</Text>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            {(['ALL', 'PAID', 'PENDING'] as const).map(f => (
              <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: filter === f }}
                onPress={() => setFilter(f)} style={[styles.chip, { backgroundColor: filter === f ? c.primary : c.primarySurface }]}>
                <Text style={[Typography.chip12, { color: filter === f ? c.onPrimary : c.primary }]}>{labels[f]}</Text>
              </Pressable>
            ))}
          </View>
          {!matches.length && <Text style={note}>Không có khoản thu phù hợp.</Text>}
          {matches.map(s => {
            const paid = s.payments.filter(p => p.status === 'PAID').length;
            return (
              <View key={s.id} style={[styles.line, { borderColor: c.border }]}>
                <Text style={title}>{matchName(s)}</Text>
                <Text style={note}>{paid} chờ xác nhận · {s.payments.length - paid} chưa chuyển</Text>
                {s.payments.filter(p => filter === 'ALL' || p.status === filter).map(p => (
                  <View key={p.id} style={styles.row}>
                    <View style={styles.fill}>
                      <Text style={title}>{p.user?.displayName}</Text>
                      <Text style={note}>{formatVnd(p.amount)} · {labels[p.status as PaymentFilter]}</Text>
                    </View>
                    {p.status === 'PAID' && <Pressable accessibilityRole="button"
                      accessibilityLabel={'Xác nhận tiền của ' + p.user?.displayName}
                      disabled={busy} onPress={() => ask(s, p)} style={styles.row}>
                      <Text style={link}>Xác nhận</Text>
                    </Pressable>}
                  </View>
                ))}
              </View>
            );
          })}
        </>}
        <Pressable accessibilityRole="button" disabled={busy} style={styles.row} onPress={refresh}>
          <Text style={link}>Cập nhật danh sách</Text>
        </Pressable>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: Spacing.two, borderRadius: Radius.card, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  fill: { flex: 1 },
  line: { paddingTop: Spacing.two, gap: Spacing.one, borderTopWidth: StyleSheet.hairlineWidth },
  chip: { paddingHorizontal: 10, minHeight: 44, justifyContent: 'center', borderRadius: Radius.pill },
});
