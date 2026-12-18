import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { AuthHeader } from '@/components/auth';
import {
  ClubDirectory,
  ClubHeaderActions,
  type MemberEditSaveResult,
} from '@/components/club/club-directory';
import { AlertPopupModal, type AlertPopupVariant, ConfirmModal } from '@/components/modals';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { ApiClientError } from '@/services/api';
import { notificationService } from '@/services/notifications';
import { userService } from '@/services/users';
import type {
  ApiSkillTier,
  MembershipRequest,
  ReviewMembershipDecision,
  UserMember,
} from '@/types';

interface ClubAlertState {
  variant: AlertPopupVariant;
  title: string;
  message: string;
  retryKind?: 'members' | 'requests';
}

export default function ClubTabScreen() {
  const colors = useTheme();
  const { user, isAuthenticated, isClubMember, isAdmin, isGuest, refreshUser } = useAuth();

  const [members, setMembers] = useState<UserMember[] | undefined>(undefined);
  const [requests, setRequests] = useState<MembershipRequest[] | undefined>(undefined);
  const [requestCount, setRequestCount] = useState<number | undefined>(undefined);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alertModal, setAlertModal] = useState<ClubAlertState | null>(null);
  const [memberPendingDelete, setMemberPendingDelete] = useState<UserMember | null>(null);

  const isMountedRef = useRef(true);
  const loadVersionRef = useRef(0);
  const requestsVersionRef = useRef(0);
  const busyRef = useRef(false);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadRequestCount = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await userService.getMembershipRequestsCount();
      if (!isMountedRef.current) return;
      setRequestCount(res.count);
    } catch {
      // Non-blocking badge count fetch; surfaced on explicit request load if needed.
    }
  }, [isAdmin]);

  const loadRequests = useCallback(
    async (options?: { silentError?: boolean }) => {
      if (!isAdmin) return;
      const version = ++requestsVersionRef.current;
      setLoadingRequests(true);

      try {
        const [reqRes, countRes] = await Promise.all([
          userService.getMembershipRequests(),
          userService.getMembershipRequestsCount(),
        ]);
        if (!isMountedRef.current || requestsVersionRef.current !== version) return;
        setRequests(reqRes.requests);
        setRequestCount(countRes.count);
        if (!options?.silentError) {
          setAlertModal((prev) => (prev?.variant === 'error' ? null : prev));
        }
      } catch (error) {
        if (!isMountedRef.current || requestsVersionRef.current !== version) return;
        if (!options?.silentError) {
          setAlertModal({
            variant: 'error',
            title: 'Không thể tải đơn gia nhập',
            message:
              error instanceof ApiClientError
                ? error.message
                : 'Không thể tải danh sách đơn gia nhập.',
            retryKind: 'requests',
          });
        }
      } finally {
        if (isMountedRef.current && requestsVersionRef.current === version) {
          setLoadingRequests(false);
        }
      }
    },
    [isAdmin],
  );

  const loadMembers = useCallback(
    async (isRefresh = false, options?: { silentError?: boolean }): Promise<UserMember[] | undefined> => {
      const version = ++loadVersionRef.current;
      if (isRefresh) {
        setRefreshing(true);
        setAlertModal(null);
      } else if (!hasLoadedRef.current) {
        setLoading(true);
      }

      try {
        const [membersRes, countRes, unreadRes] = await Promise.all([
          userService.getMembers(),
          isAdmin ? userService.getMembershipRequestsCount().catch(() => null) : Promise.resolve(null),
          isClubMember
            ? notificationService.getUnreadCount().catch(() => ({ unreadCount: 0 }))
            : Promise.resolve({ unreadCount: 0 }),
        ]);
        if (!isMountedRef.current || loadVersionRef.current !== version) return undefined;
        hasLoadedRef.current = true;
        setMembers(membersRes.members);
        setUnreadCount(unreadRes.unreadCount);
        if (countRes) {
          setRequestCount(countRes.count);
        }
        if (!options?.silentError) {
          setAlertModal((prev) => (prev?.variant === 'error' ? null : prev));
        }
        return membersRes.members;
      } catch (error) {
        if (!isMountedRef.current || loadVersionRef.current !== version) return undefined;
        if (!options?.silentError) {
          setAlertModal({
            variant: 'error',
            title: 'Không thể tải danh sách',
            message:
              error instanceof ApiClientError
                ? error.message
                : 'Không thể tải danh sách thành viên.',
            retryKind: 'members',
          });
        }
        return undefined;
      } finally {
        if (isMountedRef.current && loadVersionRef.current === version) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [isAdmin, isClubMember],
  );

  useFocusEffect(
    useCallback(() => {
      void loadMembers(false);
      if (!isAdmin) {
        setRequests(undefined);
        setRequestCount(undefined);
      }
    }, [loadMembers, isAdmin]),
  );

  const handleApiMutationError = useCallback(
    async (error: unknown, fallbackMsg: string, syncRequests = false) => {
      if (!isMountedRef.current) return;
      if (error instanceof ApiClientError) {
        setAlertModal({
          variant: 'error',
          title: 'Không thể cập nhật',
          message: error.message,
        });
        if (error.status === 409) {
          await Promise.all([
            loadMembers(false, { silentError: true }),
            ...(syncRequests && isAdmin ? [loadRequests({ silentError: true })] : []),
          ]);
        } else if (error.status === 403) {
          await Promise.all([
            refreshUser().catch(() => undefined),
            loadMembers(false, { silentError: true }),
          ]);
        }
        return;
      }
      setAlertModal({
        variant: 'error',
        title: 'Không thể cập nhật',
        message: fallbackMsg,
      });
    },
    [isAdmin, loadMembers, loadRequests, refreshUser],
  );

  const handleReviewRequest = async (
    request: MembershipRequest,
    decision: ReviewMembershipDecision,
  ) => {
    if (!isAdmin || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setAlertModal(null);

    try {
      const res = await userService.reviewMembershipRequest(request.id, { decision });
      if (!isMountedRef.current) return;
      setAlertModal({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
      await Promise.all([
        loadRequests({ silentError: true }),
        loadRequestCount(),
        ...(decision === 'APPROVED' ? [loadMembers(false, { silentError: true })] : []),
      ]);
    } catch (error) {
      await handleApiMutationError(error, 'Không thể xử lý đơn gia nhập lúc này.', true);
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const handleSaveMemberEdit = async (
    member: UserMember,
    changes: { tier: ApiSkillTier; isGoalkeeper: boolean },
  ): Promise<MemberEditSaveResult> => {
    if (!isAdmin || busyRef.current) {
      return { ok: false, error: 'Đang xử lý yêu cầu khác.' };
    }

    busyRef.current = true;
    setBusy(true);
    setAlertModal(null);

    let savedTier: ApiSkillTier | undefined;
    let lastMessage = 'Đã cập nhật thông tin thành viên.';

    try {
      if (changes.tier !== member.tier) {
        const res = await userService.updateTier(member.id, { tier: changes.tier });
        savedTier = changes.tier;
        lastMessage = res.message;
      }
      if (changes.isGoalkeeper !== member.isGoalkeeper) {
        const res = await userService.updateGoalkeeper(member.id, {
          isGoalkeeper: changes.isGoalkeeper,
        });
        lastMessage = res.message;
      }

      if (!isMountedRef.current) return { ok: true };
      await loadMembers(false, { silentError: true });
      if (member.id === user?.id) {
        await refreshUser().catch(() => undefined);
      }
      if (!isMountedRef.current) return { ok: true };
      setAlertModal({
        variant: 'success',
        title: 'Đã cập nhật',
        message: lastMessage,
      });
      return { ok: true };
    } catch (error) {
      if (!isMountedRef.current) {
        return { ok: false, error: 'Đã hủy thao tác.', closeEditor: true };
      }

      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể cập nhật thông tin thành viên.';

      if (savedTier !== undefined) {
        void loadMembers(false, { silentError: true });
        if (member.id === user?.id) {
          void refreshUser().catch(() => undefined);
        }
      }

      if (error instanceof ApiClientError && error.status === 403) {
        await Promise.all([
          refreshUser().catch(() => undefined),
          loadMembers(false, { silentError: true }),
        ]);
        if (isMountedRef.current) {
          setAlertModal({
            variant: 'error',
            title: 'Không thể cập nhật',
            message: msg,
          });
        }
        return { ok: false, error: msg, closeEditor: true };
      }

      if (error instanceof ApiClientError && error.status === 409) {
        const latest = await loadMembers(false, { silentError: true });
        if (latest && !latest.some((item) => item.id === member.id)) {
          if (isMountedRef.current) {
            setAlertModal({
              variant: 'error',
              title: 'Không thể cập nhật',
              message: msg,
            });
          }
          return { ok: false, error: msg, closeEditor: true };
        }
      }

      return { ok: false, error: msg, savedTier };
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const handleConfirmRemoveMember = async () => {
    const targetMember = memberPendingDelete;
    if (!isAdmin || !targetMember || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setAlertModal(null);

    try {
      const res = await userService.removeMember(targetMember.id);
      if (!isMountedRef.current) return;
      setMemberPendingDelete(null);
      setAlertModal({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
      await loadMembers(false, { silentError: true });
    } catch (error) {
      if (isMountedRef.current) {
        setMemberPendingDelete(null);
      }
      await handleApiMutationError(error, 'Không thể xóa thành viên lúc này.');
    } finally {
      if (isMountedRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const goalkeeperCount = members?.filter((member) => member.isGoalkeeper).length ?? 0;
  const headerSubtitle = members
    ? `${members.length} thành viên, ${goalkeeperCount} thủ môn`
    : 'Danh bạ câu lạc bộ CSE FC HCMUT';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style="light" />
      <AuthHeader
        variant="brand"
        title="Thành viên"
        subtitle={headerSubtitle}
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
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void loadMembers(true);
              if (isAdmin && requests !== undefined) {
                void loadRequests();
              }
            }}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.content}>
        <ClubDirectory
          admin={isAdmin}
          members={members}
          requests={isAdmin ? requests : undefined}
          requestCount={isAdmin ? requestCount : undefined}
          loading={loading}
          loadingRequests={loadingRequests}
          busy={busy}
          onLoadRequests={isAdmin ? () => void loadRequests() : undefined}
          onReview={isAdmin ? (req, decision) => void handleReviewRequest(req, decision) : undefined}
          onSaveMemberEdit={isAdmin ? handleSaveMemberEdit : undefined}
          onRemoveMember={
            isAdmin
              ? (member) => {
                  if (!busyRef.current) setMemberPendingDelete(member);
                }
              : undefined
          }
        />
      </ScrollView>

      <ConfirmModal
        testID="club-remove-member-confirm"
        visible={Boolean(memberPendingDelete)}
        title="Xóa thành viên khỏi CLB"
        message={
          memberPendingDelete
            ? `Bạn có chắc muốn xóa ${memberPendingDelete.displayName} (@${memberPendingDelete.username}) khỏi câu lạc bộ?`
            : ''
        }
        confirmLabel="Xóa thành viên"
        destructive
        busy={busy}
        onConfirm={() => void handleConfirmRemoveMember()}
        onCancel={() => {
          if (!busy) setMemberPendingDelete(null);
        }}
      />

      <AlertPopupModal
        testID="club-alert-modal"
        visible={Boolean(alertModal)}
        variant={alertModal?.variant ?? 'info'}
        title={alertModal?.title ?? ''}
        message={alertModal?.message}
        onClose={() => setAlertModal(null)}
        onRetry={
          alertModal?.retryKind === 'members'
            ? () => {
                setAlertModal(null);
                void loadMembers(true);
              }
            : alertModal?.retryKind === 'requests'
              ? () => {
                  setAlertModal(null);
                  void loadRequests();
                }
              : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
