import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AuthAlert, AuthButton, AuthHeader } from '@/components/auth';
import { ClubHeaderActions } from '@/components/club/club-directory';
import {
  ProfileActions,
  type ProfileActionResult,
  type SubmittedFeedbackItem,
} from '@/components/club/profile-actions';
import { AlertPopupModal, type AlertPopupVariant } from '@/components/modals';
import { BorderWidth, MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { PaymentOverview } from '@/components/club/payment-overview';
import { useTheme } from '@/hooks/use-theme';
import { ApiClientError } from '@/services/api';
import { feedbackService } from '@/services/feedback';
import { notificationService } from '@/services/notifications';
import { userService } from '@/services/users';
import type { ChangePasswordBody, CreateFeedbackBody, UpdateProfileBody } from '@/types';
import { getUserInitials } from '@/utils/format';
import { validateAndBuildImageDataUri } from '@/utils/image-upload';

interface ProfileAlertState {
  userId: string;
  variant: AlertPopupVariant;
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export default function ProfileTabScreen() {
  const colors = useTheme();
  const { user, isAuthenticated, isClubMember, isGuest, isPendingApproval, signOut, refreshUser } =
    useAuth();
  const userId = user?.id ?? '';

  const [qrState, setQrState] = useState<{ userId: string; image: string | null } | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alertModalState, setAlertModalState] = useState<ProfileAlertState | null>(null);
  const [submittedFeedbackState, setSubmittedFeedbackState] = useState<{
    userId: string;
    item: SubmittedFeedbackItem;
  } | null>(null);

  const isMountedRef = useRef(true);
  const activeUserIdRef = useRef(userId);
  const qrVersionRef = useRef(0);
  const unreadVersionRef = useRef(0);
  const busyRef = useRef(false);
  const pickingImageRef = useRef(false);

  const qrImage = qrState?.userId === userId ? qrState.image : null;
  const activeAlert = alertModalState?.userId === userId ? alertModalState : null;
  const submittedFeedback =
    submittedFeedbackState?.userId === userId ? submittedFeedbackState.item : null;

  const setQrForUser = useCallback((targetUserId: string, image: string | null) => {
    setQrState({ userId: targetUserId, image });
  }, []);

  const setAlertForUser = useCallback(
    (targetUserId: string, alert: Omit<ProfileAlertState, 'userId'> | null) => {
      setAlertModalState(alert ? { userId: targetUserId, ...alert } : null);
    },
    [],
  );

  useEffect(() => {
    activeUserIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadQrCode = useCallback(
    async (targetUserId: string) => {
      if (!targetUserId) return;
      const version = ++qrVersionRef.current;

      try {
        const res = await userService.getQrCode(targetUserId);
        if (
          !isMountedRef.current ||
          activeUserIdRef.current !== targetUserId ||
          qrVersionRef.current !== version
        ) {
          return;
        }
        setQrForUser(targetUserId, res.qrCodeImage);
      } catch {
        // Keep previous qrImage on transient load error
      }
    },
    [setQrForUser],
  );

  const loadUnreadCount = useCallback(async (targetUserId: string) => {
    if (!targetUserId) return;
    const version = ++unreadVersionRef.current;

    try {
      const res = await notificationService.getUnreadCount();
      if (
        !isMountedRef.current ||
        activeUserIdRef.current !== targetUserId ||
        unreadVersionRef.current !== version
      ) {
        return;
      }
      setUnreadCount(res.unreadCount);
    } catch {
      // Non-blocking badge fetch
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!userId || !isClubMember) return;
      void Promise.all([loadQrCode(userId), loadUnreadCount(userId)]);
    }, [userId, isClubMember, loadQrCode, loadUnreadCount]),
  );

  const handleCheckApprovalStatus = async (options?: { silentPending?: boolean }) => {
    const targetUserId = userId;
    if (!targetUserId || busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setAlertForUser(targetUserId, null);

    try {
      const nextUser = await refreshUser();
      if (!isMountedRef.current) return;
      if (nextUser && nextUser.role !== 'GUEST' && nextUser.membershipStatus === 'APPROVED') {
        setAlertForUser(nextUser.id, {
          variant: 'success',
          title: 'Đã được duyệt vào CLB',
          message: 'Tài khoản của bạn đã trở thành thành viên chính thức và có thể bình chọn, điểm danh.',
        });
      } else if (!options?.silentPending) {
        setAlertForUser(targetUserId, {
          variant: 'info',
          title: 'Vẫn đang chờ duyệt',
          message: 'Tài khoản của bạn hiện vẫn ở vai trò Khách. Ban cán sự sẽ sớm xem xét đơn gia nhập.',
        });
      }
    } catch (error) {
      if (!isMountedRef.current) return;
      if (error instanceof ApiClientError && error.code === 'MEMBERSHIP_REJECTED') {
        setAlertModalState({
          userId: '',
          variant: 'error',
          title: 'Đơn gia nhập bị từ chối',
          message: error.message,
        });
      } else {
        setAlertForUser(targetUserId, {
          variant: 'error',
          title: 'Không thể kiểm tra trạng thái',
          message:
            error instanceof ApiClientError
              ? error.message
              : 'Không thể kết nối máy chủ để kiểm tra trạng thái duyệt.',
        });
      }
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const handleRefresh = async () => {
    const targetUserId = userId;
    if (!targetUserId || refreshing) return;
    if (isPendingApproval) {
      setRefreshing(true);
      try {
        await handleCheckApprovalStatus({ silentPending: true });
      } finally {
        if (isMountedRef.current) setRefreshing(false);
      }
      return;
    }
    setRefreshing(true);
    setAlertForUser(targetUserId, null);
    try {
      await Promise.all([
        refreshUser(),
        loadQrCode(targetUserId),
        loadUnreadCount(targetUserId),
      ]);
    } catch (error) {
      if (isMountedRef.current && activeUserIdRef.current === targetUserId) {
        setAlertForUser(targetUserId, {
          variant: 'error',
          title: 'Không thể tải hồ sơ',
          message:
            error instanceof ApiClientError
              ? error.message
              : 'Không thể làm mới thông tin tài khoản.',
          retryLabel: 'Thử lại',
          onRetry: () => {
            setAlertModalState(null);
            void handleRefresh();
          },
        });
      }
    } finally {
      if (isMountedRef.current) {
        setRefreshing(false);
      }
    }
  };

  const handleSaveProfile = async (body: UpdateProfileBody): Promise<ProfileActionResult> => {
    const targetUserId = userId;
    if (!targetUserId || busyRef.current) {
      return { ok: false, error: 'Đang xử lý yêu cầu khác.' };
    }

    busyRef.current = true;
    setBusy(true);
    setAlertForUser(targetUserId, null);

    try {
      const res = await userService.updateProfile(body);
      await refreshUser();
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: true };
      }
      setAlertForUser(targetUserId, {
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
      return { ok: true };
    } catch (error) {
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: false, error: 'Không thể cập nhật hồ sơ.' };
      }
      return {
        ok: false,
        error:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể cập nhật hồ sơ. Vui lòng thử lại.',
      };
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const handleChangePassword = async (
    body: ChangePasswordBody,
    onConfirmed?: () => void,
  ): Promise<ProfileActionResult> => {
    const targetUserId = userId;
    if (!targetUserId || busyRef.current) {
      return { ok: false, error: 'Đang xử lý yêu cầu khác.' };
    }

    busyRef.current = true;
    setBusy(true);
    setAlertForUser(targetUserId, null);

    try {
      await userService.changePassword(body);
      onConfirmed?.();
      await signOut();
      return { ok: true };
    } catch (error) {
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: false, error: 'Không thể đổi mật khẩu.' };
      }
      return {
        ok: false,
        error:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể đổi mật khẩu. Vui lòng thử lại.',
      };
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const handleFeedback = async (body: CreateFeedbackBody): Promise<ProfileActionResult> => {
    const targetUserId = userId;
    if (!targetUserId || busyRef.current) {
      return { ok: false, error: 'Đang xử lý yêu cầu khác.' };
    }

    busyRef.current = true;
    setBusy(true);
    setAlertForUser(targetUserId, null);

    try {
      const res = await feedbackService.create({
        ...body,
        pagePath: '/profile',
      });
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: true };
      }
      setSubmittedFeedbackState({
        userId: targetUserId,
        item: {
          id: res.feedback.id,
          category: body.category ?? 'UX',
          status: res.feedback.status,
          message: body.message,
          createdAt: res.feedback.createdAt,
        },
      });
      setAlertForUser(targetUserId, {
        variant: 'success',
        title: 'Đã gửi phản hồi',
        message: res.message,
      });
      return { ok: true };
    } catch (error) {
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: false, error: 'Không thể gửi phản hồi.' };
      }
      return {
        ok: false,
        error:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể gửi phản hồi lúc này. Vui lòng thử lại.',
      };
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const uploadValidatedImage = async (
    kind: 'avatar' | 'qr',
    targetUserId: string,
    dataUri: string,
  ): Promise<ProfileActionResult> => {
    if (!targetUserId || activeUserIdRef.current !== targetUserId || busyRef.current) {
      return { ok: false, error: 'Đang xử lý yêu cầu khác.' };
    }

    busyRef.current = true;
    setBusy(true);

    try {
      if (kind === 'avatar') {
        const res = await userService.uploadAvatar({ avatar: dataUri });
        await refreshUser();
        if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
          return { ok: true };
        }
        setAlertForUser(targetUserId, {
          variant: 'success',
          title: 'Đã cập nhật',
          message: res.message,
        });
        return { ok: true };
      }

      const res = await userService.uploadQrCode({ qrCodeImage: dataUri });
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: true };
      }
      setQrForUser(targetUserId, dataUri);
      void loadQrCode(targetUserId);
      setAlertForUser(targetUserId, {
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
      return { ok: true };
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tải ảnh lên lúc này. Vui lòng thử lại.';
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: false, error: msg };
      }
      if (kind === 'qr') {
        setAlertForUser(targetUserId, {
          variant: 'error',
          title: 'Không thể tải mã QR',
          message: msg,
          retryLabel: 'Thử lại',
          onRetry: () => {
            setAlertModalState(null);
            void uploadValidatedImage('qr', targetUserId, dataUri);
          },
        });
      }
      return { ok: false, error: msg };
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const pickAndUploadImage = async (kind: 'avatar' | 'qr'): Promise<ProfileActionResult> => {
    const targetUserId = userId;
    if (!targetUserId || busyRef.current || pickingImageRef.current) {
      return { ok: false, error: 'Đang xử lý yêu cầu khác.' };
    }

    pickingImageRef.current = true;
    setAlertForUser(targetUserId, null);

    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          const msg = 'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh.';
          if (kind === 'qr' && isMountedRef.current && activeUserIdRef.current === targetUserId) {
            setAlertForUser(targetUserId, {
              variant: 'error',
              title: 'Chưa có quyền truy cập',
              message: msg,
            });
          }
          return { ok: false, error: msg };
        }
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
        base64: true,
      });

      if (pickerResult.canceled || !pickerResult.assets?.length) {
        return { ok: true, canceled: true };
      }

      const asset = pickerResult.assets[0];
      const validation = validateAndBuildImageDataUri({
        uri: asset.uri,
        mimeType: asset.mimeType,
        fileName: asset.fileName,
        fileSize: asset.fileSize,
        base64: asset.base64,
      });

      if (!validation.ok) {
        if (kind === 'qr' && isMountedRef.current && activeUserIdRef.current === targetUserId) {
          setAlertForUser(targetUserId, {
            variant: 'error',
            title: 'Ảnh không hợp lệ',
            message: validation.error,
          });
        }
        return { ok: false, error: validation.error };
      }

      pickingImageRef.current = false;
      return await uploadValidatedImage(kind, targetUserId, validation.dataUri);
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tải ảnh lên lúc này. Vui lòng thử lại.';
      if (kind === 'qr' && isMountedRef.current && activeUserIdRef.current === targetUserId) {
        setAlertForUser(targetUserId, {
          variant: 'error',
          title: 'Không thể tải mã QR',
          message: msg,
        });
      }
      return { ok: false, error: msg };
    } finally {
      pickingImageRef.current = false;
    }
  };

  const removeImage = async (kind: 'avatar' | 'qr'): Promise<ProfileActionResult> => {
    const targetUserId = userId;
    if (!targetUserId || busyRef.current) {
      return { ok: false, error: 'Đang xử lý yêu cầu khác.' };
    }

    busyRef.current = true;
    setBusy(true);
    setAlertForUser(targetUserId, null);

    try {
      if (kind === 'avatar') {
        const res = await userService.deleteAvatar();
        await refreshUser();
        if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
          return { ok: true };
        }
        setAlertForUser(targetUserId, {
          variant: 'success',
          title: 'Đã cập nhật',
          message: res.message,
        });
        return { ok: true };
      }

      const res = await userService.deleteQrCode();
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: true };
      }
      setQrForUser(targetUserId, null);
      setAlertForUser(targetUserId, {
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
      return { ok: true };
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể xóa ảnh lúc này. Vui lòng thử lại.';
      if (!isMountedRef.current || activeUserIdRef.current !== targetUserId) {
        return { ok: false, error: msg };
      }
      if (kind === 'qr') {
        setAlertForUser(targetUserId, {
          variant: 'error',
          title: 'Không thể xóa mã QR',
          message: msg,
          retryLabel: 'Thử lại',
          onRetry: () => {
            setAlertModalState(null);
            void removeImage('qr');
          },
        });
      }
      return { ok: false, error: msg };
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style="light" />
      <AuthHeader
        variant="brand"
        title="Tài khoản"
        subtitle={
          !user
            ? 'Chế độ Khách · Chưa đăng nhập'
            : isPendingApproval
              ? 'Vai trò Khách · Đang chờ Admin duyệt'
              : 'Hồ sơ và cài đặt của bạn'
        }
        rightActions={
          <ClubHeaderActions
            unreadCount={unreadCount}
            displayName={user?.displayName}
            avatar={user?.avatar}
            isGuest={isGuest}
            isAuthenticated={isAuthenticated}
          />
        }
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          user ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              tintColor={colors.primary}
            />
          ) : undefined
        }
        contentContainerStyle={styles.content}>
        {!user ? (
          <View
            testID="profile-guest-card"
            style={[
              styles.guestCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={styles.guestHeaderRow}>
              <View style={[styles.guestAvatar, { backgroundColor: colors.primarySurface }]}>
                <Ionicons name="person-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.guestIdentity}>
                <Text style={[Typography.section15, { color: colors.text }]}>Người dùng Khách</Text>
                <View style={[styles.guestRolePill, { backgroundColor: colors.primarySurface }]}>
                  <Text style={[Typography.chip12, { color: colors.primary }]}>
                    Khách · Chưa đăng nhập
                  </Text>
                </View>
              </View>
            </View>

            <Text style={[Typography.body14, { color: colors.textSecondary }]}>
              Bạn đang xem lịch đá, đội hình và danh sách thành viên ở chế độ chỉ xem. Đăng nhập
              hoặc đăng ký để gia nhập CLB, bình chọn trận đấu và theo dõi thanh toán.
            </Text>

            <View style={styles.guestActions}>
              <AuthButton label="ĐĂNG NHẬP" onPress={() => router.push('/(auth)/login')} />
              <AuthButton
                label="ĐĂNG KÝ THÀNH VIÊN"
                variant="secondary"
                onPress={() => router.push('/(auth)/register')}
              />
            </View>
          </View>
        ) : isPendingApproval ? (
          <>
            <AuthAlert
              variant="warning"
              title="Tài khoản đang chờ Admin duyệt"
              message="Hiện tại bạn đang ở vai trò Khách (chỉ xem). Sau khi Ban cán sự phê duyệt đơn gia nhập, bạn sẽ trở thành thành viên CLB và có thể bình chọn tham gia trận đấu."
            />

            <View
              testID="profile-pending-card"
              style={[
                styles.guestCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.guestHeaderRow}>
                <View style={[styles.guestAvatar, { backgroundColor: colors.primarySurface }]}>
                  <Text style={[Typography.title14, { color: colors.primary }]}>
                    {getUserInitials(user.displayName)}
                  </Text>
                </View>
                <View style={styles.guestIdentity}>
                  <Text numberOfLines={1} style={[Typography.section15, { color: colors.text }]}>
                    {user.displayName}
                  </Text>
                  <Text numberOfLines={1} style={[Typography.small12, { color: colors.textSecondary }]}>
                    @{user.username}
                  </Text>
                </View>
                <View style={[styles.guestRolePill, { backgroundColor: colors.warningBackground }]}>
                  <Text style={[Typography.chip12, { color: colors.warning }]}>
                    Khách · Chờ duyệt
                  </Text>
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.infoList}>
                <View style={styles.infoRow}>
                  <Text style={[Typography.small12, { color: colors.textSecondary }]}>Email</Text>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                    {user.email ?? '—'}
                  </Text>
                </View>
                {user.phone ? (
                  <View style={styles.infoRow}>
                    <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                      Số điện thoại
                    </Text>
                    <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                      {user.phone}
                    </Text>
                  </View>
                ) : null}
              </View>

              <AuthButton
                label="KIỂM TRA TRẠNG THÁI DUYỆT"
                onPress={() => void handleCheckApprovalStatus()}
                loading={busy}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đăng xuất"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => {
                void signOut();
              }}
              style={({ pressed }) => [
                styles.logoutBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
                busy && styles.disabled,
                pressed && !busy && styles.pressed,
              ]}>
              <Ionicons name="log-out-outline" size={18} color={colors.danger} />
              <Text style={[Typography.title14, { color: colors.danger }]}>Đăng xuất</Text>
            </Pressable>
          </>
        ) : (
          <>
            {isClubMember && (
              <PaymentOverview key={user.id + user.role} userId={user.id} admin={user.role === 'ADMIN'} />
            )}
            <ProfileActions
              key={user.id}
              user={user}
              qrImage={qrImage}
              busy={busy}
              submittedFeedback={submittedFeedback}
              onSaveProfile={handleSaveProfile}
              onChangePassword={handleChangePassword}
              onFeedback={handleFeedback}
              avatar={{
                onChoose: () => pickAndUploadImage('avatar'),
                onRemove: () => removeImage('avatar'),
              }}
              qr={{
                onChoose: () => pickAndUploadImage('qr'),
                onRemove: () => removeImage('qr'),
              }}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đăng xuất"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => {
                void signOut();
              }}
              style={({ pressed }) => [
                styles.logoutBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
                busy && styles.disabled,
                pressed && !busy && styles.pressed,
              ]}>
              <Ionicons name="log-out-outline" size={18} color={colors.danger} />
              <Text style={[Typography.title14, { color: colors.danger }]}>Đăng xuất</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <AlertPopupModal
        testID="profile-alert-modal"
        visible={Boolean(activeAlert)}
        variant={activeAlert?.variant ?? 'info'}
        title={activeAlert?.title ?? ''}
        message={activeAlert?.message}
        retryLabel={activeAlert?.retryLabel}
        onClose={() => setAlertModalState(null)}
        onRetry={activeAlert?.onRetry}
        busy={busy}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  logoutBtn: {
    width: '100%',
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    paddingVertical: 14,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  guestCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  guestHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  guestAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  guestIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    alignItems: 'flex-start',
  },
  guestRolePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  guestActions: {
    gap: Spacing.sm,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  infoList: {
    gap: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.78,
  },
});
