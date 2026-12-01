import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ComponentProps, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AuthAlert, AuthButton, AuthInput } from '@/components/auth';
import { BorderWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AuthUser, ChangePasswordBody, CreateFeedbackBody, UpdateProfileBody } from '@/types';

const actions = [
  { id: 'profile', title: 'Chỉnh sửa hồ sơ', icon: 'person-outline' },
  { id: 'avatar', title: 'Ảnh đại diện', icon: 'image-outline' },
  { id: 'qr', title: 'Mã QR nhận tiền', icon: 'qr-code-outline' },
  { id: 'password', title: 'Đổi mật khẩu', icon: 'lock-closed-outline' },
  { id: 'feedback', title: 'Góp ý / Báo lỗi', icon: 'chatbubble-ellipses-outline' },
] as const satisfies readonly { id: string; title: string; icon: ComponentProps<typeof Ionicons>['name'] }[];

type MediaAction = { onChoose?: () => void; onRemove?: () => void };

export function ProfileActions({ user, qrImage, busy, error, onSaveProfile, onChangePassword, onFeedback, avatar, qr }: {
  user: AuthUser;
  qrImage?: string | null;
  busy?: boolean;
  error?: string;
  onSaveProfile?: (body: UpdateProfileBody) => void;
  onChangePassword?: (body: ChangePasswordBody) => void;
  onFeedback?: (body: CreateFeedbackBody) => void;
  avatar?: MediaAction;
  qr?: MediaAction;
}) {
  const colors = useTheme();
  const [open, setOpen] = useState<(typeof actions)[number]['id'] | null>(null);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[Typography.section15, styles.title, { color: colors.text }]}>Cài đặt tài khoản</Text>
      {error ? <View style={styles.form}><AuthAlert title={error} /></View> : null}
      {actions.map(({ id, title, icon }) => {
        const expanded = open === id;
        return (
          <View key={id} style={[styles.item, { borderColor: colors.border }]}>
            <Pressable disabled={busy} accessibilityRole="button" accessibilityState={{ expanded, disabled: busy }}
              onPress={() => setOpen(expanded ? null : id)} style={styles.action}>
              <View style={[styles.actionIcon, { backgroundColor: colors.primarySurface }]}>
                <Ionicons name={icon} size={20} color={colors.primary} />
              </View>
              <Text style={[Typography.metaStrong13, styles.grow, { color: colors.text }]}>{title}</Text>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
            </Pressable>
            {expanded ? (
              <View style={styles.form}>
                {id === 'profile' ? <EditProfileForm user={user} busy={busy} onSave={onSaveProfile} /> : null}
                {id === 'password' ? <PasswordForm busy={busy} onSave={onChangePassword} /> : null}
                {id === 'feedback' ? <FeedbackForm busy={busy} onSend={onFeedback} /> : null}
                {id === 'avatar' ? <MediaControls current={user.avatar} kind="avatar" actions={avatar} busy={busy} /> : null}
                {id === 'qr' ? <MediaControls current={qrImage} kind="qr" actions={qr} busy={busy} /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function EditProfileForm({ user, busy, onSave }: { user: AuthUser; busy?: boolean; onSave?: (body: UpdateProfileBody) => void }) {
  const colors = useTheme();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [bankInfo, setBankInfo] = useState(user.bankInfo ?? '');
  const [isGoalkeeper, setIsGoalkeeper] = useState(user.isGoalkeeper);

  return (
    <>
      <AuthInput label="Tên hiển thị" accessibilityLabel="Tên hiển thị" value={displayName} onChangeText={setDisplayName} autoComplete="name" />
      <AuthInput label="Số điện thoại" accessibilityLabel="Số điện thoại" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <AuthInput label="Thông tin ngân hàng" accessibilityLabel="Thông tin ngân hàng" value={bankInfo} onChangeText={setBankInfo} />
      <View style={styles.switchRow}>
        <Text style={[Typography.body14, styles.grow, { color: colors.text }]}>Vị trí thủ môn</Text>
        <Switch accessibilityLabel="Vị trí thủ môn" value={isGoalkeeper} onValueChange={setIsGoalkeeper} disabled={busy} />
      </View>
      <AuthButton label="Lưu hồ sơ" disabled={!onSave || !displayName.trim() || busy}
        onPress={() => onSave?.({ displayName: displayName.trim(), phone: phone.trim(), bankInfo: bankInfo.trim(), isGoalkeeper })} />
    </>
  );
}

function PasswordForm({ onSave, busy }: { onSave?: (body: ChangePasswordBody) => void; busy?: boolean }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  return (
    <>
      <AuthInput label="Mật khẩu hiện tại" accessibilityLabel="Mật khẩu hiện tại" secureTextEntry autoComplete="current-password" value={currentPassword} onChangeText={setCurrentPassword} />
      <AuthInput label="Mật khẩu mới" accessibilityLabel="Mật khẩu mới" secureTextEntry autoComplete="new-password" value={newPassword} onChangeText={setNewPassword} />
      <AuthButton label="Đổi mật khẩu" disabled={!onSave || !currentPassword || !newPassword || busy}
        onPress={() => onSave?.({ currentPassword, newPassword })} />
    </>
  );
}

function FeedbackForm({ onSend, busy }: { onSend?: (body: CreateFeedbackBody) => void; busy?: boolean }) {
  const colors = useTheme();
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<CreateFeedbackBody['category']>('UX');
  const categories = [{ id: 'UX', label: 'Góp ý' }, { id: 'BUG', label: 'Báo lỗi' }] as const;

  return (
    <>
      <View style={styles.options}>
        {categories.map(({ id, label }) => (
          <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: category === id }} onPress={() => setCategory(id)}
            style={[styles.chip, { borderColor: category === id ? colors.borderActive : colors.border, backgroundColor: category === id ? colors.primarySurface : colors.surface }]}>
            <Text style={[Typography.metaStrong13, { color: colors.text }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <AuthInput label="Nội dung" accessibilityLabel="Nội dung góp ý" value={message} onChangeText={setMessage} multiline placeholder="Mô tả điều bạn muốn góp ý" />
      <AuthButton label="Gửi phản hồi" disabled={!onSend || !message.trim() || busy} onPress={() => onSend?.({ category, message: message.trim() })} />
    </>
  );
}

function MediaControls({ current, kind, actions, busy }: { current?: string | null; kind: 'avatar' | 'qr'; actions?: MediaAction; busy?: boolean }) {
  const colors = useTheme();
  const label = kind === 'avatar' ? 'ảnh đại diện' : 'mã QR';
  return (
    <>
      {current ? <Image source={current} accessibilityLabel={label} contentFit="contain" style={styles.preview} /> : null}
      <Text style={[Typography.small12, { color: colors.textSecondary }]}>PNG, JPEG hoặc WebP. Dung lượng tối đa 2 MB.</Text>
      <AuthButton label={`Chọn ${label}`} disabled={!actions?.onChoose || busy} onPress={() => actions?.onChoose?.()} />
      {current ? <AuthButton label={`Xóa ${label}`} variant="secondary" disabled={!actions?.onRemove || busy} onPress={() => actions?.onRemove?.()} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.card, borderWidth: BorderWidth.default, overflow: 'hidden' },
  title: { padding: Spacing.md },
  item: { borderTopWidth: BorderWidth.hairline },
  action: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  actionIcon: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  form: { gap: Spacing.md, padding: Spacing.md },
  grow: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { borderWidth: BorderWidth.default, borderRadius: Radius.md, minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md },
  preview: { width: '100%', height: 150 },
});
