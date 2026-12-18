import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AuthAlert, AuthButton, AuthInput } from '@/components/auth';
import { FormPopupModal } from '@/components/modals';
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
  errorMessage?: string | null;
  onClearError?: () => void;
  onSave: (body: CreateGuestBody) => void;
  onCancel: () => void;
};

export function MatchAttendanceSection({
  admin,
  myVote,
  data,
  checkInOpen,
  opensAtLabel,
  actions,
  guestEditor,
  busy,
}: {
  admin: boolean;
  myVote?: VoteItem;
  data?: AttendanceDashboardResponse;
  checkInOpen?: boolean;
  opensAtLabel?: string;
  actions?: AttendanceActions;
  guestEditor?: GuestEditorProps;
  busy?: boolean;
}) {
  const colors = useTheme();
  const checkedIn = myVote?.isCheckedIn === true;
  const needsAdmin = !actions?.onSelfToggle;
  const status = checkedIn
    ? 'Đã điểm danh'
    : checkInOpen === false
      ? 'Chưa mở check-in'
      : 'Chưa điểm danh';
  const checkedAt = checkedIn && myVote?.checkedInAt ? new Date(myVote.checkedInAt) : null;
  const checkedAtLabel =
    checkedAt && Number.isFinite(checkedAt.getTime())
      ? checkedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      : undefined;

  const votesList = data ? [...data.joined, ...data.maybe, ...data.declined] : [];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <Text style={[Typography.section15, styles.grow, { color: colors.text }]}>
          Điểm danh tại sân
        </Text>
        <Ionicons
          name={checkedIn ? 'checkmark-circle' : 'time-outline'}
          size={22}
          color={checkedIn ? colors.success : colors.textSecondary}
        />
      </View>

      <View
        style={[
          styles.status,
          { backgroundColor: checkedIn ? colors.successBackground : colors.backgroundElement },
        ]}>
        <Text style={[Typography.title14, { color: colors.text }]}>{status}</Text>
        {checkedAtLabel || (!checkedIn && (opensAtLabel || needsAdmin)) ? (
          <Text style={[Typography.small12, { color: colors.textSecondary }]}>
            {checkedAtLabel
              ? `Lúc ${checkedAtLabel}`
              : opensAtLabel || 'Ban cán sự cập nhật điểm danh.'}
          </Text>
        ) : null}
      </View>

      {actions?.onSelfToggle && checkInOpen === true ? (
        <AuthButton
          label={checkedIn ? 'Hoàn tác điểm danh' : 'Check-in tại sân'}
          variant={checkedIn ? 'secondary' : 'primary'}
          onPress={() => actions.onSelfToggle?.(!checkedIn)}
          disabled={busy}
        />
      ) : null}

      {admin ? (
        <View style={[styles.admin, { borderColor: colors.border }]}>
          <Text style={[Typography.section15, { color: colors.text }]}>
            Điểm danh & khách mời
          </Text>

          {data ? (
            <>
              <View style={styles.metrics}>
                {[
                  ['Thành viên', data.summary.attendedMembersCount],
                  ['Khách mời', data.summary.attendedGuestsCount],
                  ['Có mặt', data.summary.totalAttendedOnPitch],
                ].map(([label, count]) => (
                  <View
                    key={label}
                    style={[
                      styles.metric,
                      { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    ]}>
                    <Text style={[Typography.cardTitle, { color: colors.text }]}>{count}</Text>
                    <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                      {label}
                    </Text>
                  </View>
                ))}
              </View>

              {data.warnings.lateCancellations.length || data.warnings.noShows.length ? (
                <AuthAlert
                  variant="warning"
                  title="Lưu ý điểm danh"
                  message={`${data.warnings.lateCancellations.length} hủy muộn · ${data.warnings.noShows.length} vắng mặt`}
                />
              ) : null}

              {actions?.onBulk ? (
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => actions.onBulk?.(true)}
                    disabled={busy}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.bulkBtn,
                      { backgroundColor: colors.primarySurface, borderColor: colors.primary },
                      busy && styles.disabled,
                      pressed && !busy && styles.pressed,
                    ]}>
                    <Text numberOfLines={1} style={[Typography.chip12, { color: colors.primary }]}>
                      Điểm danh nhóm Tham gia
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => actions.onBulk?.(false)}
                    disabled={busy}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.bulkBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      busy && styles.disabled,
                      pressed && !busy && styles.pressed,
                    ]}>
                    <Text numberOfLines={1} style={[Typography.chip12, { color: colors.text }]}>
                      Bỏ điểm danh nhóm Tham gia
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {votesList.length > 0 ? (
                <View
                  style={[
                    styles.listCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  {votesList.map((vote, index) => {
                    const voteLabel =
                      vote.status === 'JOIN'
                        ? 'Tham gia'
                        : vote.status === 'MAYBE'
                          ? 'Có thể'
                          : 'Báo vắng';
                    return (
                      <View
                        key={vote.id}
                        style={[
                          styles.row,
                          index > 0 && {
                            borderTopWidth: BorderWidth.hairline,
                            borderTopColor: colors.surfaceMuted,
                          },
                        ]}>
                        <PersonLabel
                          name={vote.user?.displayName ?? 'Thành viên'}
                          avatar={vote.user?.avatar}
                          tier={vote.user?.tier}
                          isGoalkeeper={vote.user?.isGoalkeeper}
                          detail={`${voteLabel} · ${vote.isCheckedIn ? 'Có mặt' : 'Chưa điểm danh'}`}
                          style={styles.grow}
                        />
                        {actions?.onMark ? (
                          <Pressable
                            onPress={() => actions.onMark?.(vote, !vote.isCheckedIn)}
                            disabled={busy}
                            accessibilityRole="button"
                            style={({ pressed }) => [
                              styles.inlineActionChip,
                              vote.isCheckedIn
                                ? { backgroundColor: colors.surface, borderColor: colors.border }
                                : {
                                    backgroundColor: colors.primarySurface,
                                    borderColor: colors.primary,
                                  },
                              busy && styles.disabled,
                              pressed && !busy && styles.pressed,
                            ]}>
                            <Text
                              style={[
                                Typography.chip12,
                                { color: vote.isCheckedIn ? colors.textSecondary : colors.primary },
                              ]}>
                              {vote.isCheckedIn ? 'Hoàn tác' : 'Điểm danh'}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {data.guests.length > 0 ? (
                <View
                  style={[
                    styles.listCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  {data.guests.map((guest, index) => (
                    <View
                      key={guest.id}
                      style={[
                        styles.guest,
                        index > 0 && {
                          borderTopWidth: BorderWidth.hairline,
                          borderTopColor: colors.surfaceMuted,
                        },
                      ]}>
                      <PersonLabel
                        name={guest.name}
                        tier={guest.tier}
                        isGoalkeeper={guest.isGoalkeeper}
                        detail={`${guest.status === 'RESERVE' ? 'Khách dự bị' : 'Khách thi đấu'} · ${guest.isCheckedIn ? 'Có mặt' : 'Chưa điểm danh'}`}
                      />
                      <View style={styles.actionRow}>
                        {actions?.onEditGuest ? (
                          <Pressable
                            onPress={() => actions.onEditGuest?.(guest)}
                            disabled={busy}
                            accessibilityRole="button"
                            style={({ pressed }) => [
                              styles.inlineActionChip,
                              { backgroundColor: colors.surface, borderColor: colors.border },
                              busy && styles.disabled,
                              pressed && !busy && styles.pressed,
                            ]}>
                            <Text style={[Typography.chip12, { color: colors.text }]}>Sửa khách</Text>
                          </Pressable>
                        ) : null}
                        {actions?.onRemoveGuest ? (
                          <Pressable
                            onPress={() => actions.onRemoveGuest?.(guest)}
                            disabled={busy}
                            accessibilityRole="button"
                            style={({ pressed }) => [
                              styles.inlineActionChip,
                              {
                                backgroundColor: colors.dangerBackground,
                                borderColor: colors.dangerBorder,
                              },
                              busy && styles.disabled,
                              pressed && !busy && styles.pressed,
                            ]}>
                            <Text style={[Typography.chip12, { color: colors.danger }]}>
                              Xóa khách
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            <Text style={[Typography.small12, { color: colors.textSecondary }]}>
              Chưa có dữ liệu bảng điểm danh.
            </Text>
          )}

          {actions?.onEditGuest ? (
            <AuthButton
              label="Thêm khách mời"
              variant="secondary"
              onPress={() => actions.onEditGuest?.()}
              disabled={busy}
            />
          ) : null}
        </View>
      ) : null}

      <GuestEditorModal guestEditor={guestEditor} busy={busy} />
    </View>
  );
}

function GuestEditorModal({
  guestEditor,
  busy = false,
}: {
  guestEditor?: GuestEditorProps;
  busy?: boolean;
}) {
  const isOpen = Boolean(guestEditor);
  const guest = guestEditor?.guest;
  const guestKey = guest ? `edit:${guest.id}` : isOpen ? 'new' : 'closed';

  const [localError, setLocalError] = useState<string | null>(null);
  const submitRef = useRef<(() => void) | null>(null);

  return (
    <FormPopupModal
      testID="guest-editor-modal"
      visible={isOpen}
      title={guest ? 'Sửa khách mời' : 'Thêm khách mời'}
      subtitle={
        guest
          ? 'Cập nhật thông tin và trạng thái tham gia của khách mời.'
          : 'Nhập thông tin khách mời cho buổi đá này.'
      }
      errorTitle="Không thể lưu khách mời"
      errorMessage={localError ?? guestEditor?.errorMessage}
      busy={busy}
      cancelLabel="Hủy"
      submitLabel="Lưu"
      onCancel={() => {
        if (busy) return;
        setLocalError(null);
        guestEditor?.onCancel();
      }}
      onSubmit={() => {
        if (busy) return;
        submitRef.current?.();
      }}>
      {isOpen && guestEditor ? (
        <GuestEditorFields
          key={guestKey}
          guest={guest}
          busy={busy}
          submitRef={submitRef}
          onValidationError={setLocalError}
          onClearError={() => {
            if (localError) setLocalError(null);
            guestEditor.onClearError?.();
          }}
          onSave={(body) => {
            setLocalError(null);
            guestEditor.onClearError?.();
            guestEditor.onSave(body);
          }}
        />
      ) : null}
    </FormPopupModal>
  );
}

function GuestEditorFields({
  guest,
  busy,
  submitRef,
  onValidationError,
  onClearError,
  onSave,
}: {
  guest?: GuestPlayer;
  busy: boolean;
  submitRef: { current: (() => void) | null };
  onValidationError: (message: string) => void;
  onClearError: () => void;
  onSave: (body: CreateGuestBody) => void;
}) {
  const colors = useTheme();
  const [name, setName] = useState(() => guest?.name ?? '');
  const [phone, setPhone] = useState(() => guest?.phone ?? '');
  const [tier, setTier] = useState(() => guest?.tier ?? '');
  const [note, setNote] = useState(() => guest?.note ?? '');
  const [playing, setPlaying] = useState(() => guest?.status === 'PLAYING');
  const [goalkeeper, setGoalkeeper] = useState(() => guest?.isGoalkeeper ?? false);
  const [checkedIn, setCheckedIn] = useState(() => guest?.isCheckedIn ?? false);
  const [paid, setPaid] = useState(() => guest?.isPaid ?? false);

  useEffect(() => {
    submitRef.current = () => {
      const trimmedName = name.trim();
      if (!trimmedName) {
        onValidationError('Vui lòng nhập tên khách mời.');
        return;
      }
      const normalizedTier = tier.trim().toUpperCase();
      if (normalizedTier && !['S', 'A', 'B', 'C', 'D'].includes(normalizedTier)) {
        onValidationError('Hạng khách chỉ chấp nhận S, A, B, C hoặc D.');
        return;
      }

      onSave({
        name: trimmedName,
        phone: phone.trim(),
        ...(normalizedTier ? { tier: normalizedTier } : guest ? { tier: 'C' } : {}),
        note: note.trim(),
        status: playing ? 'PLAYING' : 'RESERVE',
        isGoalkeeper: goalkeeper,
        isCheckedIn: checkedIn,
        ...(guest ? { isPaid: paid } : {}),
      });
    };
    return () => {
      submitRef.current = null;
    };
  }, [
    submitRef,
    name,
    phone,
    tier,
    note,
    playing,
    goalkeeper,
    checkedIn,
    paid,
    guest,
    onValidationError,
    onSave,
  ]);

  return (
    <>
      <AuthInput
        label="Tên khách"
        accessibilityLabel="Tên khách"
        value={name}
        onChangeText={(text) => {
          setName(text);
          onClearError();
        }}
        editable={!busy}
      />
      <AuthInput
        label="Số điện thoại"
        accessibilityLabel="Số điện thoại"
        value={phone}
        onChangeText={(text) => {
          setPhone(text);
          onClearError();
        }}
        keyboardType="phone-pad"
        editable={!busy}
      />
      <AuthInput
        label="Hạng"
        accessibilityLabel="Hạng khách"
        placeholder="S, A, B, C hoặc D (mặc định C)"
        autoCapitalize="characters"
        value={tier}
        onChangeText={(text) => {
          setTier(text);
          onClearError();
        }}
        editable={!busy}
      />
      <AuthInput
        label="Ghi chú"
        accessibilityLabel="Ghi chú"
        value={note}
        onChangeText={(text) => {
          setNote(text);
          onClearError();
        }}
        editable={!busy}
      />
      {[
        { label: 'Thi đấu', value: playing, onChange: setPlaying },
        { label: 'Thủ môn', value: goalkeeper, onChange: setGoalkeeper },
        { label: 'Có mặt', value: checkedIn, onChange: setCheckedIn },
        ...(guest ? [{ label: 'Đã đóng tiền', value: paid, onChange: setPaid }] : []),
      ].map(({ label, value, onChange }) => (
        <View key={label} style={styles.switchRow}>
          <Text style={[Typography.body14, styles.grow, { color: colors.text }]}>{label}</Text>
          <Switch
            accessibilityLabel={label}
            value={value}
            onValueChange={(next) => {
              onChange(next);
              onClearError();
            }}
            disabled={busy}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: BorderWidth.default,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  grow: {
    flex: 1,
  },
  status: {
    borderRadius: Radius.card,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  admin: {
    borderTopWidth: BorderWidth.hairline,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  metric: {
    flexGrow: 1,
    minWidth: 82,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.hairline,
    padding: Spacing.md,
    gap: 2,
  },
  listCard: {
    borderRadius: Radius.card,
    borderWidth: BorderWidth.hairline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  guest: {
    gap: Spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  bulkBtn: {
    flexGrow: 1,
    minHeight: 40,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineActionChip: {
    borderRadius: Radius.pill,
    borderWidth: BorderWidth.default,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 0,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.78,
  },
});
