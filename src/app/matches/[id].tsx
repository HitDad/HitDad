import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthAlert, AuthButton, AuthInput } from '@/components/auth';
import {
  AddTimeSlotCard,
  AdminMatchStatusCard,
  type AdminMatchStatusSubmitResult,
  TimeSlotCard,
} from '@/components/matches';
import { MatchAttendanceSection } from '@/components/matches/match-attendance-section';
import {
  MatchTeamsSection,
  type TeamSuggestionsStatus,
} from '@/components/matches/match-teams-section';
import {
  AlertPopupModal,
  type AlertPopupVariant,
  ConfirmModal,
  FormPopupModal,
  LeaveRequestModal,
} from '@/components/modals';
import { PaymentSummaryCard } from '@/components/payments';
import { PersonLabel } from '@/components/ui/person-label';
import {
  BorderWidth,
  Elevation,
  MaxContentWidth,
  Palette,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { ApiClientError } from '@/services/api';
import { attendanceService } from '@/services/attendance';
import { paymentService } from '@/services/payments';
import { sessionService } from '@/services/sessions';
import { voteService } from '@/services/votes';
import type {
  AttendanceDashboardResponse,
  CreateGuestBody,
  GuestPlayer,
  SessionDetailWithDebt,
  SessionPaymentsResponse,
  SessionVotesSummary,
  TeamBalanceResult,
  TeamSuggestionsResponse,
  UpdateSessionBody,
  VoteItem,
} from '@/types';
import { compareHhmm } from '@/utils/date-time-picker';
import {
  formatDeadlineLabel,
  formatSessionDateParts,
  formatTimeRange,
  formatVnd,
  getSessionStatusMeta,
  parseVndAmount,
} from '@/utils/format';
import {
  extractTimeSlotIdsFromVote,
  getTimeSlotFallbackCount,
  isDoneSession,
  mergeSessionVotes,
  resolveTimeSlotVoteCounts,
} from '@/utils/sessions';

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const TIME_SLOT_PRESETS = [
  { start: '18:30', end: '20:30' },
  { start: '19:00', end: '20:30' },
  { start: '20:00', end: '21:30' },
  { start: '20:30', end: '22:00' },
] as const;

type AlertPopupState = {
  variant: AlertPopupVariant;
  title: string;
  message?: string;
  retryLabel?: string;
  onRetry?: () => void;
};

function getTeamSuggestionsKey(sessionId: string, useAttendedOnly: boolean): string {
  return `${sessionId}:${useAttendedOnly ? 'attended' : 'all'}`;
}

function getTeamCountFromPayload(teamsPayload: unknown): number {
  if (!teamsPayload || typeof teamsPayload !== 'object') return 0;
  const list = (teamsPayload as Record<string, unknown>).teams;
  return Array.isArray(list) ? list.length : 0;
}

export default function MatchDetailScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user, isClubMember, isAdmin, isGuest, isPendingApproval } = useAuth();
  const params = useLocalSearchParams<{ id?: string }>();
  const sessionId = typeof params.id === 'string' ? params.id : '';

  const [session, setSession] = useState<SessionDetailWithDebt | null>(null);
  const [votes, setVotes] = useState<VoteItem[]>([]);
  const [voteSummary, setVoteSummary] = useState<SessionVotesSummary | null>(null);
  const [paymentsData, setPaymentsData] = useState<SessionPaymentsResponse | null>(null);
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);
  const [referenceNow, setReferenceNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [loadErrorMessage, setLoadErrorMessage] = useState<string | null>(null);
  const [alertPopup, setAlertPopup] = useState<AlertPopupState | null>(null);

  const [showAddSlotModal, setShowAddSlotModal] = useState(false);
  const [newSlotStart, setNewSlotStart] = useState('20:00');
  const [newSlotEnd, setNewSlotEnd] = useState('21:30');
  const [addSlotError, setAddSlotError] = useState<string | null>(null);
  const [addingSlot, setAddingSlot] = useState(false);

  const [leaveModalVisible, setLeaveModalVisible] = useState(false);
  const [leaveModalError, setLeaveModalError] = useState<string | null>(null);
  const [participantsModalVisible, setParticipantsModalVisible] = useState(false);

  const [lockingVote, setLockingVote] = useState(false);
  const [confirmLockVoteVisible, setConfirmLockVoteVisible] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [draftsBySession, setDraftsBySession] = useState<
    Record<string, TeamBalanceResult | undefined>
  >({});
  const [teamSuggestionsByKey, setTeamSuggestionsByKey] = useState<
    Record<string, TeamSuggestionsResponse | undefined>
  >({});
  const [suggestionsStatusByKey, setSuggestionsStatusByKey] = useState<
    Record<string, TeamSuggestionsStatus | undefined>
  >({});
  const [suggestionsErrorByKey, setSuggestionsErrorByKey] = useState<
    Record<string, string | undefined>
  >({});
  const [selectedTeamCountByKey, setSelectedTeamCountByKey] = useState<
    Record<string, number | undefined>
  >({});
  const [useAttendedOnlyBySession, setUseAttendedOnlyBySession] = useState<
    Record<string, boolean | undefined>
  >({});
  const [goalkeeperOverridesBySession, setGoalkeeperOverridesBySession] = useState<
    Record<string, Record<string, boolean> | undefined>
  >({});
  const [teamsBusy, setTeamsBusy] = useState(false);
  const [confirmClearTeamsVisible, setConfirmClearTeamsVisible] = useState(false);

  const [attendanceData, setAttendanceData] = useState<AttendanceDashboardResponse | null>(null);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [attendanceLoadError, setAttendanceLoadError] = useState<string | null>(null);
  const [guestEditorState, setGuestEditorState] = useState<{ guest?: GuestPlayer } | null>(null);
  const [guestModalError, setGuestModalError] = useState<string | null>(null);
  const [guestPendingDelete, setGuestPendingDelete] = useState<GuestPlayer | null>(null);

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const attendanceSectionYRef = useRef(0);
  const isMountedRef = useRef(true);
  const activeSessionIdRef = useRef(sessionId);
  const loadedSessionIdRef = useRef<string | null>(null);
  const loadVersionRef = useRef(0);
  const suggestionsVersionByKeyRef = useRef<Record<string, number>>({});
  const teamsActionVersionRef = useRef(0);
  const attendanceVersionRef = useRef(0);
  const attendanceActionVersionRef = useRef(0);
  const teamsBusyRef = useRef(false);
  const attendanceBusyRef = useRef(false);
  const useAttendedOnlyRef = useRef(useAttendedOnlyBySession);
  const loadTeamSuggestionsRef = useRef<
    ((targetSessionId: string, attendedOnly: boolean, notifyOnError?: boolean) => Promise<void>) | null
  >(null);
  const loadMatchRef = useRef<
    ((
      isRefresh?: boolean,
      options?: { notifyMatchError?: boolean; notifySuggestionsError?: boolean },
    ) => Promise<void>) | null
  >(null);

  const currentUserId = isClubMember ? user?.id : undefined;

  useEffect(() => {
    activeSessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    useAttendedOnlyRef.current = useAttendedOnlyBySession;
  }, [useAttendedOnlyBySession]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (loadedSessionIdRef.current !== null && loadedSessionIdRef.current !== sessionId) {
      teamsActionVersionRef.current += 1;
      attendanceActionVersionRef.current += 1;
      teamsBusyRef.current = false;
      attendanceBusyRef.current = false;
      setSession(null);
      setVotes([]);
      setVoteSummary(null);
      setPaymentsData(null);
      setSelectedSlotIds([]);
      setShowAddSlotModal(false);
      setAddSlotError(null);
      setLeaveModalVisible(false);
      setLeaveModalError(null);
      setParticipantsModalVisible(false);
      setLockingVote(false);
      setConfirmLockVoteVisible(false);
      setUpdatingStatus(false);
      setLoadErrorMessage(null);
      setAlertPopup(null);
      setTeamsBusy(false);
      setConfirmClearTeamsVisible(false);
      setAttendanceData(null);
      setAttendanceBusy(false);
      setAttendanceLoadError(null);
      setGuestEditorState(null);
      setGuestModalError(null);
      setGuestPendingDelete(null);
      setLoading(Boolean(sessionId));
    }
  }, [sessionId]);

  const loadAttendance = useCallback(async (targetSessionId: string, withBusy = false) => {
    if (!targetSessionId) return;
    if (withBusy) {
      if (attendanceBusyRef.current) return;
      attendanceBusyRef.current = true;
      setAttendanceBusy(true);
    }
    const version = ++attendanceVersionRef.current;

    try {
      const res = await attendanceService.getDashboard(targetSessionId);
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceVersionRef.current !== version
      ) {
        return;
      }
      setAttendanceData(res);
      setAttendanceLoadError(null);
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceVersionRef.current !== version
      ) {
        return;
      }
      setAttendanceLoadError(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tải dữ liệu điểm danh.',
      );
    } finally {
      if (withBusy && isMountedRef.current && attendanceVersionRef.current === version) {
        attendanceBusyRef.current = false;
        setAttendanceBusy(false);
      }
    }
  }, []);

  const loadTeamSuggestions = useCallback(
    async (targetSessionId: string, attendedOnly: boolean, notifyOnError = true) => {
      if (!targetSessionId || !isAdmin) return;
      const key = getTeamSuggestionsKey(targetSessionId, attendedOnly);
      const version = (suggestionsVersionByKeyRef.current[key] ?? 0) + 1;
      suggestionsVersionByKeyRef.current[key] = version;

      setSuggestionsStatusByKey((prev) => ({ ...prev, [key]: 'loading' }));
      setSuggestionsErrorByKey((prev) => ({ ...prev, [key]: undefined }));

      try {
        const res = await sessionService.getTeamSuggestions(targetSessionId, attendedOnly);
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          suggestionsVersionByKeyRef.current[key] !== version
        ) {
          return;
        }
        setTeamSuggestionsByKey((prev) => ({ ...prev, [key]: res }));
        setSuggestionsStatusByKey((prev) => ({ ...prev, [key]: 'ready' }));
        setSuggestionsErrorByKey((prev) => ({ ...prev, [key]: undefined }));
        setSelectedTeamCountByKey((prev) => {
          const current = prev[key];
          const available = res.suggestions.available;
          if (current !== undefined && available.includes(current)) {
            return prev;
          }
          const nextDefault = available.includes(res.suggestions.recommended)
            ? res.suggestions.recommended
            : available[0];
          return { ...prev, [key]: nextDefault };
        });
      } catch (error) {
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          suggestionsVersionByKeyRef.current[key] !== version
        ) {
          return;
        }
        const errMsg =
          error instanceof ApiClientError
            ? error.message
            : 'Không thể tải gợi ý chia đội.';
        setTeamSuggestionsByKey((prev) => ({ ...prev, [key]: undefined }));
        setSuggestionsStatusByKey((prev) => ({ ...prev, [key]: 'error' }));
        setSuggestionsErrorByKey((prev) => ({
          ...prev,
          [key]: errMsg,
        }));
        if (
          notifyOnError &&
          Boolean(useAttendedOnlyRef.current[targetSessionId]) === attendedOnly
        ) {
          setAlertPopup({
            variant: 'error',
            title: 'Không thể tải gợi ý chia đội',
            message: errMsg,
            retryLabel: 'Tải lại gợi ý',
            onRetry: () => {
              setAlertPopup(null);
              void loadTeamSuggestionsRef.current?.(targetSessionId, attendedOnly, true);
            },
          });
        }
      }
    },
    [isAdmin],
  );

  const loadMatch = useCallback(
    async (
      isRefresh = false,
      options?: { notifyMatchError?: boolean; notifySuggestionsError?: boolean },
    ) => {
      const targetSessionId = sessionId;
      if (!targetSessionId) {
        setLoading(false);
        return;
      }
      const notifyMatchError = options?.notifyMatchError ?? true;
      const notifySuggestionsError = options?.notifySuggestionsError ?? true;
      const version = ++loadVersionRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else if (loadedSessionIdRef.current !== targetSessionId) {
        setLoading(true);
      }

      try {
        const [detailRes, votesRes, paymentsRes] = await Promise.all([
          sessionService.getDetail(targetSessionId),
          voteService.getBySession(targetSessionId),
          isClubMember
            ? paymentService.getBySession(targetSessionId).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          loadVersionRef.current !== version
        ) {
          return;
        }

        loadedSessionIdRef.current = targetSessionId;
        const mergedVotes = mergeSessionVotes(votesRes.votes, detailRes.session.votes);
        setSession(detailRes.session);
        setVotes(mergedVotes);
        setVoteSummary(votesRes.summary);
        setPaymentsData(paymentsRes);
        setReferenceNow(Date.now());

        const existingMyVote = mergedVotes.find((v) => v.userId === user?.id);
        const existingSlotIds = extractTimeSlotIdsFromVote(existingMyVote);
        if (existingSlotIds.length > 0) {
          setSelectedSlotIds(existingSlotIds);
        } else if (detailRes.session.timeSlots?.length === 1) {
          setSelectedSlotIds([detailRes.session.timeSlots[0].id]);
        }

        setLoadErrorMessage(null);

        if (isClubMember && detailRes.session.status !== 'CANCELLED') {
          void loadAttendance(targetSessionId, false);
        } else {
          setAttendanceData(null);
          setAttendanceLoadError(null);
        }
        if (isAdmin) {
          const currentUseAttendedOnly = Boolean(useAttendedOnlyRef.current[targetSessionId]);
          void loadTeamSuggestions(
            targetSessionId,
            currentUseAttendedOnly,
            notifySuggestionsError,
          );
        }
      } catch (error) {
        if (
          !isMountedRef.current ||
          activeSessionIdRef.current !== targetSessionId ||
          loadVersionRef.current !== version
        ) {
          return;
        }
        const msg =
          error instanceof ApiClientError
            ? error.message
            : 'Không thể tải thông tin trận đấu.';
        setLoadErrorMessage(msg);
        if (notifyMatchError) {
          setAlertPopup({
            variant: 'error',
            title: 'Không thể tải trận đấu',
            message: msg,
            onRetry: () => {
              setAlertPopup(null);
              void loadMatchRef.current?.(isRefresh, {
                notifyMatchError: true,
                notifySuggestionsError: true,
              });
            },
          });
        }
      } finally {
        if (
          isMountedRef.current &&
          activeSessionIdRef.current === targetSessionId &&
          loadVersionRef.current === version
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [sessionId, user?.id, isClubMember, isAdmin, loadAttendance, loadTeamSuggestions],
  );

  useEffect(() => {
    loadTeamSuggestionsRef.current = loadTeamSuggestions;
  }, [loadTeamSuggestions]);

  useEffect(() => {
    loadMatchRef.current = loadMatch;
  }, [loadMatch]);

  useFocusEffect(
    useCallback(() => {
      void loadMatch(false);
    }, [loadMatch]),
  );

  const myVote = useMemo(
    () => votes.find((v) => v.userId === currentUserId),
    [votes, currentUserId],
  );
  const attendanceMyVote = useMemo(() => {
    if (!attendanceData || !currentUserId) return undefined;
    return [...attendanceData.joined, ...attendanceData.maybe, ...attendanceData.declined].find(
      (v) => v.userId === currentUserId,
    );
  }, [attendanceData, currentUserId]);
  const effectiveAttendanceVote = attendanceMyVote ?? myVote;
  const slotVoteCounts = useMemo(
    () => resolveTimeSlotVoteCounts(session?.timeSlots ?? [], votes, session?.votes),
    [session, votes],
  );
  const maxSlotVotes = useMemo(() => {
    const slots = session?.timeSlots ?? [];
    let max = 0;
    for (const slot of slots) {
      const count = slotVoteCounts[slot.id] ?? getTimeSlotFallbackCount(slot);
      if (count > max) max = count;
    }
    return max;
  }, [session?.timeSlots, slotVoteCounts]);

  const myPayment = useMemo(
    () => paymentsData?.payments.find((p) => p.userId === user?.id),
    [paymentsData, user?.id],
  );
  const hasSettlementSection =
    Boolean(paymentsData) &&
    ((paymentsData?.payments.length ?? 0) > 0 ||
      parseVndAmount(paymentsData?.session.totalCost) > 0 ||
      parseVndAmount(paymentsData?.summary?.totalCost) > 0 ||
      parseVndAmount(session?.totalCost) > 0);
  const unpaidPrevSessionId =
    session?.unpaidPreviousPayment &&
    typeof session.unpaidPreviousPayment.sessionId === 'string'
      ? session.unpaidPreviousPayment.sessionId
      : null;
  const unpaidPrevAmount = session?.unpaidPreviousPayment
    ? parseVndAmount(session.unpaidPreviousPayment.amount)
    : 0;

  const currentTeamDraft = draftsBySession[sessionId];
  const currentUseAttendedOnly = Boolean(useAttendedOnlyBySession[sessionId]);
  const currentSuggestionsKey = getTeamSuggestionsKey(sessionId, currentUseAttendedOnly);
  const currentTeamSuggestions = teamSuggestionsByKey[currentSuggestionsKey];
  const currentSuggestionsStatus: TeamSuggestionsStatus =
    suggestionsStatusByKey[currentSuggestionsKey] ?? 'idle';
  const currentSuggestionsError = suggestionsErrorByKey[currentSuggestionsKey];
  const currentGoalkeeperOverrides = useMemo(
    () => goalkeeperOverridesBySession[sessionId] ?? {},
    [goalkeeperOverridesBySession, sessionId],
  );
  const availableTeamCounts =
    currentSuggestionsStatus === 'ready'
      ? currentTeamSuggestions?.suggestions.available
      : undefined;
  const recommendedOrFirstCount =
    currentSuggestionsStatus === 'ready' && availableTeamCounts?.length
      ? availableTeamCounts.includes(currentTeamSuggestions?.suggestions.recommended ?? -1)
        ? currentTeamSuggestions?.suggestions.recommended
        : availableTeamCounts[0]
      : undefined;
  const rawSelectedTeamCount = selectedTeamCountByKey[currentSuggestionsKey];
  const selectedTeamCount =
    currentSuggestionsStatus === 'ready' && availableTeamCounts?.length
      ? rawSelectedTeamCount !== undefined && availableTeamCounts.includes(rawSelectedTeamCount)
        ? rawSelectedTeamCount
        : recommendedOrFirstCount
      : undefined;
  const canGenerateTeams =
    Boolean(sessionId) &&
    isAdmin &&
    !teamsBusy &&
    currentSuggestionsStatus === 'ready' &&
    Boolean(availableTeamCounts && availableTeamCounts.length > 0) &&
    selectedTeamCount !== undefined;

  const teamGoalkeeperOptions = useMemo(() => {
    const memberOptions = votes
      .filter((vote) => vote.status === 'JOIN' && (!currentUseAttendedOnly || vote.isCheckedIn))
      .map((vote) => ({
        userId: vote.userId,
        displayName: vote.user?.displayName ?? 'Thành viên',
        selected: Object.hasOwn(currentGoalkeeperOverrides, vote.userId)
          ? currentGoalkeeperOverrides[vote.userId]
          : Boolean(vote.user?.isGoalkeeper),
      }));

    const seen = new Set(memberOptions.map((item) => item.userId));
    const guestOptions = (attendanceData?.guests ?? [])
      .filter((guest) => (currentUseAttendedOnly ? guest.isCheckedIn : guest.status === 'PLAYING'))
      .filter((guest) => !seen.has(guest.id))
      .map((guest) => ({
        userId: guest.id,
        displayName: `${guest.name} (Khách)`,
        selected: Object.hasOwn(currentGoalkeeperOverrides, guest.id)
          ? currentGoalkeeperOverrides[guest.id]
          : guest.isGoalkeeper,
      }));

    return [...memberOptions, ...guestOptions];
  }, [votes, attendanceData?.guests, currentUseAttendedOnly, currentGoalkeeperOverrides]);

  const joinCount = voteSummary?.join ?? votes.filter((v) => v.status === 'JOIN').length;
  const maxPlayers = session?.maxPlayers ?? 0;
  const remainingSpots = Math.max(0, maxPlayers - joinCount);

  const isPastMatch = Boolean(session && isDoneSession(session, referenceNow));
  const hasAttended = Boolean(effectiveAttendanceVote?.isCheckedIn);

  const isVotingOpen =
    Boolean(session) &&
    !isPastMatch &&
    !session?.isVoteLocked &&
    (session?.status === 'VOTING' || session?.status === 'CONFIRMED');
  const canVote = isVotingOpen && isClubMember;

  const toggleSlot = (slotId: string) => {
    if (!canVote) return;
    setSelectedSlotIds((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId],
    );
  };

  const handleJoinOrUpdate = async () => {
    if (!session || !canVote || !isClubMember) return;

    const slotsCount = session.timeSlots?.length ?? 0;
    let slotIds: string[] | undefined =
      selectedSlotIds.length > 0 ? selectedSlotIds : undefined;

    if (slotsCount > 1 && (!slotIds || slotIds.length === 0)) {
      setAlertPopup({
        variant: 'warning',
        title: 'Chưa chọn khung giờ',
        message: 'Vui lòng chọn ít nhất một khung giờ trước khi xác nhận tham gia.',
      });
      return;
    }

    if (slotsCount === 1 && (!slotIds || slotIds.length === 0) && session.timeSlots?.[0]?.id) {
      slotIds = [session.timeSlots[0].id];
      setSelectedSlotIds(slotIds);
    }

    setAlertPopup(null);
    setSubmittingVote(true);

    try {
      const res =
        myVote?.id !== undefined
          ? await voteService.update(myVote.id, { status: 'JOIN', timeSlotIds: slotIds })
          : await voteService.cast({
              sessionId: session.id,
              status: 'JOIN',
              timeSlotIds: slotIds,
            });

      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể gửi bình chọn. Vui lòng thử lại.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể gửi bình chọn',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void handleJoinOrUpdate();
        },
      });
    } finally {
      setSubmittingVote(false);
    }
  };

  const handleConfirmDecline = async (reason: string) => {
    if (!session || !isClubMember) return;
    setLeaveModalError(null);
    setSubmittingVote(true);

    try {
      const res =
        myVote?.id !== undefined
          ? await voteService.update(myVote.id, { status: 'DECLINE', reason })
          : await voteService.cast({ sessionId: session.id, status: 'DECLINE', reason });

      setLeaveModalVisible(false);
      setLeaveModalError(null);
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.absenceLog?.isLate
          ? `${res.message} (Lưu ý: hệ thống ghi nhận báo vắng sát giờ thi đấu).`
          : res.message,
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setLeaveModalError(error.message);
      } else {
        setLeaveModalError('Không thể ghi nhận báo vắng. Vui lòng thử lại.');
      }
    } finally {
      setSubmittingVote(false);
    }
  };

  const openAddSlotModal = () => {
    if (!canVote) return;
    setNewSlotStart('20:00');
    setNewSlotEnd('21:30');
    setAddSlotError(null);
    setShowAddSlotModal(true);
  };

  const handleAddTimeSlot = async () => {
    if (!session || !canVote || addingSlot) return;
    const start = newSlotStart.trim();
    const end = newSlotEnd.trim();
    if (!HHMM_REGEX.test(start) || !HHMM_REGEX.test(end)) {
      setAddSlotError('Khung giờ phải đúng định dạng HH:mm (ví dụ 20:00).');
      return;
    }
    if (compareHhmm(start, end) >= 0) {
      setAddSlotError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }

    setAddSlotError(null);
    setAddingSlot(true);
    try {
      const res = await sessionService.addTimeSlot(session.id, {
        startTime: start,
        endTime: end,
      });
      setSelectedSlotIds((prev) => [...prev, res.timeSlot.id]);
      setShowAddSlotModal(false);
      setAddSlotError(null);
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã thêm khung giờ',
        message: res.message,
      });
    } catch (error) {
      setAddSlotError(
        error instanceof ApiClientError ? error.message : 'Không thể thêm khung giờ.',
      );
    } finally {
      setAddingSlot(false);
    }
  };

  const executeToggleLockVote = async () => {
    if (!session || !isAdmin || lockingVote) return;
    setLockingVote(true);
    setAlertPopup(null);
    try {
      const res = await sessionService.lockVote(session.id, {
        isLocked: !session.isVoteLocked,
      });
      setConfirmLockVoteVisible(false);
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
    } catch (error) {
      setConfirmLockVoteVisible(false);
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể cập nhật trạng thái khoá bình chọn.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể cập nhật',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void executeToggleLockVote();
        },
      });
    } finally {
      setLockingVote(false);
    }
  };

  const handleUpdateStatus = async (
    payload: UpdateSessionBody,
  ): Promise<AdminMatchStatusSubmitResult> => {
    if (!session || !isAdmin || updatingStatus) {
      return { ok: false, error: 'Đang xử lý yêu cầu trước đó.' };
    }
    setUpdatingStatus(true);
    setAlertPopup(null);
    try {
      const res = await sessionService.update(session.id, payload);
      const nextStatus = payload.status ?? res.session?.status ?? session.status;
      const nextLabel = getSessionStatusMeta(
        nextStatus,
        Boolean(res.session?.teams ?? session.teams),
      ).label;
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: `Đã cập nhật trạng thái trận sang "${nextLabel}".`,
      });
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể cập nhật trạng thái trận đấu.',
      };
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleOpenDirections = () => {
    if (!session) return;
    const url =
      session.googleMapsUrl ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(session.location)}`;
    void Linking.openURL(url);
  };

  const handleSelectTeamCount = (count: number) => {
    if (!sessionId || teamsBusyRef.current) return;
    const attendedOnly = Boolean(useAttendedOnlyRef.current[sessionId]);
    const key = getTeamSuggestionsKey(sessionId, attendedOnly);
    if (suggestionsStatusByKey[key] !== 'ready') return;
    const available = teamSuggestionsByKey[key]?.suggestions.available ?? [];
    if (!available.includes(count)) return;
    setSelectedTeamCountByKey((prev) => ({ ...prev, [key]: count }));
  };

  const handleAttendedOnlyChange = (nextValue: boolean) => {
    if (!sessionId || !isAdmin || teamsBusyRef.current) return;
    useAttendedOnlyRef.current = { ...useAttendedOnlyRef.current, [sessionId]: nextValue };
    setUseAttendedOnlyBySession((prev) => ({ ...prev, [sessionId]: nextValue }));
    void loadTeamSuggestions(sessionId, nextValue, true);
  };

  const handleGoalkeeperChange = (targetUserId: string, selected: boolean) => {
    if (!sessionId || !isAdmin || teamsBusyRef.current) return;
    setGoalkeeperOverridesBySession((prev) => ({
      ...prev,
      [sessionId]: {
        ...(prev[sessionId] ?? {}),
        [targetUserId]: selected,
      },
    }));
  };

  const handleGenerateTeams = async () => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || teamsBusyRef.current) return;

    const attendedOnly = Boolean(useAttendedOnlyRef.current[targetSessionId]);
    const key = getTeamSuggestionsKey(targetSessionId, attendedOnly);
    const status = suggestionsStatusByKey[key] ?? 'idle';
    const suggestions = teamSuggestionsByKey[key];
    const available = suggestions?.suggestions.available ?? [];
    if (status !== 'ready' || available.length === 0) return;

    const storedCount = selectedTeamCountByKey[key];
    const fallbackCount = available.includes(suggestions?.suggestions.recommended ?? -1)
      ? suggestions?.suggestions.recommended
      : available[0];
    const countToSend =
      storedCount !== undefined && available.includes(storedCount) ? storedCount : fallbackCount;
    if (countToSend === undefined) return;

    const actionVersion = ++teamsActionVersionRef.current;
    teamsBusyRef.current = true;
    setTeamsBusy(true);
    setAlertPopup(null);

    const overrides = goalkeeperOverridesBySession[targetSessionId] ?? {};
    const body = {
      teamCount: countToSend,
      ...(Object.keys(overrides).length > 0 ? { goalkeeperOverrides: overrides } : {}),
      ...(attendedOnly ? { useAttendedOnly: true } : {}),
    };

    try {
      const res = await sessionService.generateTeams(targetSessionId, body);
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        teamsActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setDraftsBySession((prev) => ({ ...prev, [targetSessionId]: res.result }));
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        teamsActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể chia đội lúc này. Vui lòng thử lại.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể chia đội',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void handleGenerateTeams();
        },
      });
    } finally {
      if (isMountedRef.current && teamsActionVersionRef.current === actionVersion) {
        teamsBusyRef.current = false;
        setTeamsBusy(false);
      }
    }
  };

  const handlePublishTeams = async () => {
    const targetSessionId = sessionId;
    const draft = draftsBySession[targetSessionId];
    if (!targetSessionId || !isAdmin || !draft || teamsBusyRef.current) return;

    const actionVersion = ++teamsActionVersionRef.current;
    teamsBusyRef.current = true;
    setTeamsBusy(true);
    setAlertPopup(null);

    try {
      const res = await sessionService.saveTeams(targetSessionId, { teams: draft });
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        teamsActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setDraftsBySession((prev) => ({ ...prev, [targetSessionId]: undefined }));
      setSession((prev) =>
        prev
          ? {
              ...prev,
              ...res.session,
              teams: res.session?.teams ?? draft,
              timeSlots: res.session?.timeSlots ?? prev.timeSlots,
              unpaidPreviousPayment: prev.unpaidPreviousPayment,
            }
          : res.session,
      );
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã công bố đội hình',
        message: res.message || 'Đã công bố đội hình.',
      });
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        teamsActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể công bố đội hình. Vui lòng thử lại.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể công bố đội hình',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void handlePublishTeams();
        },
      });
    } finally {
      if (isMountedRef.current && teamsActionVersionRef.current === actionVersion) {
        teamsBusyRef.current = false;
        setTeamsBusy(false);
      }
    }
  };

  const handleConfirmClearTeams = async () => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || teamsBusyRef.current) return;

    const actionVersion = ++teamsActionVersionRef.current;
    teamsBusyRef.current = true;
    setTeamsBusy(true);
    setAlertPopup(null);

    try {
      const res = await sessionService.clearTeams(targetSessionId);
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        teamsActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setConfirmClearTeamsVisible(false);
      setDraftsBySession((prev) => ({ ...prev, [targetSessionId]: undefined }));
      setSession((prev) =>
        prev
          ? {
              ...prev,
              ...res.session,
              teams: null,
              timeSlots: res.session?.timeSlots ?? prev.timeSlots,
              unpaidPreviousPayment: prev.unpaidPreviousPayment,
            }
          : res.session,
      );
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message || 'Đã hủy đội hình đã lưu.',
      });
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        teamsActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setConfirmClearTeamsVisible(false);
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể hủy đội hình. Vui lòng thử lại.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể hủy đội hình',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void handleConfirmClearTeams();
        },
      });
    } finally {
      if (isMountedRef.current && teamsActionVersionRef.current === actionVersion) {
        teamsBusyRef.current = false;
        setTeamsBusy(false);
      }
    }
  };

  const handleMarkAttendance = async (vote: VoteItem, checkedIn: boolean) => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || attendanceBusyRef.current) return;

    const actionVersion = ++attendanceActionVersionRef.current;
    attendanceBusyRef.current = true;
    setAttendanceBusy(true);
    setAlertPopup(null);

    try {
      const res = await attendanceService.markAttendance(targetSessionId, {
        userId: vote.userId,
        isCheckedIn: checkedIn,
      });
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể cập nhật điểm danh. Vui lòng thử lại.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể cập nhật điểm danh',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void handleMarkAttendance(vote, checkedIn);
        },
      });
    } finally {
      if (isMountedRef.current && attendanceActionVersionRef.current === actionVersion) {
        attendanceBusyRef.current = false;
        setAttendanceBusy(false);
      }
    }
  };

  const handleBulkAttendance = async (checkedIn: boolean) => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || attendanceBusyRef.current) return;

    const actionVersion = ++attendanceActionVersionRef.current;
    attendanceBusyRef.current = true;
    setAttendanceBusy(true);
    setAlertPopup(null);

    try {
      const res = await attendanceService.bulkAttendance(targetSessionId, {
        isCheckedIn: checkedIn,
      });
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể cập nhật điểm danh nhóm Tham gia.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể cập nhật điểm danh',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void handleBulkAttendance(checkedIn);
        },
      });
    } finally {
      if (isMountedRef.current && attendanceActionVersionRef.current === actionVersion) {
        attendanceBusyRef.current = false;
        setAttendanceBusy(false);
      }
    }
  };

  const handleEditGuest = (guest?: GuestPlayer) => {
    if (!isAdmin || attendanceBusyRef.current) return;
    setGuestModalError(null);
    setGuestEditorState({ guest });
  };

  const handleSaveGuest = async (body: CreateGuestBody) => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || attendanceBusyRef.current) return;

    const editingGuest = guestEditorState?.guest;
    const actionVersion = ++attendanceActionVersionRef.current;
    attendanceBusyRef.current = true;
    setAttendanceBusy(true);
    setGuestModalError(null);

    try {
      const res = editingGuest
        ? await attendanceService.updateGuest(targetSessionId, editingGuest.id, body)
        : await attendanceService.addGuest(targetSessionId, body);
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setGuestEditorState(null);
      setGuestModalError(null);
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setGuestModalError(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể lưu thông tin khách mời. Vui lòng thử lại.',
      );
    } finally {
      if (isMountedRef.current && attendanceActionVersionRef.current === actionVersion) {
        attendanceBusyRef.current = false;
        setAttendanceBusy(false);
      }
    }
  };

  const executeRemoveGuest = async (targetGuest: GuestPlayer) => {
    const targetSessionId = sessionId;
    if (!targetSessionId || !isAdmin || attendanceBusyRef.current) return;

    const actionVersion = ++attendanceActionVersionRef.current;
    attendanceBusyRef.current = true;
    setAttendanceBusy(true);
    setAlertPopup(null);

    try {
      const res = await attendanceService.removeGuest(targetSessionId, targetGuest.id);
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setGuestPendingDelete(null);
      setGuestEditorState((prev) => (prev?.guest?.id === targetGuest.id ? null : prev));
      await loadMatch(false, { notifyMatchError: false, notifySuggestionsError: false });
      setAlertPopup({
        variant: 'success',
        title: 'Đã cập nhật',
        message: res.message,
      });
    } catch (error) {
      if (
        !isMountedRef.current ||
        activeSessionIdRef.current !== targetSessionId ||
        attendanceActionVersionRef.current !== actionVersion
      ) {
        return;
      }
      setGuestPendingDelete(null);
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể xóa khách mời. Vui lòng thử lại.';
      setAlertPopup({
        variant: 'error',
        title: 'Không thể xóa khách mời',
        message: msg,
        onRetry: () => {
          setAlertPopup(null);
          void executeRemoveGuest(targetGuest);
        },
      });
    } finally {
      if (isMountedRef.current && attendanceActionVersionRef.current === actionVersion) {
        attendanceBusyRef.current = false;
        setAttendanceBusy(false);
      }
    }
  };

  if (loading) {
    return (
      <View style={[styles.centerRoot, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={[styles.centerRoot, { backgroundColor: colors.background }]}>
        <View style={styles.emptyFallbackCard}>
          <Text style={[Typography.section15, styles.centeredText, { color: colors.text }]}>
            Không tìm thấy trận đấu
          </Text>
          <Text style={[Typography.body14, styles.centeredText, { color: colors.textSecondary }]}>
            {loadErrorMessage ?? 'Trận đấu không tồn tại hoặc đã bị xoá.'}
          </Text>
        </View>
        <AuthButton
          label="Thử lại"
          variant="secondary"
          onPress={() => void loadMatch(false)}
        />
        <AuthButton label="Quay lại Lịch đá" onPress={() => router.replace('/(tabs)')} />
        <AlertPopupModal
          visible={Boolean(alertPopup)}
          variant={alertPopup?.variant ?? 'error'}
          title={alertPopup?.title ?? 'Có lỗi xảy ra'}
          message={alertPopup?.message}
          retryLabel={alertPopup?.retryLabel}
          onClose={() => setAlertPopup(null)}
          onRetry={alertPopup?.onRetry}
        />
      </View>
    );
  }

  const dateParts = formatSessionDateParts(session.playDate);
  const effectiveStatus =
    isPastMatch && session.status !== 'CANCELLED' ? 'COMPLETED' : session.status;
  const deadlineText = formatDeadlineLabel(session.voteDeadline);
  const selectedSlot = session.selectedTimeSlotId
    ? session.timeSlots?.find((slot) => slot.id === session.selectedTimeSlotId)
    : undefined;
  const effectiveStartTime = selectedSlot?.startTime || session.startTime;
  const effectiveEndTime = selectedSlot?.endTime || session.endTime;
  const effectiveTimeRange = formatTimeRange(effectiveStartTime, effectiveEndTime);

  const hasAdminDraft = isAdmin && Boolean(currentTeamDraft);
  const hasPublishedTeams = Boolean(session.teams);
  const isCompletedView = isPastMatch || session.status === 'COMPLETED';
  const isVotingHeader =
    canVote &&
    !hasPublishedTeams &&
    !hasAdminDraft &&
    session.status !== 'BOOKED' &&
    session.status !== 'CANCELLED';

  const headerChipLabel = (() => {
    if (session.status === 'CANCELLED') return 'Đã huỷ';
    if (isCompletedView) return 'Đã đá';
    if (hasAdminDraft && !hasPublishedTeams) return 'Chưa công bố';
    if (hasPublishedTeams) return 'Đã chia đội';
    if (!isVotingOpen || session.status === 'BOOKED' || session.isVoteLocked) return 'Chờ chia đội';
    return getSessionStatusMeta(effectiveStatus, false).label;
  })();

  const activeLineupTeamCount = getTeamCountFromPayload(
    hasAdminDraft ? currentTeamDraft : session.teams,
  );
  const checkedInCount =
    attendanceData?.summary.totalAttendedOnPitch ??
    votes.filter((v) => v.isCheckedIn).length;
  const lockedTimeText = (() => {
    if (!session.voteLockedAt) return null;
    const d = new Date(session.voteLockedAt);
    if (!Number.isFinite(d.getTime())) return null;
    return `Chốt danh sách lúc ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
  })();

  const infoRow2Title = isVotingHeader
    ? `${joinCount}/${session.maxPlayers} người tham gia`
    : isCompletedView
      ? `${checkedInCount} người check-in${activeLineupTeamCount > 0 ? `, ${activeLineupTeamCount} đội` : ''}`
      : `${joinCount} người${activeLineupTeamCount > 0 ? `, ${activeLineupTeamCount} đội` : ''}`;

  const infoRow2Subtitle = isVotingHeader
    ? `Cần tối thiểu ${session.minPlayers} để giữ sân`
    : isCompletedView
      ? `Kết thúc lúc ${effectiveEndTime}`
      : lockedTimeText ?? deadlineText ?? `Cần tối thiểu ${session.minPlayers} để giữ sân`;

  const checkedIn = effectiveAttendanceVote?.isCheckedIn === true;
  const checkedAtDate =
    checkedIn && effectiveAttendanceVote?.checkedInAt
      ? new Date(effectiveAttendanceVote.checkedInAt)
      : null;
  const checkedAtLabel =
    checkedAtDate && Number.isFinite(checkedAtDate.getTime())
      ? checkedAtDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      : undefined;

  const declinedVotes = votes.filter((v) => v.status === 'DECLINE');
  const lateCancelCount = attendanceData?.warnings.lateCancellations.length ?? 0;

  type PinnedFooterMode = 'none' | 'guest' | 'vote' | 'admin-draft' | 'payment' | 'check-in';
  const footerMode: PinnedFooterMode = (() => {
    if (session.status === 'CANCELLED') return 'none';
    if (isGuest) return 'guest';
    if (canVote) return 'vote';
    if (hasAdminDraft) return 'admin-draft';
    if (isCompletedView && hasSettlementSection && paymentsData) return 'payment';
    if (!isCompletedView && (!isAdmin || Boolean(effectiveAttendanceVote))) return 'check-in';
    return 'none';
  })();

  const hasPinnedFooter = footerMode !== 'none';
  const showFloatingOfflineBanner =
    isClubMember && session.status !== 'CANCELLED' && Boolean(attendanceLoadError);
  const pinnedBarHeight = Math.max(93, 71 + insets.bottom);
  const scrollBottomPadding =
    (hasPinnedFooter ? pinnedBarHeight + 24 : Math.max(insets.bottom, Spacing.screen) + 20) +
    (showFloatingOfflineBanner ? 128 : 0);

  const openPaymentScreen = () => {
    if (!isClubMember) return;
    router.push({
      pathname: '/matches/payment',
      params: { sessionId: session.id },
    });
  };

  const showSettlementBeforeTeams = isCompletedView && !hasAdminDraft;
  const settlementSection =
    isClubMember && hasSettlementSection && paymentsData ? (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <Text style={[Typography.section15, { color: colors.text }]}>
          Chi phí & Thanh toán
        </Text>
        <Pressable
          onPress={openPaymentScreen}
          hitSlop={6}
          accessibilityRole="button"
          style={({ pressed }) => pressed && styles.pressed}>
          <Text style={[Typography.metaStrong13, { color: colors.primary }]}>Chi tiết</Text>
        </Pressable>
      </View>

      <PaymentSummaryCard
        paymentsData={paymentsData}
        currentUserId={user?.id}
        sessionTotalCost={session.totalCost}
        splitCount={session.splitCount}
        onPressPayment={openPaymentScreen}
      />
    </View>
  ) : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style="light" />

      <ScrollView
        ref={scrollViewRef}
        style={styles.flex}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadMatch(true)}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{ paddingBottom: scrollBottomPadding }}>
        {/* Blue Hero Header matching Figma 02c (203px) & 02e/02f/02f-1..3/02g/02h (182px) */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.primaryFill,
              paddingTop: insets.top + 6,
              paddingBottom: isVotingHeader ? 16 : 22,
            },
          ]}>
          <Image
            source={require('@/assets/images/hitdad-pitch-lines.png')}
            style={styles.pitchOverlay}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />

          <View style={styles.headerInner}>
            <View style={styles.topBar}>
              <Pressable
                onPress={() => router.back()}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
                style={({ pressed }) => [
                  styles.circleBtn,
                  { backgroundColor: colors.onPrimaryOverlay },
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="chevron-back" size={20} color={colors.onPrimary} />
              </Pressable>

              <Text
                numberOfLines={1}
                style={[Typography.title14, styles.topBarTitle, { color: colors.onPrimary }]}>
                Chi tiết trận
              </Text>

              <View style={[styles.headerChip, { backgroundColor: Palette.white }]}>
                <Text numberOfLines={1} style={[Typography.chip12, { color: colors.primary }]}>
                  {headerChipLabel}
                </Text>
              </View>
            </View>

            <View style={styles.heroDateRow}>
              <Text style={[Typography.matchDate, { color: colors.onPrimary }]}>
                {dateParts.dateDisplay}
              </Text>
              <View style={styles.heroMetaCol}>
                <Text style={[Typography.section15, { color: colors.onPrimary }]}>
                  {dateParts.dayOfWeekLong}
                </Text>
                <Text style={[Typography.meta13, { color: colors.onPrimaryMuted }]}>
                  {isVotingHeader
                    ? remainingSpots > 0
                      ? `Còn ${remainingSpots} chỗ`
                      : 'Đủ quân số'
                    : effectiveTimeRange}
                </Text>
              </View>
            </View>

            {isVotingHeader ? (
              <Text
                numberOfLines={1}
                style={[Typography.meta13, styles.creatorSubline, { color: colors.onPrimaryMuted }]}>
                {session.createdBy
                  ? `${session.title}, ${session.createdBy.displayName} tạo kèo`
                  : session.title}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.body}>
          {isClubMember && session.unpaidPreviousPayment ? (
            <View style={styles.debtWrap}>
              <AuthAlert
                variant="warning"
                title="Bạn còn khoản tiền sân chưa thanh toán"
                message={
                  unpaidPrevAmount > 0
                    ? `Hệ thống tạm khoá bình chọn cho tới khi bạn hoàn tất thanh toán ${formatVnd(unpaidPrevAmount)} của buổi đá trước.`
                    : 'Hệ thống tạm khoá bình chọn cho tới khi bạn hoàn tất thanh toán buổi đá trước.'
                }
              />
              {unpaidPrevSessionId ? (
                <AuthButton
                  label="Thanh toán buổi trước ngay"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: '/matches/payment',
                      params: { sessionId: unpaidPrevSessionId },
                    })
                  }
                />
              ) : null}
            </View>
          ) : null}

          {/* Clean 2-Row Info Block matching Figma 02c..02h */}
          <View
            style={[
              styles.infoBlock,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={styles.infoRow}>
              <View style={[styles.infoIconTile, { backgroundColor: colors.primarySurface }]}>
                <Ionicons name="location-outline" size={18} color={colors.primary} />
              </View>
              <View style={styles.infoTextCol}>
                <Text numberOfLines={2} style={[Typography.title14, { color: colors.text }]}>
                  {session.location}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[Typography.small12, { color: colors.textSecondary }]}>
                  {session.title}
                </Text>
              </View>
              <Pressable
                onPress={handleOpenDirections}
                hitSlop={8}
                accessibilityRole="button"
                style={({ pressed }) => pressed && styles.pressed}>
                <Text style={[Typography.metaStrong13, { color: colors.primary }]}>
                  Chỉ đường
                </Text>
              </Pressable>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.infoRow}>
              <View style={[styles.infoIconTile, { backgroundColor: colors.primarySurface }]}>
                <Ionicons name="people-outline" size={18} color={colors.primary} />
              </View>
              <View style={styles.infoTextCol}>
                <Text numberOfLines={1} style={[Typography.title14, { color: colors.text }]}>
                  {infoRow2Title}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[Typography.small12, { color: colors.textSecondary }]}>
                  {infoRow2Subtitle}
                </Text>
              </View>
              <Pressable
                onPress={() => setParticipantsModalVisible(true)}
                hitSlop={8}
                accessibilityRole="button"
                style={({ pressed }) => pressed && styles.pressed}>
                <Text style={[Typography.metaStrong13, { color: colors.primary }]}>Xem</Text>
              </Pressable>
            </View>
          </View>

          {session.status === 'CANCELLED' ? (
            <AuthAlert
              variant="error"
              title="Trận đấu đã bị huỷ"
              message={session.cancellationNote?.trim() || 'Ban quản trị đã huỷ buổi đá này.'}
            />
          ) : null}

          {/* 02c Time Slot Selection */}
          {isVotingOpen ? (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={[Typography.section15, { color: colors.text }]}>
                  {canVote ? 'Chọn khung giờ' : 'Khung giờ đang bình chọn'}
                </Text>
                {deadlineText ? (
                  <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                    {deadlineText}
                  </Text>
                ) : null}
              </View>

              {session.timeSlots && session.timeSlots.length > 0 ? (
                <View style={styles.slotList}>
                  {session.timeSlots.map((slot) => (
                    <TimeSlotCard
                      key={slot.id}
                      slot={slot}
                      votesCount={slotVoteCounts[slot.id] ?? 0}
                      maxVotes={maxSlotVotes}
                      isFinalSlot={session.selectedTimeSlotId === slot.id}
                      selected={canVote && selectedSlotIds.includes(slot.id)}
                      disabled={!canVote}
                      onPress={() => {
                        if (canVote) toggleSlot(slot.id);
                      }}
                    />
                  ))}
                  {canVote ? (
                    <AddTimeSlotCard
                      expanded={false}
                      disabled={addingSlot}
                      onPress={openAddSlotModal}
                    />
                  ) : null}
                </View>
              ) : (
                <View style={styles.slotList}>
                  <View
                    style={[
                      styles.emptySlotBox,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                      Trận đấu sử dụng khung giờ cố định {effectiveTimeRange}.
                    </Text>
                  </View>
                  {canVote ? (
                    <AddTimeSlotCard
                      expanded={false}
                      disabled={addingSlot}
                      onPress={openAddSlotModal}
                    />
                  ) : null}
                </View>
              )}
            </View>
          ) : null}

          {/* Past match participation banner when settlement is not active */}
          {isClubMember && isPastMatch && session.status !== 'CANCELLED' && !hasSettlementSection ? (
            <AuthAlert
              variant={hasAttended ? 'success' : 'info'}
              title={hasAttended ? 'Bạn đã tham gia' : 'Bạn không tham gia'}
            />
          ) : null}

          {showSettlementBeforeTeams ? settlementSection : null}

          {/* 02e / 02f / 02f-1..3 / 02g / 02h Teams Section */}
          {(!isVotingOpen || hasPublishedTeams || hasAdminDraft || isAdmin) &&
          session.status !== 'CANCELLED' ? (
            <MatchTeamsSection
              published={session.teams}
              draft={currentTeamDraft}
              admin={isAdmin}
              currentUserId={currentUserId}
              isCompleted={isCompletedView}
              showWaitingCard={!isVotingOpen}
              declinedCount={declinedVotes.length}
              lateCancelCount={lateCancelCount}
              onPressLeaveSummary={() => setParticipantsModalVisible(true)}
              controls={
                isAdmin
                  ? {
                      counts: availableTeamCounts,
                      selectedCount: selectedTeamCount,
                      onSelectCount: handleSelectTeamCount,
                      suggestionsStatus: currentSuggestionsStatus,
                      suggestionsError: currentSuggestionsError,
                      onRetrySuggestions: () => {
                        const targetAttendedOnly = Boolean(useAttendedOnlyRef.current[sessionId]);
                        void loadTeamSuggestions(sessionId, targetAttendedOnly, true);
                      },
                      useAttendedOnly: currentUseAttendedOnly,
                      onAttendedOnlyChange: handleAttendedOnlyChange,
                      goalkeepers: teamGoalkeeperOptions,
                      onGoalkeeperChange: handleGoalkeeperChange,
                      onGenerate: canGenerateTeams ? () => void handleGenerateTeams() : undefined,
                      onPublish: () => void handlePublishTeams(),
                      onClear: () => setConfirmClearTeamsVisible(true),
                      busy: teamsBusy,
                    }
                  : undefined
              }
            />
          ) : null}

          {!showSettlementBeforeTeams ? settlementSection : null}

          {/* Admin Attendance Dashboard & Guest CRUD (members view status in pinned Check-in bar) */}
          {isAdmin && session.status !== 'CANCELLED' ? (
            <View
              onLayout={(event) => {
                attendanceSectionYRef.current = event.nativeEvent.layout.y;
              }}>
              <MatchAttendanceSection
                admin={isAdmin}
                myVote={effectiveAttendanceVote}
                data={attendanceData ?? undefined}
                busy={attendanceBusy}
                actions={{
                  onRetry: () => void loadAttendance(sessionId, true),
                  onMark: (vote, checkedInFlag) => void handleMarkAttendance(vote, checkedInFlag),
                  onBulk: (checkedInFlag) => void handleBulkAttendance(checkedInFlag),
                  onEditGuest: handleEditGuest,
                  onRemoveGuest: (guest) => setGuestPendingDelete(guest),
                }}
                guestEditor={
                  guestEditorState
                    ? {
                        guest: guestEditorState.guest,
                        errorMessage: guestModalError,
                        onClearError: () => setGuestModalError(null),
                        onSave: (body) => void handleSaveGuest(body),
                        onCancel: () => {
                          setGuestEditorState(null);
                          setGuestModalError(null);
                        },
                      }
                    : undefined
                }
              />
            </View>
          ) : null}

          {/* Admin Controls */}
          {isAdmin ? (
            <View
              style={[
                styles.adminControlsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Text style={[Typography.section15, { color: colors.text }]}>
                Quản trị kèo (Admin)
              </Text>

              <AdminMatchStatusCard
                key={`${session.id}:${session.status}:${session.selectedTimeSlotId ?? ''}:${session.totalCost ?? ''}:${session.cancellationNote ?? ''}`}
                session={session}
                slotVoteCounts={slotVoteCounts}
                isPastMatch={isPastMatch}
                currentUserId={user?.id}
                submitting={updatingStatus}
                onSubmit={handleUpdateStatus}
              />

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.adminButtons}>
                {!hasSettlementSection ? (
                  <AuthButton
                    label="Quyết toán & Chia tiền sân"
                    variant="secondary"
                    onPress={openPaymentScreen}
                  />
                ) : null}
                {!isPastMatch && session.status !== 'CANCELLED' ? (
                  <AuthButton
                    label={session.isVoteLocked ? 'Mở lại bình chọn' : 'Chốt danh sách'}
                    variant="secondary"
                    onPress={() => setConfirmLockVoteVisible(true)}
                    loading={lockingVote}
                  />
                ) : null}
                <AuthButton
                  label="Chỉnh sửa thông tin trận"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: '/matches/create',
                      params: { sessionId: session.id },
                    })
                  }
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* 02f-err Floating Offline Recovery Banner */}
      {showFloatingOfflineBanner ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.offlineOverlay,
            { bottom: (hasPinnedFooter ? pinnedBarHeight : Math.max(insets.bottom, 12)) + 11 },
          ]}>
          <View
            accessibilityRole="alert"
            style={[
              styles.offlineBanner,
              Elevation.offlineBanner,
              { backgroundColor: colors.dangerBackground, borderColor: colors.dangerBorder },
            ]}>
            <Text style={[Typography.title14, { color: colors.dangerText }]}>
              Mất kết nối mạng tại sân bóng
            </Text>
            <Text style={[Typography.small12, { color: colors.dangerBody }]}>
              {attendanceLoadError}
            </Text>
            <Pressable
              onPress={() => void loadAttendance(sessionId, true)}
              disabled={attendanceBusy}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.offlineRetryBtn,
                { backgroundColor: colors.danger },
                attendanceBusy && styles.disabledBtn,
                pressed && !attendanceBusy && styles.pressed,
              ]}>
              <Text style={[Typography.chip12, { color: Palette.white }]}>
                {attendanceBusy ? 'Đang thử lại...' : 'Thử lại ngay'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Pinned 93px Footer Bar matching Figma 02c, 02e, 02f, 02f-1..3, 02g/02h */}
      {hasPinnedFooter ? (
        <View
          style={[
            styles.pinnedFooter,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(insets.bottom, 22),
            },
          ]}>
          <View style={styles.pinnedFooterInner}>
            {footerMode === 'guest' ? (
              <View testID="match-guest-footer" style={styles.guestFooterRow}>
                <Text
                  numberOfLines={2}
                  style={[Typography.meta13, styles.guestFooterText, { color: colors.textSecondary }]}>
                  {isPendingApproval
                    ? 'Chế độ Khách · Đang chờ Admin duyệt'
                    : 'Chế độ Khách · Đăng nhập thành viên để bình chọn'}
                </Text>
                <Pressable
                  onPress={() => {
                    if (isPendingApproval) {
                      router.navigate('/(tabs)/profile');
                    } else {
                      router.push('/(auth)/login');
                    }
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.guestFooterBtn,
                    isPendingApproval
                      ? { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: BorderWidth.default }
                      : { backgroundColor: colors.primaryFill },
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      Typography.metaStrong13,
                      { color: isPendingApproval ? colors.text : colors.onPrimary },
                    ]}>
                    {isPendingApproval ? 'Trạng thái' : 'Đăng nhập'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {footerMode === 'vote' ? (
              <>
                <Text
                  numberOfLines={1}
                  style={[Typography.meta13, styles.footerStatusLine, { color: colors.textSecondary }]}>
                  {myVote?.status === 'DECLINE'
                    ? 'Bạn không tham gia buổi này'
                    : myVote?.status === 'JOIN'
                      ? 'Bạn đã đăng ký tham gia · Có thể đổi khung giờ'
                      : 'Chọn khung giờ rồi bấm Tham gia'}
                </Text>
                <View style={styles.footerActionRow}>
                  {myVote?.status === 'JOIN' ? (
                    <>
                      <Pressable
                        onPress={() => {
                          setLeaveModalError(null);
                          setLeaveModalVisible(true);
                        }}
                        disabled={submittingVote}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.footerSecondaryFixed,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          submittingVote && styles.disabledBtn,
                          pressed && !submittingVote && styles.pressed,
                        ]}>
                        <Text style={[Typography.button15, { color: colors.text }]}>Xin nghỉ</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleJoinOrUpdate()}
                        disabled={submittingVote}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.footerPrimaryFlex,
                          styles.footerBtn44,
                          { backgroundColor: colors.primaryFill },
                          submittingVote && styles.disabledBtn,
                          pressed && !submittingVote && styles.pressed,
                        ]}>
                        {submittingVote ? (
                          <ActivityIndicator size="small" color={colors.onPrimary} />
                        ) : (
                          <Text style={[Typography.button15, { color: colors.onPrimary }]}>
                            Cập nhật bình chọn
                          </Text>
                        )}
                      </Pressable>
                    </>
                  ) : myVote?.status === 'DECLINE' ? (
                    <Pressable
                      onPress={() => void handleJoinOrUpdate()}
                      disabled={submittingVote}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.footerPrimaryFlex,
                        styles.footerBtn44,
                        { backgroundColor: colors.primaryFill },
                        submittingVote && styles.disabledBtn,
                        pressed && !submittingVote && styles.pressed,
                      ]}>
                      {submittingVote ? (
                        <ActivityIndicator size="small" color={colors.onPrimary} />
                      ) : (
                        <Text style={[Typography.button15, { color: colors.onPrimary }]}>
                          Tham gia
                        </Text>
                      )}
                    </Pressable>
                  ) : (
                    <>
                      <Pressable
                        onPress={() => {
                          setLeaveModalError(null);
                          setLeaveModalVisible(true);
                        }}
                        disabled={submittingVote}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.footerSecondaryDecline,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          submittingVote && styles.disabledBtn,
                          pressed && !submittingVote && styles.pressed,
                        ]}>
                        <Text style={[Typography.button15, { color: colors.text }]}>
                          Không tham gia
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleJoinOrUpdate()}
                        disabled={submittingVote}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.footerPrimaryFlex,
                          styles.footerBtn44,
                          { backgroundColor: colors.primaryFill },
                          submittingVote && styles.disabledBtn,
                          pressed && !submittingVote && styles.pressed,
                        ]}>
                        {submittingVote ? (
                          <ActivityIndicator size="small" color={colors.onPrimary} />
                        ) : (
                          <Text style={[Typography.button15, { color: colors.onPrimary }]}>
                            Tham gia
                          </Text>
                        )}
                      </Pressable>
                    </>
                  )}
                </View>
              </>
            ) : null}

            {footerMode === 'admin-draft' ? (
              <View style={styles.footerActionRow}>
                <Pressable
                  onPress={() => {
                    scrollViewRef.current?.scrollTo({
                      y: Math.max(0, attendanceSectionYRef.current - 16),
                      animated: true,
                    });
                  }}
                  disabled={teamsBusy}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.footerEqualSecondary,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    teamsBusy && styles.disabledBtn,
                    pressed && !teamsBusy && styles.pressed,
                  ]}>
                  <Text style={[Typography.button15, { color: colors.text }]}>Điểm danh</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handlePublishTeams()}
                  disabled={teamsBusy}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.footerEqualPrimary,
                    { backgroundColor: colors.primaryFill },
                    teamsBusy && styles.disabledBtn,
                    pressed && !teamsBusy && styles.pressed,
                  ]}>
                  {teamsBusy ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <Text style={[Typography.button15, { color: colors.onPrimary }]}>
                      Công bố đội hình
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            {footerMode === 'payment' ? (
              myPayment?.status === 'CONFIRMED' ? (
                <Pressable
                  onPress={openPaymentScreen}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.footerConfirmedRow, pressed && styles.pressed]}>
                  <Ionicons name="checkmark" size={16} color={colors.primary} />
                  <Text style={[Typography.title14, { color: colors.text }]}>
                    Bạn đã trả buổi này
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={openPaymentScreen}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.footerPrimaryFull,
                    {
                      backgroundColor:
                        myPayment?.status === 'PENDING' || myPayment?.status === 'PAID'
                          ? colors.primary
                          : colors.surface,
                      borderColor: colors.border,
                      borderWidth:
                        myPayment?.status === 'PENDING' || myPayment?.status === 'PAID'
                          ? 0
                          : BorderWidth.default,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      Typography.button15,
                      {
                        color:
                          myPayment?.status === 'PENDING' || myPayment?.status === 'PAID'
                            ? colors.onPrimary
                            : colors.text,
                      },
                    ]}>
                    {myPayment?.status === 'PENDING'
                      ? `Thanh toán ${formatVnd(myPayment.amount)}`
                      : myPayment?.status === 'PAID'
                        ? 'Xem trạng thái thanh toán'
                        : 'Xem quyết toán & thu tiền'}
                  </Text>
                </Pressable>
              )
            ) : null}

            {footerMode === 'check-in' ? (
              checkedIn ? (
                <View style={styles.checkedInCenter}>
                  <View style={styles.checkedInRow}>
                    <Ionicons name="checkmark" size={16} color={colors.primary} />
                    <Text style={[Typography.title14, { color: colors.text }]}>
                      {checkedAtLabel ? `Đã check-in lúc ${checkedAtLabel}` : 'Đã check-in'}
                    </Text>
                  </View>
                  <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                    Ban cán sự cập nhật điểm danh
                  </Text>
                </View>
              ) : (
                <>
                  <Text
                    numberOfLines={1}
                    style={[Typography.small12, styles.footerStatusLine, { color: colors.textSecondary }]}>
                    {myVote?.status === 'DECLINE'
                      ? 'Bạn đã báo không tham gia buổi này'
                      : 'Ban cán sự cập nhật điểm danh tại sân'}
                  </Text>
                  <View style={styles.footerActionRow}>
                    {myVote?.status === 'JOIN' ? (
                      <Pressable
                        onPress={() => {
                          setLeaveModalError(null);
                          setLeaveModalVisible(true);
                        }}
                        disabled={submittingVote}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.footerSecondaryCheckInLeave,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          submittingVote && styles.disabledBtn,
                          pressed && !submittingVote && styles.pressed,
                        ]}>
                        <Text style={[Typography.button15, { color: colors.text }]}>Xin nghỉ</Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      disabled
                      accessibilityRole="button"
                      accessibilityState={{ disabled: true }}
                      style={[
                        styles.footerCheckInDisabledBtn,
                        { backgroundColor: colors.primarySurface },
                      ]}>
                      <Text style={[Typography.button15, { color: colors.textSecondary }]}>
                        Check-in tại sân
                      </Text>
                    </Pressable>
                  </View>
                </>
              )
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Participants & Votes Modal (opened from Info row "Xem") */}
      <Modal
        visible={participantsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setParticipantsModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setParticipantsModalVisible(false)}
          />
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(insets.bottom, Spacing.screen),
              },
            ]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <View style={styles.modalHeader}>
              <Text style={[Typography.section15, { color: colors.text }]}>
                Danh sách tham gia ({joinCount}/{session.maxPlayers})
              </Text>
              <Pressable
                onPress={() => setParticipantsModalVisible(false)}
                hitSlop={8}
                accessibilityRole="button">
                <Text style={[Typography.metaStrong13, { color: colors.primary }]}>Đóng</Text>
              </Pressable>
            </View>

            <View style={styles.summaryChipsRow}>
              <View style={[styles.summaryChip, { backgroundColor: colors.primarySurface }]}>
                <Text style={[Typography.chip12, { color: colors.primary }]}>
                  Tham gia {voteSummary?.join ?? votes.filter((v) => v.status === 'JOIN').length}
                </Text>
              </View>
              <View style={[styles.summaryChip, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[Typography.chip12, { color: colors.textSecondary }]}>
                  Báo vắng {voteSummary?.decline ?? declinedVotes.length}
                </Text>
              </View>
              {(voteSummary?.maybe ?? 0) > 0 ? (
                <View style={[styles.summaryChip, { backgroundColor: colors.warningBackground }]}>
                  <Text style={[Typography.chip12, { color: colors.warning }]}>
                    Có thể {voteSummary?.maybe}
                  </Text>
                </View>
              ) : null}
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {votes.length === 0 ? (
                <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                  Chưa có ai bình chọn cho buổi này.
                </Text>
              ) : (
                votes.map((vote, index) => {
                  const voteStatusLabel =
                    vote.status === 'JOIN'
                      ? vote.isCheckedIn
                        ? 'Tham gia · Đã check-in'
                        : 'Tham gia'
                      : vote.status === 'MAYBE'
                        ? 'Có thể'
                        : 'Báo nghỉ';
                  return (
                    <View
                      key={vote.id}
                      style={[
                        styles.modalPersonRow,
                        index > 0 && {
                          borderTopWidth: BorderWidth.hairline,
                          borderTopColor: colors.surfaceMuted,
                        },
                      ]}>
                      <PersonLabel
                        name={vote.user?.displayName ?? 'Thành viên'}
                        avatar={vote.user?.avatar}
                        tier={vote.user?.tier}
                        isMe={vote.userId === currentUserId}
                        isGoalkeeper={vote.user?.isGoalkeeper}
                        detail={voteStatusLabel}
                      />
                    </View>
                  );
                })
              )}

              {(attendanceData?.guests.length ?? 0) > 0 ? (
                <View style={styles.modalGuestsWrap}>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                    Khách mời ({attendanceData?.guests.length ?? 0})
                  </Text>
                  {attendanceData?.guests.map((guest, index) => (
                    <View
                      key={guest.id}
                      style={[
                        styles.modalPersonRow,
                        index > 0 && {
                          borderTopWidth: BorderWidth.hairline,
                          borderTopColor: colors.surfaceMuted,
                        },
                      ]}>
                      <PersonLabel
                        name={guest.name}
                        tier={guest.tier}
                        isGoalkeeper={guest.isGoalkeeper}
                        detail={`${guest.status === 'RESERVE' ? 'Khách dự bị' : 'Khách thi đấu'}${guest.isCheckedIn ? ' · Có mặt' : ''}`}
                      />
                    </View>
                  ))}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <LeaveRequestModal
        visible={leaveModalVisible}
        mode={myVote?.status === 'JOIN' ? 'leave' : 'decline'}
        sessionTitle={session.title}
        dateLabel={dateParts.slashDate}
        location={session.location}
        isVoteLocked={session.isVoteLocked}
        submitting={submittingVote}
        errorMessage={leaveModalError}
        onClose={() => {
          if (!submittingVote) {
            setLeaveModalVisible(false);
            setLeaveModalError(null);
          }
        }}
        onConfirm={(reason) => {
          void handleConfirmDecline(reason);
        }}
      />

      <FormPopupModal
        testID="add-timeslot-modal"
        visible={showAddSlotModal}
        title="Thêm khung giờ"
        subtitle="Chọn nhanh hoặc nhập khung giờ muốn đề xuất (HH:mm)."
        errorTitle="Chưa thể thêm khung giờ"
        errorMessage={addSlotError}
        busy={addingSlot}
        cancelLabel="Hủy"
        submitLabel="Lưu"
        onCancel={() => {
          if (!addingSlot) {
            setShowAddSlotModal(false);
            setAddSlotError(null);
          }
        }}
        onSubmit={() => void handleAddTimeSlot()}>
        <View style={styles.slotPresetRow}>
          {TIME_SLOT_PRESETS.map((preset) => {
            const active =
              newSlotStart.trim() === preset.start && newSlotEnd.trim() === preset.end;
            return (
              <Pressable
                key={`${preset.start}-${preset.end}`}
                disabled={addingSlot}
                onPress={() => {
                  setNewSlotStart(preset.start);
                  setNewSlotEnd(preset.end);
                  setAddSlotError(null);
                }}
                style={({ pressed }) => [
                  styles.slotPresetChip,
                  {
                    backgroundColor: active ? colors.primarySurface : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                  pressed && !addingSlot && styles.pressed,
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    Typography.chip12,
                    { color: active ? colors.primary : colors.textSecondary },
                  ]}>
                  {`${preset.start} – ${preset.end}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.addSlotInputs}>
          <View style={styles.timePickerWrap}>
            <AuthInput
              label="Giờ bắt đầu"
              accessibilityLabel="Giờ bắt đầu"
              placeholder="20:00"
              value={newSlotStart}
              onChangeText={(val) => {
                setNewSlotStart(val);
                if (addSlotError) setAddSlotError(null);
              }}
              editable={!addingSlot}
            />
          </View>
          <View style={styles.timePickerWrap}>
            <AuthInput
              label="Giờ kết thúc"
              accessibilityLabel="Giờ kết thúc"
              placeholder="21:30"
              value={newSlotEnd}
              onChangeText={(val) => {
                setNewSlotEnd(val);
                if (addSlotError) setAddSlotError(null);
              }}
              editable={!addingSlot}
            />
          </View>
        </View>
      </FormPopupModal>

      <ConfirmModal
        testID="confirm-lock-vote-modal"
        visible={confirmLockVoteVisible}
        title={session.isVoteLocked ? 'Mở lại bình chọn' : 'Chốt danh sách bình chọn'}
        message={
          session.isVoteLocked
            ? 'Thành viên sẽ có thể tiếp tục chọn khung giờ và cập nhật trạng thái tham gia.'
            : 'Sau khi chốt danh sách, thành viên sẽ không thể tự thay đổi bình chọn trên hệ thống.'
        }
        confirmLabel={session.isVoteLocked ? 'Mở lại' : 'Chốt danh sách'}
        cancelLabel="Hủy"
        busy={lockingVote}
        onConfirm={() => void executeToggleLockVote()}
        onCancel={() => {
          if (!lockingVote) setConfirmLockVoteVisible(false);
        }}
      />

      <ConfirmModal
        visible={confirmClearTeamsVisible}
        title="Hủy đội hình đã lưu"
        message="Đội hình đã công bố sẽ bị xóa khỏi trận đấu này. Bạn vẫn có thể chia đội lại sau đó."
        confirmLabel="Xác nhận hủy"
        destructive
        busy={teamsBusy}
        onConfirm={() => void handleConfirmClearTeams()}
        onCancel={() => {
          if (!teamsBusy) setConfirmClearTeamsVisible(false);
        }}
      />

      <ConfirmModal
        visible={Boolean(guestPendingDelete)}
        title="Xóa khách mời"
        message={
          guestPendingDelete
            ? `Bạn có chắc muốn xóa khách mời "${guestPendingDelete.name}" khỏi trận đấu này?`
            : ''
        }
        confirmLabel="Xóa khách"
        destructive
        busy={attendanceBusy}
        onConfirm={() => {
          if (guestPendingDelete) void executeRemoveGuest(guestPendingDelete);
        }}
        onCancel={() => {
          if (!attendanceBusy) setGuestPendingDelete(null);
        }}
      />

      <AlertPopupModal
        testID="match-detail-alert-modal"
        visible={Boolean(alertPopup)}
        variant={alertPopup?.variant ?? 'info'}
        title={alertPopup?.title ?? 'Thông báo'}
        message={alertPopup?.message}
        retryLabel={alertPopup?.retryLabel}
        onClose={() => setAlertPopup(null)}
        onRetry={alertPopup?.onRetry}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  centerRoot: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.screen,
    gap: Spacing.lg,
  },
  emptyFallbackCard: {
    gap: Spacing.xs,
    alignItems: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
  header: {
    overflow: 'hidden',
    paddingHorizontal: Spacing.screen,
  },
  pitchOverlay: {
    ...StyleSheet.absoluteFill,
    opacity: 0.16,
  },
  headerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  topBarTitle: {
    flex: 1,
    minWidth: 0,
  },
  headerChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  heroDateRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.lg,
    marginTop: 18,
  },
  heroMetaCol: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 4,
    gap: 1,
  },
  creatorSubline: {
    marginTop: 10,
  },
  body: {
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    width: '100%',
    maxWidth: MaxContentWidth + Spacing.lg * 2,
    alignSelf: 'center',
    gap: Spacing.md,
  },
  debtWrap: {
    gap: Spacing.sm,
  },
  infoBlock: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  infoIconTile: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  infoTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  sectionHeader: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  slotList: {
    gap: 10,
  },
  emptySlotBox: {
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    padding: Spacing.md,
  },
  slotPresetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  slotPresetChip: {
    borderRadius: Radius.pill,
    borderWidth: BorderWidth.default,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addSlotInputs: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  timePickerWrap: {
    flex: 1,
    minWidth: 0,
  },
  adminControlsCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  adminButtons: {
    gap: Spacing.sm,
  },
  offlineOverlay: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
  },
  offlineBanner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    borderWidth: BorderWidth.hairline,
    borderRadius: Radius.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  offlineRetryBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pinnedFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 93,
    justifyContent: 'center',
    borderTopWidth: BorderWidth.hairline,
    paddingTop: 10,
    paddingHorizontal: Spacing.lg,
  },
  pinnedFooterInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  footerStatusLine: {
    textAlign: 'center',
  },
  footerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  footerPrimaryFlex: {
    flex: 1,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtn44: {
    height: 44,
  },
  footerSecondaryFixed: {
    width: 120,
    height: 44,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerSecondaryDecline: {
    width: 138,
    height: 44,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerSecondaryCheckInLeave: {
    width: 120,
    height: 42,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerCheckInDisabledBtn: {
    flex: 1,
    height: 42,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerEqualSecondary: {
    flex: 1,
    height: 50,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerEqualPrimary: {
    flex: 1,
    height: 50,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerPrimaryFull: {
    width: '100%',
    height: 50,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedInCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 46,
  },
  checkedInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerConfirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 46,
  },
  guestFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    minHeight: 46,
  },
  guestFooterText: {
    flex: 1,
    minWidth: 0,
  },
  guestFooterBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.sheetScrim,
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: Spacing.screen,
    maxHeight: '78%',
    gap: Spacing.md,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  summaryChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  summaryChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  modalScroll: {
    maxHeight: 400,
  },
  modalPersonRow: {
    paddingVertical: 10,
  },
  modalGuestsWrap: {
    marginTop: Spacing.md,
    gap: Spacing.xs,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.78,
  },
});
