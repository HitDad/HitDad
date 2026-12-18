import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ComponentProps, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthInput } from '@/components/auth';
import { FormPopupModal } from '@/components/modals';
import {
  BorderWidth,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type {
  AuthUser,
  ChangePasswordBody,
  CreateFeedbackBody,
  FeedbackCategory,
  FeedbackStatus,
  UpdateProfileBody,
} from '@/types';
import { formatRelativeTime, getUserInitials } from '@/utils/format';

const FEEDBACK_MIN_LENGTH = 10;
const FEEDBACK_MAX_LENGTH = 2000;

export type ProfileActionResult =
  | { ok: true; canceled?: boolean }
  | { ok: false; error: string };

type MediaAction = {
  onChoose?: () => Promise<ProfileActionResult> | void;
  onRemove?: () => Promise<ProfileActionResult> | void;
};

type ProfileModalId = 'profile' | 'phone' | 'bank' | 'position' | 'password' | 'feedback';

type ProfileModalForm =
  | { kind: 'profile'; displayName: string; error: string | null }
  | { kind: 'phone'; value: string; error: string | null }
  | { kind: 'bank'; value: string; error: string | null }
  | { kind: 'position'; isGoalkeeper: boolean; error: string | null }
  | { kind: 'password'; currentPassword: string; newPassword: string; error: string | null }
  | { kind: 'feedback'; category: FeedbackCategory; message: string; error: string | null };

export interface SubmittedFeedbackItem {
  id: string;
  category: FeedbackCategory;
  status: FeedbackStatus;
  message: string;
  createdAt: string;
}

const FEEDBACK_CATEGORIES: readonly { id: FeedbackCategory; label: string }[] = [
  { id: 'UX', label: 'Góp ý' },
  { id: 'BUG', label: 'Báo lỗi' },
  { id: 'FEATURE', label: 'Đề xuất' },
  { id: 'OTHER', label: 'Khác' },
];

const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  UX: 'Góp ý',
  BUG: 'Báo lỗi',
  FEATURE: 'Đề xuất',
  OTHER: 'Khác',
};

const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  NEW: 'Mới',
  REVIEWING: 'Đang xem',
  RESOLVED: 'Đã xử lý',
};

const POSITION_OPTIONS = [
  { value: false, label: 'Cầu thủ sân' },
  { value: true, label: 'Thủ môn' },
] as const;

const TEXT_FIELD_META: Record<
  'phone' | 'bank',
  {
    label: string;
    accessibilityLabel: string;
    placeholder: string;
    keyboardType?: ComponentProps<typeof AuthInput>['keyboardType'];
  }
> = {
  phone: {
    label: 'Số điện thoại',
    accessibilityLabel: 'Số điện thoại',
    placeholder: 'VD: 0901 234 567',
    keyboardType: 'phone-pad',
  },
  bank: {
    label: 'Tài khoản ngân hàng',
    accessibilityLabel: 'Thông tin ngân hàng',
    placeholder: 'VD: MB Bank, 0901 234 568',
  },
};

/**
 * Figma `05 Tài khoản` profile sections (`Profile card`, `Thông tin cá nhân`,
 * `Đăng nhập & bảo mật`, dashed `Mã QR nhận tiền`, `Góp ý & phản hồi`)
 * with popup editors (`FormPopupModal`), avatar/QR upload controls, password change, and feedback.
 */
export function ProfileActions({
  user,
  qrImage,
  busy,
  submittedFeedback,
  onSaveProfile,
  onChangePassword,
  onFeedback,
  avatar,
  qr,
}: {
  user: AuthUser;
  qrImage?: string | null;
  busy?: boolean;
  submittedFeedback?: SubmittedFeedbackItem | null;
  onSaveProfile?: (body: UpdateProfileBody) => Promise<ProfileActionResult>;
  onChangePassword?: (
    body: ChangePasswordBody,
    onConfirmed?: () => void,
  ) => Promise<ProfileActionResult>;
  onFeedback?: (body: CreateFeedbackBody) => Promise<ProfileActionResult>;
  avatar?: MediaAction;
  qr?: MediaAction;
}) {
  const colors = useTheme();
  const [modalForm, setModalForm] = useState<ProfileModalForm | null>(null);

  const openModal = (kind: ProfileModalId) => {
    if (busy) return;
    switch (kind) {
      case 'profile':
        setModalForm({ kind: 'profile', displayName: user.displayName, error: null });
        break;
      case 'phone':
        setModalForm({ kind: 'phone', value: user.phone ?? '', error: null });
        break;
      case 'bank':
        setModalForm({ kind: 'bank', value: user.bankInfo ?? '', error: null });
        break;
      case 'position':
        setModalForm({ kind: 'position', isGoalkeeper: user.isGoalkeeper, error: null });
        break;
      case 'password':
        setModalForm({ kind: 'password', currentPassword: '', newPassword: '', error: null });
        break;
      case 'feedback':
        setModalForm({ kind: 'feedback', category: 'UX', message: '', error: null });
        break;
    }
  };

  const closeModal = () => {
    if (busy) return;
    setModalForm(null);
  };

  const setActiveError = (expectedKind: ProfileModalId, error: string) => {
    setModalForm((prev) => (prev && prev.kind === expectedKind ? { ...prev, error } : prev));
  };

  const handleAvatarAction = async (action?: () => Promise<ProfileActionResult> | void) => {
    if (!action || busy) return;
    setModalForm((prev) => (prev?.kind === 'profile' ? { ...prev, error: null } : prev));
    const result = await action();
    if (!result) return;
    if (!result.ok) {
      setActiveError('profile', result.error);
      return;
    }
    if (!result.canceled) {
      setModalForm(null);
    }
  };

  const handleSaveProfilePatch = async (
    expectedKind: 'profile' | 'phone' | 'bank' | 'position',
    patch: UpdateProfileBody,
  ) => {
    if (!onSaveProfile) return;
    const result = await onSaveProfile(patch);
    if (result.ok) {
      setModalForm(null);
      return;
    }
    setActiveError(expectedKind, result.error);
  };

  const handleSubmitModal = async () => {
    if (!modalForm || busy) return;

    switch (modalForm.kind) {
      case 'profile': {
        const trimmed = modalForm.displayName.trim();
        if (!trimmed) {
          setActiveError('profile', 'Tên hiển thị không được để trống.');
          return;
        }
        if (trimmed.length > 50) {
          setActiveError('profile', 'Tên hiển thị tối đa 50 ký tự.');
          return;
        }
        await handleSaveProfilePatch('profile', {
          displayName: trimmed,
          phone: user.phone ?? '',
          bankInfo: user.bankInfo ?? '',
          isGoalkeeper: user.isGoalkeeper,
        });
        return;
      }
      case 'phone':
      case 'bank': {
        const trimmed = modalForm.value.trim();
        await handleSaveProfilePatch(modalForm.kind, {
          displayName: user.displayName,
          phone: modalForm.kind === 'phone' ? trimmed : (user.phone ?? ''),
          bankInfo: modalForm.kind === 'bank' ? trimmed : (user.bankInfo ?? ''),
          isGoalkeeper: user.isGoalkeeper,
        });
        return;
      }
      case 'position': {
        await handleSaveProfilePatch('position', {
          displayName: user.displayName,
          phone: user.phone ?? '',
          bankInfo: user.bankInfo ?? '',
          isGoalkeeper: modalForm.isGoalkeeper,
        });
        return;
      }
      case 'password': {
        if (!modalForm.currentPassword) {
          setActiveError('password', 'Vui lòng nhập mật khẩu hiện tại.');
          return;
        }
        if (modalForm.newPassword.length < 6) {
          setActiveError('password', 'Mật khẩu mới phải có tối thiểu 6 ký tự.');
          return;
        }
        if (modalForm.currentPassword === modalForm.newPassword) {
          setActiveError('password', 'Mật khẩu mới không được trùng với mật khẩu hiện tại.');
          return;
        }
        if (!onChangePassword) return;
        const result = await onChangePassword(
          {
            currentPassword: modalForm.currentPassword,
            newPassword: modalForm.newPassword,
          },
          () => setModalForm(null),
        );
        if (result.ok) {
          setModalForm(null);
          return;
        }
        setActiveError('password', result.error);
        return;
      }
      case 'feedback': {
        const trimmed = modalForm.message.trim();
        if (trimmed.length < FEEDBACK_MIN_LENGTH) {
          setActiveError('feedback', `Nội dung phản hồi cần ít nhất ${FEEDBACK_MIN_LENGTH} ký tự.`);
          return;
        }
        if (trimmed.length > FEEDBACK_MAX_LENGTH) {
          setActiveError('feedback', `Nội dung phản hồi tối đa ${FEEDBACK_MAX_LENGTH} ký tự.`);
          return;
        }
        if (!onFeedback) return;
        const result = await onFeedback({ category: modalForm.category, message: trimmed });
        if (result.ok) {
          setModalForm(null);
          return;
        }
        setActiveError('feedback', result.error);
        return;
      }
    }
  };

  const modalMeta: Record<
    ProfileModalId,
    { title: string; subtitle?: string; submitDisabled: boolean }
  > = {
    profile: {
      title: 'Chỉnh sửa hồ sơ',
      subtitle: `@${user.username}`,
      submitDisabled: !onSaveProfile,
    },
    phone: {
      title: 'Số điện thoại',
      submitDisabled: !onSaveProfile,
    },
    bank: {
      title: 'Tài khoản ngân hàng',
      submitDisabled: !onSaveProfile,
    },
    position: {
      title: 'Vị trí thi đấu',
      submitDisabled: !onSaveProfile,
    },
    password: {
      title: 'Đổi mật khẩu',
      subtitle: 'Bạn sẽ cần đăng nhập lại sau khi đổi mật khẩu.',
      submitDisabled: !onChangePassword,
    },
    feedback: {
      title: 'Góp ý & phản hồi',
      subtitle: '10–2.000 ký tự',
      submitDisabled: !onFeedback,
    },
  };

  const activeMeta = modalForm ? modalMeta[modalForm.kind] : null;

  return (
    <View style={styles.stack}>
      {/* Profile Card (Figma 05 `Profile card`) */}
      <View
        style={[
          styles.profileCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={styles.profileTopRow}>
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Chỉnh sửa ảnh đại diện và hồ sơ"
            onPress={() => openModal('profile')}
            style={({ pressed }) => [
              styles.profileAvatar,
              { backgroundColor: colors.primarySurface },
              pressed && !busy && styles.pressed,
            ]}>
            <Text style={[Typography.cardTitle, { color: colors.primary }]}>
              {getUserInitials(user.displayName)}
            </Text>
            {user.avatar ? (
              <Image source={user.avatar} contentFit="cover" style={StyleSheet.absoluteFill} />
            ) : null}
          </Pressable>

          <View style={styles.profileIdentity}>
            <Text numberOfLines={1} style={[Typography.section15, { color: colors.text }]}>
              {user.displayName}
            </Text>
            <Text numberOfLines={1} style={[Typography.small12, { color: colors.textSecondary }]}>
              {`@${user.username}`}
            </Text>
            <View style={styles.profileChipsRow}>
              <View style={[styles.softChip, { backgroundColor: colors.primarySurface }]}>
                <Text style={[Typography.chip12, { color: colors.primary }]}>
                  {user.isGoalkeeper ? 'Thủ môn' : 'Cầu thủ sân'}
                </Text>
              </View>
              {user.role === 'ADMIN' ? (
                <View style={[styles.softChip, { backgroundColor: colors.primarySurface }]}>
                  <Text style={[Typography.chip12, { color: colors.primary }]}>Admin</Text>
                </View>
              ) : null}
            </View>
          </View>

          <Pressable
            disabled={busy}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Sửa hồ sơ"
            accessibilityState={{ disabled: busy }}
            onPress={() => openModal('profile')}
            style={({ pressed }) => pressed && !busy && styles.pressed}>
            <Text style={[Typography.metaStrong13, { color: colors.primary }]}>Sửa</Text>
          </Pressable>
        </View>
      </View>

      {/* Section 1: Thông tin cá nhân */}
      <SectionHeader title="Thông tin cá nhân" />
      <View
        style={[
          styles.groupedCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <InfoRow
          icon="call-outline"
          title="Số điện thoại"
          value={user.phone?.trim() ? user.phone : 'Chưa cập nhật'}
          actionLabel={user.phone?.trim() ? 'Đổi' : 'Thêm'}
          disabled={busy}
          onActionPress={() => openModal('phone')}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <InfoRow
          icon="card-outline"
          title="Tài khoản ngân hàng"
          value={user.bankInfo?.trim() ? user.bankInfo : 'Chưa cập nhật'}
          actionLabel={user.bankInfo?.trim() ? 'Đổi' : 'Thêm'}
          disabled={busy}
          onActionPress={() => openModal('bank')}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <InfoRow
          icon="person-outline"
          title="Vị trí thi đấu"
          value={user.isGoalkeeper ? 'Thủ môn' : 'Cầu thủ sân'}
          actionLabel="Đổi"
          disabled={busy}
          onActionPress={() => openModal('position')}
        />
      </View>

      {/* Section 2: Đăng nhập & bảo mật */}
      <SectionHeader title="Đăng nhập & bảo mật" />
      <View
        style={[
          styles.groupedCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <InfoRow icon="person-outline" title="Tên đăng nhập" value={user.username} />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <InfoRow
          icon="mail-outline"
          title="Email"
          value={user.email ? `${user.email}, đã xác thực` : 'Chưa cập nhật'}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <InfoRow
          icon="lock-closed-outline"
          title="Mật khẩu"
          value="Nhấn Đổi để cập nhật mật khẩu"
          actionLabel="Đổi"
          disabled={busy}
          onActionPress={() => openModal('password')}
        />
      </View>

      {/* Section 3: Mã QR nhận tiền */}
      <SectionHeader title="Mã QR nhận tiền" subtitle="Dùng khi bạn thu tiền sân" />
      <View
        style={[
          styles.qrCard,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}>
        {qrImage ? (
          <>
            <View
              style={[
                styles.qrPreviewFrame,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Image
                source={qrImage}
                accessibilityLabel="mã QR"
                contentFit="contain"
                style={styles.qrPreviewImage}
              />
            </View>
            <Text style={[Typography.small12, styles.qrCenteredText, { color: colors.textSecondary }]}>
              PNG, JPEG hoặc WebP. Dung lượng tối đa 2 MB.
            </Text>
            <View style={styles.qrActionStack}>
              <Pressable
                disabled={!qr?.onChoose || busy}
                accessibilityRole="button"
                onPress={() => void qr?.onChoose?.()}
                style={({ pressed }) => [
                  styles.qrWhiteBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  (!qr?.onChoose || busy) && styles.disabledOpacity,
                  pressed && !busy && styles.pressed,
                ]}>
                <Text style={[Typography.button15, { color: colors.text }]}>Đổi mã QR</Text>
              </Pressable>
              <Pressable
                disabled={!qr?.onRemove || busy}
                accessibilityRole="button"
                onPress={() => void qr?.onRemove?.()}
                style={({ pressed }) => [
                  styles.qrWhiteBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  (!qr?.onRemove || busy) && styles.disabledOpacity,
                  pressed && !busy && styles.pressed,
                ]}>
                <Text style={[Typography.button15, { color: colors.danger }]}>Xóa mã QR</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={[styles.qrIconTile, { backgroundColor: colors.primarySurface }]}>
              <Ionicons name="qr-code-outline" size={24} color={colors.primary} />
            </View>
            <Text style={[Typography.title14, { color: colors.text }]}>Chưa có mã QR</Text>
            <Text style={[Typography.small12, styles.qrCenteredText, { color: colors.textSecondary }]}>
              Thành viên quét mã này khi chuyển tiền cho bạn
            </Text>
            <Pressable
              disabled={!qr?.onChoose || busy}
              accessibilityRole="button"
              onPress={() => void qr?.onChoose?.()}
              style={({ pressed }) => [
                styles.qrWhiteBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
                (!qr?.onChoose || busy) && styles.disabledOpacity,
                pressed && !busy && styles.pressed,
              ]}>
              <Text style={[Typography.button15, { color: colors.text }]}>Tải lên mã QR</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Section 4: Góp ý & phản hồi (styled per Figma 158:1584 HD/Feedback card) */}
      <SectionHeader title="Góp ý & phản hồi" subtitle="10–2.000 ký tự" />
      <View
        style={[
          styles.feedbackCardShell,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <Pressable
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          onPress={() => openModal('feedback')}
          style={({ pressed }) => [styles.feedbackHeaderRow, pressed && !busy && styles.pressed]}>
          <View style={[styles.iconTile, { backgroundColor: colors.primarySurface }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
          </View>
          <View style={styles.rowTextCol}>
            <Text style={[Typography.title14, { color: colors.text }]}>Góp ý / Báo lỗi</Text>
            <Text numberOfLines={1} style={[Typography.small12, { color: colors.textSecondary }]}>
              Gửi góp ý, báo lỗi hoặc đề xuất tính năng
            </Text>
          </View>
          <Text style={[Typography.metaStrong13, { color: colors.primary }]}>Gửi</Text>
        </Pressable>
      </View>

      {submittedFeedback ? (
        <FeedbackCard
          item={submittedFeedback}
          senderName={user.displayName}
          senderAvatar={user.avatar}
        />
      ) : null}

      <FormPopupModal
        testID={modalForm ? `profile-${modalForm.kind}-modal` : 'profile-form-modal'}
        visible={Boolean(modalForm)}
        title={activeMeta?.title ?? ''}
        subtitle={activeMeta?.subtitle}
        errorMessage={modalForm?.error}
        busy={busy}
        cancelLabel="Hủy"
        submitLabel="Lưu"
        submitDisabled={activeMeta?.submitDisabled ?? true}
        onCancel={closeModal}
        onSubmit={() => void handleSubmitModal()}>
        {modalForm?.kind === 'profile' ? (
          <>
            <View style={styles.avatarControlsBlock}>
              <View style={styles.avatarPreviewRow}>
                <View style={[styles.modalAvatarPreview, { backgroundColor: colors.primarySurface }]}>
                  <Text style={[Typography.section15, { color: colors.primary }]}>
                    {getUserInitials(user.displayName)}
                  </Text>
                  {user.avatar ? (
                    <Image source={user.avatar} contentFit="cover" style={StyleSheet.absoluteFill} />
                  ) : null}
                </View>
                <View style={styles.avatarHeaderText}>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>Ảnh đại diện</Text>
                  <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                    PNG, JPEG hoặc WebP. Dung lượng tối đa 2 MB.
                  </Text>
                </View>
              </View>
              <View style={styles.inlineActionsRow}>
                <AuthButton
                  label={user.avatar ? 'Đổi ảnh đại diện' : 'Chọn ảnh đại diện'}
                  disabled={!avatar?.onChoose || busy}
                  onPress={() => void handleAvatarAction(avatar?.onChoose)}
                  style={styles.inlineActionBtn}
                />
                {user.avatar ? (
                  <AuthButton
                    label="Xóa ảnh đại diện"
                    variant="secondary"
                    disabled={!avatar?.onRemove || busy}
                    onPress={() => void handleAvatarAction(avatar?.onRemove)}
                    style={styles.inlineActionBtn}
                  />
                ) : null}
              </View>
            </View>

            <AuthInput
              label="Tên hiển thị"
              accessibilityLabel="Tên hiển thị"
              value={modalForm.displayName}
              editable={!busy}
              autoComplete="name"
              onChangeText={(text) =>
                setModalForm((prev) =>
                  prev?.kind === 'profile' ? { ...prev, displayName: text, error: null } : prev,
                )
              }
            />
          </>
        ) : null}

        {modalForm?.kind === 'phone' || modalForm?.kind === 'bank' ? (
          <AuthInput
            label={TEXT_FIELD_META[modalForm.kind].label}
            accessibilityLabel={TEXT_FIELD_META[modalForm.kind].accessibilityLabel}
            value={modalForm.value}
            placeholder={TEXT_FIELD_META[modalForm.kind].placeholder}
            keyboardType={TEXT_FIELD_META[modalForm.kind].keyboardType}
            editable={!busy}
            onChangeText={(text) =>
              setModalForm((prev) =>
                prev && (prev.kind === 'phone' || prev.kind === 'bank')
                  ? { ...prev, value: text, error: null }
                  : prev,
              )
            }
          />
        ) : null}

        {modalForm?.kind === 'position' ? (
          <View style={styles.pillOptionsRow}>
            {POSITION_OPTIONS.map((opt) => {
              const selected = modalForm.isGoalkeeper === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: busy }}
                  onPress={() =>
                    setModalForm((prev) =>
                      prev?.kind === 'position'
                        ? { ...prev, isGoalkeeper: opt.value, error: null }
                        : prev,
                    )
                  }
                  style={({ pressed }) => [
                    styles.pillChip,
                    {
                      backgroundColor: selected ? colors.primaryFill : colors.surface,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                    pressed && !busy && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      Typography.chip12,
                      { color: selected ? colors.onPrimary : colors.textSecondary },
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {modalForm?.kind === 'password' ? (
          <>
            <AuthInput
              label="Mật khẩu hiện tại"
              accessibilityLabel="Mật khẩu hiện tại"
              secureTextEntry
              autoComplete="current-password"
              value={modalForm.currentPassword}
              editable={!busy}
              onChangeText={(text) =>
                setModalForm((prev) =>
                  prev?.kind === 'password'
                    ? { ...prev, currentPassword: text, error: null }
                    : prev,
                )
              }
            />
            <AuthInput
              label="Mật khẩu mới"
              accessibilityLabel="Mật khẩu mới"
              secureTextEntry
              autoComplete="new-password"
              helperText="Tối thiểu 6 ký tự."
              value={modalForm.newPassword}
              editable={!busy}
              onChangeText={(text) =>
                setModalForm((prev) =>
                  prev?.kind === 'password' ? { ...prev, newPassword: text, error: null } : prev,
                )
              }
            />
          </>
        ) : null}

        {modalForm?.kind === 'feedback' ? (
          <>
            <View style={styles.pillOptionsRow}>
              {FEEDBACK_CATEGORIES.map(({ id, label }) => {
                const selected = modalForm.category === id;
                return (
                  <Pressable
                    key={id}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: busy }}
                    onPress={() =>
                      setModalForm((prev) =>
                        prev?.kind === 'feedback' ? { ...prev, category: id, error: null } : prev,
                      )
                    }
                    style={({ pressed }) => [
                      styles.pillChip,
                      {
                        backgroundColor: selected ? colors.primaryFill : colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && !busy && styles.pressed,
                    ]}>
                    <Text
                      style={[
                        Typography.chip12,
                        { color: selected ? colors.onPrimary : colors.textSecondary },
                      ]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <AuthInput
              label="Nội dung"
              accessibilityLabel="Nội dung góp ý"
              value={modalForm.message}
              editable={!busy}
              onChangeText={(text) =>
                setModalForm((prev) =>
                  prev?.kind === 'feedback' ? { ...prev, message: text, error: null } : prev,
                )
              }
              multiline
              placeholder="Mô tả điều bạn muốn góp ý (10–2.000 ký tự)"
              helperText={`${modalForm.message.trim().length}/${FEEDBACK_MAX_LENGTH} ký tự (tối thiểu ${FEEDBACK_MIN_LENGTH} ký tự)`}
            />
          </>
        ) : null}
      </FormPopupModal>
    </View>
  );
}

/** Figma `Section header` (`pt-[8px] px-[4px]`, `15px SemiBold` + optional `12px` right meta). */
function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const colors = useTheme();

  return (
    <View style={styles.sectionHeader}>
      <Text style={[Typography.section15, { color: colors.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[Typography.small12, { color: colors.textSecondary }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

/** Figma `Info row` (`py-[12px] gap-[12px]`, `36×36` icon tile, title + subtitle, optional right action). */
function InfoRow({
  icon,
  title,
  value,
  actionLabel,
  disabled,
  onActionPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  value: string;
  actionLabel?: string;
  disabled?: boolean;
  onActionPress?: () => void;
}) {
  const colors = useTheme();

  return (
    <View style={styles.infoRow}>
      <View style={[styles.iconTile, { backgroundColor: colors.primarySurface }]}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={styles.rowTextCol}>
        <Text numberOfLines={1} style={[Typography.title14, { color: colors.text }]}>
          {title}
        </Text>
        <Text numberOfLines={2} style={[Typography.small12, { color: colors.textSecondary }]}>
          {value}
        </Text>
      </View>
      {actionLabel && onActionPress ? (
        <Pressable
          disabled={disabled}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel} ${title}`}
          accessibilityState={{ disabled }}
          onPress={onActionPress}
          style={({ pressed }) => pressed && !disabled && styles.pressed}>
          <Text style={[Typography.metaStrong13, { color: colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Feedback item card matching Figma `HD/Feedback card` (`158:1584`):
 * `16px` radius, `1.5px` border, `14px` padding, `8px` gap, type/status pills,
 * relative time, title, body, and `24×24` sender footer.
 */
export function FeedbackCard({
  item,
  senderName,
  senderAvatar,
  actionLabel,
  onActionPress,
}: {
  item: SubmittedFeedbackItem;
  senderName: string;
  senderAvatar?: string | null;
  actionLabel?: string;
  onActionPress?: () => void;
}) {
  const colors = useTheme();
  const isNew = item.status === 'NEW';
  const isReviewing = item.status === 'REVIEWING';
  const relativeTime = formatRelativeTime(item.createdAt) || 'Vừa xong';

  return (
    <View
      style={[
        styles.feedbackCardShell,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <View style={styles.feedbackMetaRow}>
        <View style={[styles.feedbackPill, { backgroundColor: colors.primarySurface }]}>
          <Text style={[Typography.chip12, { color: colors.primary }]}>
            {FEEDBACK_CATEGORY_LABELS[item.category]}
          </Text>
        </View>
        <View
          style={[
            styles.feedbackPill,
            isNew
              ? { backgroundColor: colors.primaryFill }
              : isReviewing
                ? { backgroundColor: colors.primarySurface }
                : {
                    backgroundColor: colors.surface,
                    borderWidth: BorderWidth.default,
                    borderColor: colors.border,
                  },
          ]}>
          <Text
            style={[
              Typography.chip12,
              {
                color: isNew
                  ? colors.onPrimary
                  : isReviewing
                    ? colors.primary
                    : colors.textSecondary,
              },
            ]}>
            {FEEDBACK_STATUS_LABELS[item.status]}
          </Text>
        </View>
        <View style={styles.spacer} />
        <Text style={[Typography.small12, { color: colors.textSecondary }]}>{relativeTime}</Text>
      </View>

      <Text style={[Typography.title14, { color: colors.text }]}>Phản hồi đã gửi</Text>
      <Text style={[Typography.small12, { color: colors.textSecondary }]}>{item.message}</Text>

      <View style={styles.feedbackFooterRow}>
        <View style={[styles.feedbackMiniAvatar, { backgroundColor: colors.primarySurface }]}>
          <Text style={[Typography.caption11, { color: colors.primary }]}>
            {getUserInitials(senderName)}
          </Text>
          {senderAvatar ? (
            <Image source={senderAvatar} contentFit="cover" style={StyleSheet.absoluteFill} />
          ) : null}
        </View>
        <Text numberOfLines={1} style={[Typography.small12, styles.growText, { color: colors.text }]}>
          {senderName}
        </Text>
        {actionLabel && onActionPress ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={onActionPress}
            style={({ pressed }) => pressed && styles.pressed}>
            <Text style={[Typography.metaStrong13, { color: colors.primary }]}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: Spacing.md,
  },
  profileCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.lg,
    gap: 14,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  profileIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  profileChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  softChip: {
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sectionHeader: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  groupedCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    width: '100%',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  avatarControlsBlock: {
    gap: Spacing.sm,
  },
  avatarPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  modalAvatarPreview: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatarHeaderText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  inlineActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  inlineActionBtn: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 10,
  },
  pillOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pillChip: {
    borderWidth: BorderWidth.default,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    borderStyle: 'dashed',
    paddingTop: Spacing.screen,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    gap: 10,
  },
  qrIconTile: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCenteredText: {
    textAlign: 'center',
  },
  qrPreviewFrame: {
    width: 160,
    height: 160,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    padding: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrPreviewImage: {
    width: '100%',
    height: '100%',
  },
  qrActionStack: {
    width: '100%',
    gap: Spacing.sm,
  },
  qrWhiteBtn: {
    width: '100%',
    height: 50,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackCardShell: {
    borderRadius: Radius.lg,
    borderWidth: BorderWidth.default,
    padding: 14,
    gap: Spacing.sm,
  },
  feedbackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  feedbackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedbackPill: {
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  spacer: {
    flex: 1,
  },
  feedbackFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  feedbackMiniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  growText: {
    flex: 1,
    minWidth: 0,
  },
  disabledOpacity: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.78,
  },
});
