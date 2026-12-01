import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { AuthAlert, AuthButton, AuthInput } from '@/components/auth';
import { PersonLabel } from '@/components/ui/person-label';
import { BorderWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AttendanceDashboardResponse, CreateGuestBody, GuestPlayer, VoteItem } from '@/types';

type AttendanceActions = {
  onSelfToggle?: (checkedIn: boolean) => void;
  onMark?: (vote: VoteItem, checkedIn: boolean) => void;
  onBulk?: (checkedIn: boolean) => void;
  onEditGuest?: (guest?: GuestPlayer) => void;
  onRemoveGuest?: (guest: GuestPlayer) => void;
  onRetry?: () => void;
};

type GuestEditorProps = {
  guest?: GuestPlayer;
  onSave: (body: CreateGuestBody) => void;
  onCancel: () => void;
};

export function MatchAttendanceSection({ admin, myVote, data, checkInOpen, opensAtLabel, actions, guestEditor, busy, error }: {
  admin: boolean;
  myVote?: VoteItem;
  data?: AttendanceDashboardResponse;
  checkInOpen?: boolean;
  opensAtLabel?: string;
  actions?: AttendanceActions;
  guestEditor?: GuestEditorProps;
  busy?: boolean;
  error?: string;
}) {
  const colors = useTheme();
  const checkedIn = myVote?.isCheckedIn === true;
  const needsAdmin = !actions?.onSelfToggle;
  const status = checkedIn ? 'Đã điểm danh' : checkInOpen === false ? 'Chưa mở check-in' : 'Chưa điểm danh';
  const checkedAt = checkedIn && myVote?.checkedInAt ? new Date(myVote.checkedInAt) : null;
  const checkedAtLabel = checkedAt && Number.isFinite(checkedAt.getTime())
    ? checkedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : undefined;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <Text style={[Typography.section15, styles.grow, { color: colors.text }]}>Điểm danh tại sân</Text>
        <Ionicons name={checkedIn ? 'checkmark-circle' : 'time-outline'} size={22} color={checkedIn ? colors.success : colors.textSecondary} />
      </View>
      {error ? <AuthAlert title={error} /> : null}
      {error && actions?.onRetry ? <AuthButton label="Thử lại" variant="secondary" onPress={actions.onRetry} disabled={busy} /> : null}

      <View style={[styles.status, { backgroundColor: checkedIn ? colors.successBackground : colors.backgroundElement }]}>
        <Text style={[Typography.title14, { color: colors.text }]}>{status}</Text>
        {checkedAtLabel || (!checkedIn && (opensAtLabel || needsAdmin)) ? (
          <Text style={[Typography.small12, { color: colors.textSecondary }]}>
            {checkedAtLabel ? `Lúc ${checkedAtLabel}` : opensAtLabel || 'Ban cán sự cập nhật điểm danh.'}
          </Text>
        ) : null}
      </View>
      {actions?.onSelfToggle && checkInOpen === true ? (
        <AuthButton label={checkedIn ? 'Hoàn tác điểm danh' : 'Check-in tại sân'} variant={checkedIn ? 'secondary' : 'primary'}
          onPress={() => actions.onSelfToggle?.(!checkedIn)} disabled={busy} />
      ) : null}

      {admin ? (
        <View style={[styles.admin, { borderColor: colors.border }]}>
          <Text style={[Typography.title14, { color: colors.text }]}>Điểm danh & khách mời</Text>
          {data ? (
            <>
              <View style={styles.metrics}>
                {[
                  ['Thành viên', data.summary.attendedMembersCount],
                  ['Khách mời', data.summary.attendedGuestsCount],
                  ['Có mặt', data.summary.totalAttendedOnPitch],
                ].map(([label, count]) => (
                  <View key={label} style={[styles.metric, { backgroundColor: colors.backgroundElement }]}>
                    <Text style={[Typography.section15, { color: colors.text }]}>{count}</Text>
                    <Text style={[Typography.small12, { color: colors.textSecondary }]}>{label}</Text>
                  </View>
                ))}
              </View>
              {data.warnings.lateCancellations.length || data.warnings.noShows.length ? (
                <AuthAlert variant="warning" title="Lưu ý điểm danh"
                  message={`${data.warnings.lateCancellations.length} hủy muộn · ${data.warnings.noShows.length} vắng mặt`} />
              ) : null}
              {actions?.onBulk ? (
                <View style={styles.actionRow}>
                  <AuthButton label="Điểm danh tất cả" variant="secondary" onPress={() => actions.onBulk?.(true)} disabled={busy} />
                  <AuthButton label="Bỏ điểm danh tất cả" variant="secondary" onPress={() => actions.onBulk?.(false)} disabled={busy} />
                </View>
              ) : null}
              {[...data.joined, ...data.maybe, ...data.declined].map((vote) => (
                <View key={vote.id} style={styles.row}>
                  <PersonLabel name={vote.user?.displayName ?? 'Thành viên'} avatar={vote.user?.avatar} detail={vote.isCheckedIn ? 'Có mặt' : 'Chưa điểm danh'} />
                  {actions?.onMark ? <AuthButton label={vote.isCheckedIn ? 'Hoàn tác' : 'Điểm danh'} variant="secondary" onPress={() => actions.onMark?.(vote, !vote.isCheckedIn)} disabled={busy} /> : null}
                </View>
              ))}
              {data.guests.map((guest) => (
                <View key={guest.id} style={styles.guest}>
                  <PersonLabel name={guest.name} tier={guest.tier}
                    detail={`${guest.status === 'RESERVE' ? 'Khách dự bị' : 'Khách thi đấu'} · ${guest.isCheckedIn ? 'Có mặt' : 'Chưa điểm danh'}`} />
                  <View style={styles.actionRow}>
                    {actions?.onEditGuest ? <AuthButton label="Sửa khách" variant="secondary" onPress={() => actions.onEditGuest?.(guest)} disabled={busy} /> : null}
                    {actions?.onRemoveGuest ? <AuthButton label="Xóa khách" variant="secondary" onPress={() => actions.onRemoveGuest?.(guest)} disabled={busy} /> : null}
                  </View>
                </View>
              ))}
            </>
          ) : (
            <Text style={[Typography.small12, { color: colors.textSecondary }]}>Chưa có dữ liệu bảng điểm danh.</Text>
          )}
          {actions?.onEditGuest ? <AuthButton label="Thêm khách mời" variant="secondary" onPress={() => actions.onEditGuest?.()} disabled={busy} /> : null}
          {guestEditor ? <GuestEditor key={guestEditor.guest?.id ?? 'new'} {...guestEditor} busy={busy} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function GuestEditor({ guest, onSave, onCancel, busy }: GuestEditorProps & { busy?: boolean }) {
  const colors = useTheme();
  const [name, setName] = useState(guest?.name ?? '');
  const [phone, setPhone] = useState(guest?.phone ?? '');
  const [tier, setTier] = useState(guest?.tier ?? '');
  const [note, setNote] = useState(guest?.note ?? '');
  const [playing, setPlaying] = useState(guest?.status === 'PLAYING');
  const [goalkeeper, setGoalkeeper] = useState(guest?.isGoalkeeper ?? false);
  const [checkedIn, setCheckedIn] = useState(guest?.isCheckedIn ?? false);
  const [paid, setPaid] = useState(guest?.isPaid ?? false);

  return (
    <View style={[styles.admin, { borderColor: colors.border }]}>
      <Text style={[Typography.title14, { color: colors.text }]}>{guest ? 'Sửa khách mời' : 'Thêm khách mời'}</Text>
      <AuthInput label="Tên khách" accessibilityLabel="Tên khách" value={name} onChangeText={setName} editable={!busy} />
      <AuthInput label="Số điện thoại" accessibilityLabel="Số điện thoại" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!busy} />
      <AuthInput label="Hạng" accessibilityLabel="Hạng khách" value={tier} onChangeText={setTier} editable={!busy} />
      <AuthInput label="Ghi chú" accessibilityLabel="Ghi chú" value={note} onChangeText={setNote} editable={!busy} />
      {[
        { label: 'Thi đấu', value: playing, onChange: setPlaying },
        { label: 'Thủ môn', value: goalkeeper, onChange: setGoalkeeper },
        { label: 'Có mặt', value: checkedIn, onChange: setCheckedIn },
        ...(guest ? [{ label: 'Đã đóng tiền', value: paid, onChange: setPaid }] : []),
      ].map(({ label, value, onChange }) => (
        <View key={label} style={styles.row}>
          <Text style={[Typography.body14, styles.grow, { color: colors.text }]}>{label}</Text>
          <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={busy} />
        </View>
      ))}
      <View style={styles.actionRow}>
        <AuthButton label="Lưu khách" disabled={busy || !name.trim()} onPress={() => onSave({
          name: name.trim(), phone: phone.trim(), tier: tier.trim(), note: note.trim(),
          status: playing ? 'PLAYING' : 'RESERVE', isGoalkeeper: goalkeeper, isCheckedIn: checkedIn,
          ...(guest ? { isPaid: paid } : {}),
        })} />
        <AuthButton label="Hủy" variant="secondary" onPress={onCancel} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: BorderWidth.default, borderRadius: Radius.card, padding: Spacing.lg, gap: Spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  grow: { flex: 1 },
  status: { borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs },
  admin: { borderTopWidth: BorderWidth.hairline, paddingTop: Spacing.md, gap: Spacing.md },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  metric: { flexGrow: 1, minWidth: 74, borderRadius: Radius.sm, padding: Spacing.sm, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  guest: { gap: Spacing.sm },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
