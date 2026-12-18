import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useScrollOffset,
  useSharedValue,
} from 'react-native-reanimated';

import { AuthBrandTopBar, AuthButton } from '@/components/auth';
import { ClubHeaderActions } from '@/components/club/club-directory';
import { EmptyFeaturedMatchCard, FeaturedMatchCard, MatchRowCard } from '@/components/matches';
import { AlertPopupModal, type AlertPopupVariant } from '@/components/modals';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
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
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { ApiClientError } from '@/services/api';
import { notificationService } from '@/services/notifications';
import { sessionService } from '@/services/sessions';
import { voteService } from '@/services/votes';
import type { SessionDetail } from '@/types';
import { formatSessionDateParts, formatTimeRange } from '@/utils/format';
import { partitionScheduleSessions } from '@/utils/sessions';

type LobbyTab = 'upcoming' | 'done';
type DoneFilter = 'all' | 'completed' | 'cancelled';

const HOME_DONE_PAGE_SIZE = 3;
const HOME_DONE_LOAD_MORE_THRESHOLD_DP = 160;
const SCROLL_IDLE_RESET_MS = 80;
const QUICK_JOIN_TOAST_DURATION_MS = 4000;
const TOAST_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const TOAST_ENTER = FadeInDown.duration(200)
  .easing(TOAST_EASE_OUT)
  .withInitialValues({ transform: [{ translateY: 8 }] });
const TOAST_EXIT = FadeOutDown.duration(160).easing(TOAST_EASE_OUT);
const TOAST_FADE_IN = FadeIn.duration(160).easing(TOAST_EASE_OUT);
const TOAST_FADE_OUT = FadeOut.duration(120).easing(TOAST_EASE_OUT);

interface QuickJoinToastState {
  sessionId: string;
  voteId?: string;
  message: string;
}

interface HomeAlertState {
  variant: AlertPopupVariant;
  title: string;
  message: string;
  retryKind?: 'dashboard' | 'quickJoin';
  retrySession?: SessionDetail;
}

export default function ScheduleScreen() {
  const colors = useTheme();
  const colorScheme = useColorScheme();
  const { width: windowWidth } = useWindowDimensions();
  const { user, isAuthenticated, isClubMember, isAdmin, isGuest, isPendingApproval, refreshUser } =
    useAuth();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollOffset = useSharedValue(0);
  useScrollOffset(scrollRef, scrollOffset);
  const reduceMotion = useReducedMotion();
  const [heroHeight, setHeroHeight] = useState(0);
  const [upcomingCardHeight, setUpcomingCardHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  const [activeTab, setActiveTab] = useState<LobbyTab>('upcoming');
  const [doneFilter, setDoneFilter] = useState<DoneFilter>('all');
  const [homeDoneLimit, setHomeDoneLimit] = useState(HOME_DONE_PAGE_SIZE);
  const [sessions, setSessions] = useState<SessionDetail[]>([]);
  const [referenceNow, setReferenceNow] = useState(() => Date.now());
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [alertState, setAlertState] = useState<HomeAlertState | null>(null);
  const [alertBusy, setAlertBusy] = useState(false);
  const [quickJoiningId, setQuickJoiningId] = useState<string | null>(null);
  const [cancellingJoinId, setCancellingJoinId] = useState<string | null>(null);
  const [quickJoinToast, setQuickJoinToast] = useState<QuickJoinToastState | null>(null);

  const upcomingCardMotion = useAnimatedStyle(() => {
    if (reduceMotion || heroHeight <= 0 || upcomingCardHeight <= 0) {
      return {
        opacity: 1,
        transform: [{ translateX: 0 }, { scale: 1 }],
      };
    }

    const offset = Math.max(0, scrollOffset.get());
    const exitSpan = Math.max(120, upcomingCardHeight + Spacing.lg);
    const t = Math.min(1, Math.max(0, (offset - heroHeight) / exitSpan));
    const offscreenX = Math.max(420, windowWidth + Spacing.lg * 2);

    return {
      opacity: 1 - t,
      transform: [{ translateX: -t * offscreenX }, { scale: 1 - t * 0.06 }],
    };
  });

  const expandedBrandTextStyle = useAnimatedStyle(() => {
    if (heroHeight <= 0) {
      return { opacity: 1 };
    }
    const offset = Math.max(0, scrollOffset.get());
    if (reduceMotion) {
      return { opacity: offset < heroHeight * 0.5 ? 1 : 0 };
    }
    const progress = Math.min(1, offset / Math.max(1, heroHeight * 0.65));
    return { opacity: 1 - progress };
  });

  const collapsedBrandTextStyle = useAnimatedStyle(() => {
    if (heroHeight <= 0) {
      return { opacity: 0 };
    }
    const offset = Math.max(0, scrollOffset.get());
    if (reduceMotion) {
      return { opacity: offset >= heroHeight * 0.5 ? 1 : 0 };
    }
    const start = heroHeight * 0.35;
    const span = Math.max(1, heroHeight - start);
    const progress = Math.min(1, Math.max(0, (offset - start) / span));
    return { opacity: progress };
  });

  const isMountedRef = useRef(true);
  const fetchVersionRef = useRef(0);
  const hasLoadedRef = useRef(false);
  const quickJoinInFlightRef = useRef(false);
  const cancelJoinInFlightRef = useRef(false);
  const quickJoinToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentHeightRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragEndResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearQuickJoinToastTimer = useCallback(() => {
    if (quickJoinToastTimerRef.current) {
      clearTimeout(quickJoinToastTimerRef.current);
      quickJoinToastTimerRef.current = null;
    }
  }, []);

  const showQuickJoinToast = useCallback(
    (nextToast: QuickJoinToastState) => {
      clearQuickJoinToastTimer();
      setQuickJoinToast(nextToast);
      quickJoinToastTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setQuickJoinToast(null);
        }
        quickJoinToastTimerRef.current = null;
      }, QUICK_JOIN_TOAST_DURATION_MS);
    },
    [clearQuickJoinToastTimer],
  );

  const resetScrollGestureState = useCallback(() => {
    if (dragEndResetTimerRef.current) {
      clearTimeout(dragEndResetTimerRef.current);
      dragEndResetTimerRef.current = null;
    }
    isDraggingRef.current = false;
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearQuickJoinToastTimer();
      if (dragEndResetTimerRef.current) {
        clearTimeout(dragEndResetTimerRef.current);
        dragEndResetTimerRef.current = null;
      }
    };
  }, [clearQuickJoinToastTimer]);

  const fetchDashboard = useCallback(async (isRefresh = false) => {
    const version = ++fetchVersionRef.current;
    resetScrollGestureState();
    if (isRefresh) {
      setRefreshing(true);
    } else if (!hasLoadedRef.current) {
      setLoading(true);
    }
    try {
      const [sessionsRes, unreadRes] = await Promise.all([
        sessionService.list(),
        isClubMember
          ? notificationService.getUnreadCount().catch(() => ({ unreadCount: 0 }))
          : Promise.resolve({ unreadCount: 0 }),
        isAuthenticated ? refreshUser().catch(() => undefined) : Promise.resolve(null),
      ]);
      if (!isMountedRef.current || fetchVersionRef.current !== version) return;
      hasLoadedRef.current = true;
      resetScrollGestureState();
      setSessions(sessionsRes.sessions);
      setReferenceNow(Date.now());
      setUnreadCount(unreadRes.unreadCount);
      setLoadFailed(false);
      setAlertState(null);
    } catch (error) {
      if (!isMountedRef.current || fetchVersionRef.current !== version) return;
      setLoadFailed(true);
      setAlertState({
        variant: 'error',
        title: 'Có lỗi xảy ra',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể tải lịch đá. Vui lòng thử lại.',
        retryKind: 'dashboard',
      });
    } finally {
      if (isMountedRef.current && fetchVersionRef.current === version) {
        setLoading(false);
        setRefreshing(false);
        setAlertBusy(false);
      }
    }
  }, [isAuthenticated, isClubMember, refreshUser, resetScrollGestureState]);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard(false);
    }, [fetchDashboard]),
  );

  const { upcoming: upcomingSessions, done: pastSessions } = useMemo(
    () => partitionScheduleSessions(sessions, referenceNow),
    [sessions, referenceNow],
  );

  const completedCount = useMemo(
    () => pastSessions.filter((s) => s.status !== 'CANCELLED').length,
    [pastSessions],
  );
  const cancelledCount = useMemo(
    () => pastSessions.filter((s) => s.status === 'CANCELLED').length,
    [pastSessions],
  );

  const filteredPastSessions = useMemo(() => {
    if (doneFilter === 'completed') {
      return pastSessions.filter((s) => s.status !== 'CANCELLED');
    }
    if (doneFilter === 'cancelled') {
      return pastSessions.filter((s) => s.status === 'CANCELLED');
    }
    return pastSessions;
  }, [pastSessions, doneFilter]);

  const groupedPastSections = useMemo(() => {
    const groups = new Map<string, { title: string; items: SessionDetail[] }>();
    for (const item of filteredPastSessions) {
      const dateParts = formatSessionDateParts(item.playDate);
      const key = dateParts.monthKey || dateParts.monthHeading;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(key, { title: dateParts.monthHeading, items: [item] });
      }
    }
    return Array.from(groups.entries()).map(([key, group]) => ({
      key,
      title: group.title,
      items: group.items,
    }));
  }, [filteredPastSessions]);

  const handleQuickJoin = async (session: SessionDetail) => {
    if (!isClubMember || quickJoinInFlightRef.current || cancelJoinInFlightRef.current) return;

    quickJoinInFlightRef.current = true;
    setQuickJoiningId(session.id);
    setAlertState(null);
    try {
      const defaultSlot =
        session.timeSlots?.find((slot) => slot.id === session.selectedTimeSlotId) ??
        session.timeSlots?.[0];
      const res = await voteService.cast({
        sessionId: session.id,
        status: 'JOIN',
        timeSlotIds: defaultSlot ? [defaultSlot.id] : undefined,
      });
      await fetchDashboard(false);
      if (!isMountedRef.current) return;
      const slotLabel = defaultSlot
        ? formatTimeRange(defaultSlot.startTime, defaultSlot.endTime)
        : formatTimeRange(session.startTime, session.endTime);
      showQuickJoinToast({
        sessionId: session.id,
        voteId: res.vote?.id,
        message: `Đã tham gia, vote ${slotLabel}`,
      });
    } catch (error) {
      if (!isMountedRef.current) return;
      const canRetry =
        !(error instanceof ApiClientError) || error.status === 0 || error.status >= 500;
      setAlertState({
        variant: 'error',
        title: 'Không thể tham gia',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể ghi nhận tham gia lúc này.',
        retryKind: canRetry ? 'quickJoin' : undefined,
        retrySession: canRetry ? session : undefined,
      });
    } finally {
      quickJoinInFlightRef.current = false;
      if (isMountedRef.current) {
        setQuickJoiningId(null);
      }
    }
  };

  const handleCancelJoin = async (session: SessionDetail, explicitVoteId?: string) => {
    if (!isClubMember || cancelJoinInFlightRef.current || quickJoinInFlightRef.current) return;

    cancelJoinInFlightRef.current = true;
    setCancellingJoinId(session.id);
    setAlertState(null);
    try {
      const existingVoteId =
        explicitVoteId ??
        (user?.id ? session.votes?.find((v) => v.userId === user.id)?.id : undefined);
      if (existingVoteId) {
        await voteService.update(existingVoteId, {
          status: 'DECLINE',
          reason: 'Hủy tham gia từ lịch đá',
        });
      } else {
        await voteService.cast({
          sessionId: session.id,
          status: 'DECLINE',
          reason: 'Hủy tham gia từ lịch đá',
        });
      }
      clearQuickJoinToastTimer();
      setQuickJoinToast((current) => (current?.sessionId === session.id ? null : current));
      await fetchDashboard(false);
    } catch (error) {
      if (!isMountedRef.current) return;
      setAlertState({
        variant: 'error',
        title: 'Không thể hủy tham gia',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể hủy tham gia lúc này.',
      });
    } finally {
      cancelJoinInFlightRef.current = false;
      if (isMountedRef.current) {
        setCancellingJoinId(null);
      }
    }
  };

  const handleUndoQuickJoin = () => {
    if (!quickJoinToast) return;
    const { sessionId, voteId } = quickJoinToast;
    clearQuickJoinToastTimer();
    setQuickJoinToast(null);
    const targetSession = sessions.find((item) => item.id === sessionId);
    if (targetSession) {
      void handleCancelJoin(targetSession, voteId);
    }
  };

  const handleRetryAlert = () => {
    if (!alertState || alertBusy) return;
    if (alertState.retryKind === 'dashboard') {
      setAlertBusy(true);
      void fetchDashboard(false);
      return;
    }
    if (alertState.retryKind === 'quickJoin' && alertState.retrySession) {
      const target = alertState.retrySession;
      setAlertState(null);
      void handleQuickJoin(target);
      return;
    }
    setAlertState(null);
  };

  const featuredSession = upcomingSessions[0];
  const otherUpcoming = upcomingSessions.slice(1);
  const recentPastSessions = pastSessions.slice(0, homeDoneLimit);
  const isUpcomingTab = activeTab === 'upcoming';
  const upcomingLoadError = loadFailed && sessions.length === 0;
  const canSnapUpcomingCard = isUpcomingTab && !loading && !upcomingLoadError;

  const upcomingSnapOffsets = useMemo(() => {
    if (
      reduceMotion ||
      !canSnapUpcomingCard ||
      heroHeight <= 0 ||
      upcomingCardHeight <= 0 ||
      viewportHeight <= 0
    ) {
      return undefined;
    }
    const snapToNextY = Math.round(heroHeight + upcomingCardHeight + Spacing.lg);
    const maxScrollY = Math.max(0, contentHeight - viewportHeight);
    if (maxScrollY < snapToNextY - 8) {
      return undefined;
    }
    return [0, snapToNextY];
  }, [
    canSnapUpcomingCard,
    contentHeight,
    heroHeight,
    reduceMotion,
    upcomingCardHeight,
    viewportHeight,
  ]);

  const maybeExpandHomeDoneList = useCallback(
    (contentHeight: number, offsetY: number) => {
      if (
        activeTab !== 'upcoming' ||
        loading ||
        refreshing ||
        (loadFailed && sessions.length === 0) ||
        viewportHeight <= 0 ||
        contentHeight <= 0 ||
        homeDoneLimit >= pastSessions.length
      ) {
        return;
      }

      if (offsetY + viewportHeight >= contentHeight - HOME_DONE_LOAD_MORE_THRESHOLD_DP) {
        setHomeDoneLimit((prev) =>
          prev >= pastSessions.length
            ? prev
            : Math.min(pastSessions.length, prev + HOME_DONE_PAGE_SIZE),
        );
      }
    },
    [
      activeTab,
      homeDoneLimit,
      loadFailed,
      loading,
      pastSessions.length,
      refreshing,
      sessions.length,
      viewportHeight,
    ],
  );

  const handlePressMatch = useCallback((id: string) => {
    router.push({ pathname: '/matches/[id]', params: { id } });
  }, []);

  const handleSelectTab = (tab: LobbyTab) => {
    resetScrollGestureState();
    setReferenceNow(Date.now());
    if (tab !== activeTab) {
      if (tab === 'upcoming') {
        setHomeDoneLimit(HOME_DONE_PAGE_SIZE);
      }
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      scrollOffset.set(0);
      lastScrollYRef.current = 0;
    }
    setActiveTab(tab);
  };

  const handleSelectDoneFilter = (nextFilter: DoneFilter) => {
    setDoneFilter(nextFilter);
  };

  const snapUpcomingScrollIfNeeded = () => {
    if (
      reduceMotion ||
      !canSnapUpcomingCard ||
      refreshing ||
      heroHeight <= 0 ||
      upcomingCardHeight <= 0 ||
      viewportHeight <= 0
    ) {
      return;
    }

    const snapToNextY = heroHeight + upcomingCardHeight + Spacing.lg;
    const maxScrollY = Math.max(0, contentHeightRef.current - viewportHeight);
    const y = lastScrollYRef.current;

    if (maxScrollY < snapToNextY - 8) {
      if (maxScrollY < heroHeight - 4 || y <= 4 || y >= heroHeight - 4) {
        return;
      }
      const fallbackSnapY = y >= heroHeight * 0.45 ? heroHeight : 0;
      resetScrollGestureState();
      lastScrollYRef.current = fallbackSnapY;
      scrollRef.current?.scrollTo({ y: fallbackSnapY, animated: true });
      return;
    }

    if (y <= 4 || y >= snapToNextY - 4) {
      return;
    }

    const midpointY = heroHeight + upcomingCardHeight * 0.5;
    const snapY = y >= midpointY ? snapToNextY : 0;
    resetScrollGestureState();
    lastScrollYRef.current = snapY;
    scrollRef.current?.scrollTo({ y: snapY, animated: true });
  };

  const scheduleScrollIdleReset = () => {
    if (dragEndResetTimerRef.current) {
      clearTimeout(dragEndResetTimerRef.current);
    }
    dragEndResetTimerRef.current = setTimeout(() => {
      dragEndResetTimerRef.current = null;
      if (!isDraggingRef.current) {
        snapUpcomingScrollIfNeeded();
      }
    }, SCROLL_IDLE_RESET_MS);
  };

  const handleScrollBeginDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (dragEndResetTimerRef.current) {
      clearTimeout(dragEndResetTimerRef.current);
      dragEndResetTimerRef.current = null;
    }
    lastScrollYRef.current = event.nativeEvent.contentOffset.y;
    isDraggingRef.current = true;
  };

  const handleScrollEndDrag = () => {
    isDraggingRef.current = false;
    scheduleScrollIdleReset();
  };

  const handleMomentumScrollBegin = () => {
    if (dragEndResetTimerRef.current) {
      clearTimeout(dragEndResetTimerRef.current);
      dragEndResetTimerRef.current = null;
    }
  };

  const handleMomentumScrollEnd = () => {
    if (!isDraggingRef.current) {
      if (dragEndResetTimerRef.current) {
        clearTimeout(dragEndResetTimerRef.current);
        dragEndResetTimerRef.current = null;
      }
      snapUpcomingScrollIfNeeded();
    }
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    lastScrollYRef.current = y;
    maybeExpandHomeDoneList(event.nativeEvent.contentSize.height, y);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style="light" />
      <AuthBrandTopBar
        testID="home-fixed-header"
        paddingBottom={6}
        titleContent={
          <View style={styles.brandTitleStack}>
            <Animated.View style={expandedBrandTextStyle}>
              <Text numberOfLines={1} style={[Typography.title14, { color: colors.onPrimary }]}>
                HitDad
              </Text>
              <Text
                numberOfLines={1}
                style={[Typography.headerSub11, { color: colors.onPrimaryMuted }]}>
                CSE FC HCMUT
              </Text>
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[styles.collapsedBrandLayer, collapsedBrandTextStyle]}>
              <Text numberOfLines={1} style={[Typography.title14, { color: colors.onPrimary }]}>
                Lịch đá
              </Text>
              <Text
                numberOfLines={1}
                style={[Typography.headerSub11, { color: colors.onPrimaryMuted }]}>
                HitDad · CSE FC HCMUT
              </Text>
            </Animated.View>
          </View>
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

      <View style={styles.scrollArea}>
        <View
          pointerEvents="none"
          style={[styles.scrollTopBackdrop, { backgroundColor: colors.primaryFill }]}
        />
        <Animated.ScrollView
          ref={scrollRef}
          style={styles.flex}
          overScrollMode="never"
          decelerationRate={isUpcomingTab ? 'fast' : 'normal'}
          snapToOffsets={upcomingSnapOffsets}
          snapToStart
          snapToEnd={false}
          onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
          onContentSizeChange={(_, nextContentHeight) => {
            contentHeightRef.current = nextContentHeight;
            setContentHeight((prev) =>
              Math.abs(prev - nextContentHeight) > 1 ? nextContentHeight : prev,
            );
            maybeExpandHomeDoneList(nextContentHeight, lastScrollYRef.current);
          }}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollBegin={handleMomentumScrollBegin}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        onScroll={handleScroll}
        stickyHeaderIndices={[1]}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void fetchDashboard(true)}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.scrollContent}>
        <View
          style={[styles.heroTitleBand, { backgroundColor: colors.primaryFill }]}
          onLayout={(event) => setHeroHeight(event.nativeEvent.layout.height)}>
          <View style={styles.heroTitleInner}>
            <Text accessibilityRole="header" style={[Typography.screenTitle, { color: colors.onPrimary }]}>
              Lịch đá
            </Text>
          </View>
        </View>

        <View
          testID="home-sticky-tabs"
          style={[styles.stickyTabs, { backgroundColor: colors.primaryFill }]}>
          <View style={styles.segmentedRow}>
            <View style={styles.segmentTabs}>
              <Pressable
                testID="home-tab-upcoming"
                accessibilityRole="tab"
                accessibilityState={{ selected: isUpcomingTab }}
                accessibilityLabel="Sắp tới"
                onPress={() => handleSelectTab('upcoming')}
                style={({ pressed }) => [
                  styles.segmentPill,
                  {
                    backgroundColor: isUpcomingTab ? Palette.white : colors.onPrimaryOverlaySoft,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    isUpcomingTab ? Typography.metaStrong13 : Typography.tab13,
                    { color: isUpcomingTab ? Palette.blue : colors.onPrimary },
                  ]}>
                  Sắp tới
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    Typography.chip12,
                    styles.segmentCount,
                    {
                      color: isUpcomingTab ? Palette.blue : colors.onPrimary,
                    },
                  ]}>
                  {upcomingSessions.length}
                </Text>
              </Pressable>

              <Pressable
                testID="home-tab-done"
                accessibilityRole="tab"
                accessibilityState={{ selected: !isUpcomingTab }}
                accessibilityLabel="Đã đá"
                onPress={() => handleSelectTab('done')}
                style={({ pressed }) => [
                  styles.segmentPill,
                  {
                    backgroundColor: !isUpcomingTab ? Palette.white : colors.onPrimaryOverlaySoft,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    !isUpcomingTab ? Typography.metaStrong13 : Typography.tab13,
                    { color: !isUpcomingTab ? Palette.blue : colors.onPrimary },
                  ]}>
                  Đã đá
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    Typography.chip12,
                    styles.segmentCount,
                    { color: !isUpcomingTab ? Palette.blue : colors.onPrimary },
                  ]}>
                  {pastSessions.length}
                </Text>
              </Pressable>
            </View>

            {isAdmin ? (
              <FeedbackPressable
                testID="home-create-match"
                onPress={() => router.push('/matches/create')}
                accessibilityRole="button"
                accessibilityLabel="Tạo trận đấu mới"
                style={[
                  styles.createMiniBtn,
                  { backgroundColor: Palette.white, borderColor: colors.border },
                ]}>
                <Ionicons name="add" size={16} color={Palette.blue} />
                <Text
                  numberOfLines={1}
                  style={[Typography.metaStrong13, { color: Palette.blue }]}>
                  Tạo trận
                </Text>
              </FeedbackPressable>
            ) : null}
          </View>
        </View>

        {isUpcomingTab ? (
          <View
            pointerEvents="none"
            style={[styles.upcomingBackdrop, { backgroundColor: colors.primaryFill }]}
          />
        ) : null}

        <View style={styles.body}>
          {isGuest ? (
            <View
              testID="home-guest-banner"
              style={[
                styles.guestBanner,
                { backgroundColor: colors.primarySurface, borderColor: colors.border },
              ]}>
              <Ionicons
                name={isPendingApproval ? 'time-outline' : 'eye-outline'}
                size={18}
                color={colors.primary}
              />
              <Text
                numberOfLines={2}
                style={[Typography.small12, styles.guestBannerText, { color: colors.text }]}>
                {isPendingApproval
                  ? 'Chế độ Khách · Tài khoản đang chờ Admin duyệt'
                  : 'Bạn đang xem ở chế độ Khách (chỉ xem)'}
              </Text>
              <Pressable
                onPress={() => {
                  if (isPendingApproval) {
                    router.navigate('/(tabs)/profile');
                  } else {
                    router.push('/(auth)/login');
                  }
                }}
                hitSlop={6}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.guestBannerBtn,
                  { backgroundColor: colors.primaryFill },
                  pressed && styles.pressed,
                ]}>
                <Text numberOfLines={1} style={[Typography.chip12, { color: colors.onPrimary }]}>
                  {isPendingApproval ? 'Kiểm tra' : 'Đăng nhập'}
                </Text>
              </Pressable>
            </View>
          ) : null}
          {isUpcomingTab ? (
            <>
              <View style={styles.upcomingSlot}>
              {loading ? (
                <View
                  testID="home-loading-upcoming"
                  style={[
                    styles.slotCard,
                    Elevation.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                    Đang tải lịch đá...
                  </Text>
                </View>
              ) : upcomingLoadError ? (
                <View
                  testID="home-error-upcoming"
                  style={[
                    styles.slotCard,
                    Elevation.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Ionicons name="cloud-offline-outline" size={32} color={colors.danger} />
                  <Text style={[Typography.section15, { color: colors.text }]}>
                    Chưa tải được lịch đá
                  </Text>
                  <Text
                    style={[Typography.small12, styles.emptyDesc, { color: colors.textSecondary }]}>
                    Kiểm tra kết nối mạng và thử tải lại danh sách trận đấu.
                  </Text>
                  <View style={styles.emptyActions}>
                    <AuthButton label="Thử lại" onPress={() => void fetchDashboard(false)} />
                  </View>
                </View>
              ) : (
                <>
                  <Animated.View
                    testID="home-upcoming-feature-slot"
                    style={upcomingCardMotion}
                    onLayout={(event) => setUpcomingCardHeight(event.nativeEvent.layout.height)}>
                    {featuredSession ? (
                      <FeaturedMatchCard
                        session={featuredSession}
                        currentUserId={isClubMember ? user?.id : undefined}
                        quickJoining={quickJoiningId === featuredSession.id}
                        cancellingJoin={cancellingJoinId === featuredSession.id}
                        onPress={() =>
                          router.push({
                            pathname: '/matches/[id]',
                            params: { id: featuredSession.id },
                          })
                        }
                        onQuickJoin={
                          isClubMember
                            ? () => {
                                void handleQuickJoin(featuredSession);
                              }
                            : undefined
                        }
                        onCancelJoin={
                          isClubMember
                            ? () => {
                                void handleCancelJoin(featuredSession);
                              }
                            : undefined
                        }
                      />
                    ) : (
                      <EmptyFeaturedMatchCard isAdmin={isAdmin} />
                    )}
                  </Animated.View>

                  {otherUpcoming.length > 0 ? (
                    <View style={styles.sectionBlock}>
                      <View style={styles.sectionHeader}>
                        <Text style={[Typography.section15, styles.sectionTitle, { color: colors.text }]}>
                          Tiếp theo
                        </Text>
                        <Text
                          style={[
                            Typography.small12,
                            styles.sectionCount,
                            { color: colors.textSecondary },
                          ]}>
                          {otherUpcoming.length} trận
                        </Text>
                      </View>
                      <View style={styles.listGap}>
                        {otherUpcoming.map((item) => (
                          <MatchRowCard
                            key={item.id}
                            session={item}
                            variant="upcoming"
                            currentUserId={isClubMember ? user?.id : undefined}
                            onPress={() =>
                              router.push({ pathname: '/matches/[id]', params: { id: item.id } })
                            }
                          />
                        ))}
                      </View>
                    </View>
                  ) : null}
                </>
              )}
              </View>

              {!loading && !(loadFailed && sessions.length === 0) && recentPastSessions.length > 0 ? (
                <View testID="home-recent-done-section" style={styles.sectionBlock}>
                  <View style={styles.sectionHeader}>
                    <Text style={[Typography.section15, styles.sectionTitle, { color: colors.text }]}>
                      Đã đá
                    </Text>
                    <Text
                      style={[
                        Typography.small12,
                        styles.sectionCount,
                        { color: colors.textSecondary },
                      ]}>
                      {pastSessions.length} trận
                    </Text>
                  </View>
                  <View style={styles.listGap}>
                    {recentPastSessions.map((item) => (
                      <View key={item.id} testID={`home-done-item-${item.id}`}>
                        <MatchRowCard
                          session={item}
                          variant="done"
                          currentUserId={isClubMember ? user?.id : undefined}
                          onPress={() => handlePressMatch(item.id)}
                        />
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </>
          ) : loading ? (
            <View testID="home-loading-done" style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : loadFailed && sessions.length === 0 ? (
            <View
              testID="home-error-done"
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Ionicons name="cloud-offline-outline" size={32} color={colors.danger} />
              <Text style={[Typography.section15, { color: colors.text }]}>
                Chưa tải được lịch sử trận đấu
              </Text>
              <Text
                style={[Typography.small12, styles.emptyDesc, { color: colors.textSecondary }]}>
                Kiểm tra kết nối mạng và thử tải lại dữ liệu.
              </Text>
              <View style={styles.emptyActions}>
                <AuthButton label="Thử lại" onPress={() => void fetchDashboard(false)} />
              </View>
            </View>
          ) : (
            <View style={styles.doneWrapper}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}>
                {(
                  [
                    { key: 'all', label: `Tất cả · ${pastSessions.length}` },
                    { key: 'completed', label: `Hoàn thành · ${completedCount}` },
                    { key: 'cancelled', label: `Đã huỷ · ${cancelledCount}` },
                  ] as const
                ).map((chip) => {
                  const selected = doneFilter === chip.key;
                  return (
                    <Pressable
                      key={chip.key}
                      onPress={() => handleSelectDoneFilter(chip.key)}
                      style={({ pressed }) => [
                        styles.filterChip,
                        {
                          backgroundColor: selected ? colors.primaryFill : colors.surface,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          Typography.chip12,
                          { color: selected ? colors.onPrimary : colors.textSecondary },
                        ]}>
                        {chip.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {groupedPastSections.length === 0 ? (
                <View
                  testID="home-empty-done"
                  style={[
                    styles.emptyCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Ionicons
                    name="football-outline"
                    size={32}
                    color={colors.textSecondary}
                  />
                  <Text style={[Typography.section15, { color: colors.text }]}>
                    {pastSessions.length === 0
                      ? 'Chưa có trận đã đá'
                      : doneFilter === 'cancelled'
                        ? 'Chưa có trận đã huỷ'
                        : 'Chưa có trận hoàn thành'}
                  </Text>
                  <Text
                    style={[Typography.small12, styles.emptyDesc, { color: colors.textSecondary }]}>
                    {pastSessions.length === 0
                      ? 'Các trận đấu đã hoàn thành hoặc đã huỷ sẽ hiển thị tại đây.'
                      : 'Chọn bộ lọc Tất cả để xem toàn bộ lịch sử trận đấu.'}
                  </Text>
                  {pastSessions.length === 0 && upcomingSessions.length > 0 ? (
                    <View style={styles.emptyActions}>
                      <AuthButton
                        label="Xem trận sắp tới"
                        variant="secondary"
                        onPress={() => handleSelectTab('upcoming')}
                      />
                    </View>
                  ) : pastSessions.length > 0 ? (
                    <View style={styles.emptyActions}>
                      <AuthButton
                        label="Xem tất cả"
                        variant="secondary"
                        onPress={() => handleSelectDoneFilter('all')}
                      />
                    </View>
                  ) : null}
                </View>
              ) : (
                groupedPastSections.map((group) => (
                  <View key={group.key} style={styles.sectionBlock}>
                    <View style={styles.sectionHeader}>
                      <Text style={[Typography.section15, styles.sectionTitle, { color: colors.text }]}>
                        {group.title}
                      </Text>
                      <Text
                        style={[
                          Typography.small12,
                          styles.sectionCount,
                          { color: colors.textSecondary },
                        ]}>
                        {group.items.length} trận
                      </Text>
                    </View>
                    <View style={styles.listGap}>
                      {group.items.map((item) => (
                        <View key={item.id} testID={`home-done-item-${item.id}`}>
                          <MatchRowCard
                            session={item}
                            variant="done"
                            currentUserId={isClubMember ? user?.id : undefined}
                            onPress={() => handlePressMatch(item.id)}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </View>
        </Animated.ScrollView>
      </View>

      <View pointerEvents="box-none" style={styles.toastHost} collapsable={false}>
        {quickJoinToast ? (
          <Animated.View
            testID="home-quick-join-toast"
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            entering={reduceMotion ? TOAST_FADE_IN : TOAST_ENTER}
            exiting={reduceMotion ? TOAST_FADE_OUT : TOAST_EXIT}
            style={[
              styles.quickJoinToast,
              Elevation.card,
              {
                backgroundColor: colorScheme === 'dark' ? '#162956' : Palette.navy,
                borderColor: colorScheme === 'dark' ? colors.border : Palette.navy,
              },
            ]}>
            <Text
              numberOfLines={2}
              style={[Typography.metaStrong13, styles.quickJoinToastMessage, { color: Palette.white }]}>
              {quickJoinToast.message}
            </Text>
            <FeedbackPressable
              testID="home-quick-join-toast-undo"
              onPress={handleUndoQuickJoin}
              hitSlop={8}
              accessibilityRole="button">
              <Text style={[Typography.metaStrong13, { color: Palette.blueLight }]}>Hoàn tác</Text>
            </FeedbackPressable>
          </Animated.View>
        ) : null}
      </View>

      <AlertPopupModal
        testID="home-alert-popup"
        visible={Boolean(alertState)}
        variant={alertState?.variant ?? 'error'}
        title={alertState?.title ?? 'Có lỗi xảy ra'}
        message={alertState?.message}
        busy={alertBusy}
        onClose={() => {
          if (!alertBusy) setAlertState(null);
        }}
        onRetry={alertState?.retryKind ? handleRetryAlert : undefined}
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
  scrollArea: {
    flex: 1,
    position: 'relative',
  },
  scrollTopBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 40,
  },
  scrollContent: {
    paddingBottom: Spacing.xl,
  },
  brandTitleStack: {
    position: 'relative',
  },
  collapsedBrandLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
  },
  heroTitleBand: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 12,
    paddingBottom: 10,
  },
  heroTitleInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  stickyTabs: {
    paddingHorizontal: Spacing.screen,
    paddingTop: Spacing.sm + 1,
    paddingBottom: Spacing.sm,
    marginTop: -1,
  },
  createMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
  },
  segmentedRow: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  segmentTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 6,
  },
  segmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  segmentCount: {
    opacity: 0.72,
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    width: '100%',
    maxWidth: MaxContentWidth + Spacing.lg * 2,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  guestBanner: {
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  guestBannerText: {
    flex: 1,
    minWidth: 0,
  },
  guestBannerBtn: {
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexShrink: 0,
  },
  upcomingSlot: {
    gap: Spacing.lg,
  },
  upcomingBackdrop: {
    height: Spacing.lg + Spacing.screen,
    marginBottom: -(Spacing.lg + Spacing.screen),
  },
  slotCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.hairline,
    padding: Spacing.xl,
    minHeight: 168,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: Spacing.sm,
  },
  sectionTitle: {
    flex: 1,
  },
  sectionCount: {
    flexShrink: 0,
  },
  listGap: {
    gap: 10,
  },
  doneWrapper: {
    gap: Spacing.lg,
  },
  filterRow: {
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: BorderWidth.default,
  },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyDesc: {
    textAlign: 'center',
  },
  emptyActions: {
    alignSelf: 'stretch',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  toastHost: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: 12,
    alignItems: 'center',
    zIndex: 20,
  },
  quickJoinToast: {
    width: '100%',
    maxWidth: MaxContentWidth,
    minHeight: 46,
    borderRadius: Radius.card,
    borderWidth: BorderWidth.hairline,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  quickJoinToastMessage: {
    flex: 1,
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
