import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AuthButton } from '@/components/auth';
import { PersonLabel } from '@/components/ui/person-label';
import {
  BorderWidth,
  Radius,
  Spacing,
  TeamColors,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SessionDetail, TeamSuggestionsResponse } from '@/types';

export type TeamSuggestionsStatus = 'idle' | 'loading' | 'ready' | 'error';

export type TeamControls = {
  counts?: TeamSuggestionsResponse['suggestions']['available'];
  selectedCount?: number;
  onSelectCount?: (count: number) => void;
  suggestionsStatus?: TeamSuggestionsStatus;
  suggestionsError?: string;
  onRetrySuggestions?: () => void;
  useAttendedOnly?: boolean;
  onAttendedOnlyChange?: (value: boolean) => void;
  goalkeepers?: readonly { userId: string; displayName: string; selected: boolean }[];
  onGoalkeeperChange?: (userId: string, selected: boolean) => void;
  onGenerate?: () => void;
  onPublish?: () => void;
  onClear?: () => void;
  busy?: boolean;
  error?: string;
};

type NormalizedTeamPlayer = {
  id?: string;
  name: string;
  avatar: string | null;
  tier: string | null;
  goalkeeper: boolean;
  shared: boolean;
  rotating: boolean;
  sharedFrom?: string;
};

type NormalizedTeam = {
  key: string;
  colorIndex: number;
  name: string;
  goalkeeper: NormalizedTeamPlayer | null;
  players: NormalizedTeamPlayer[];
  ownTeam: boolean;
  total?: number;
  average?: number;
};

function objectValue(value: unknown) {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function normalizePlayer(
  value: unknown,
  source: 'goalkeeper' | 'player' | 'reserve',
  hasAssignedGoalkeeper = false,
): NormalizedTeamPlayer | null {
  const player = objectValue(value);
  if (!player || typeof player.displayName !== 'string') return null;

  const role = typeof player.role === 'string' ? player.role : undefined;
  const isGoalkeeper =
    source === 'goalkeeper'
      ? role !== 'FIELD'
      : source === 'player'
        ? role === 'FIELD'
          ? false
          : role === 'GK' || (!hasAssignedGoalkeeper && player.isGoalkeeper === true && role === undefined)
        : false;

  return {
    id: typeof player.userId === 'string' ? player.userId : undefined,
    name: player.displayName,
    avatar: typeof player.avatar === 'string' ? player.avatar : null,
    tier: typeof player.tier === 'string' ? player.tier : null,
    goalkeeper: isGoalkeeper,
    shared: player.isShared === true,
    rotating: player.isRotating === true,
    sharedFrom:
      typeof player.sharedFrom === 'string' && player.sharedFrom.trim().length > 0
        ? player.sharedFrom.trim()
        : undefined,
  };
}

function formatGoalkeeperDetail(player: NormalizedTeamPlayer): string | undefined {
  if (!player.goalkeeper) return undefined;
  if (player.rotating && player.shared) {
    return player.sharedFrom
      ? `Thủ môn luân phiên · dùng chung (${player.sharedFrom})`
      : 'Thủ môn luân phiên · dùng chung';
  }
  if (player.shared) {
    return player.sharedFrom
      ? `Thủ môn dùng chung · ${player.sharedFrom}`
      : 'Thủ môn dùng chung';
  }
  if (player.rotating) {
    return 'Thủ môn luân phiên';
  }
  return undefined;
}

export function MatchTeamsSection({
  published,
  draft,
  currentUserId,
  admin,
  isCompleted = false,
  showWaitingCard = true,
  declinedCount = 0,
  lateCancelCount = 0,
  onPressLeaveSummary,
  controls,
}: {
  published: SessionDetail['teams'];
  draft?: SessionDetail['teams'];
  currentUserId?: string;
  admin: boolean;
  isCompleted?: boolean;
  showWaitingCard?: boolean;
  declinedCount?: number;
  lateCancelCount?: number;
  onPressLeaveSummary?: () => void;
  controls?: TeamControls;
}) {
  const colors = useTheme();
  const visibleDraft = admin ? draft : null;
  const lineup = objectValue(visibleDraft ?? published);
  const rawTeams: unknown[] = useMemo(
    () => (Array.isArray(lineup?.teams) ? lineup.teams : []),
    [lineup],
  );
  const rawReserves: unknown[] = useMemo(
    () => (Array.isArray(lineup?.reserves) ? lineup.reserves : []),
    [lineup],
  );

  const normalizedTeams = useMemo<NormalizedTeam[]>(() => {
    const result: NormalizedTeam[] = [];
    rawTeams.forEach((value, index) => {
      const team = objectValue(value);
      if (!team) return;
      const goalkeeper = normalizePlayer(team.goalkeeper, 'goalkeeper', Boolean(team.goalkeeper));
      const fieldPlayersRaw: unknown[] = Array.isArray(team.players) ? team.players : [];
      const fieldPlayers = fieldPlayersRaw.flatMap((entry) => {
        const player = normalizePlayer(entry, 'player', Boolean(goalkeeper));
        return player && (!goalkeeper?.id || player.id !== goalkeeper.id) ? [player] : [];
      });
      const players = [...(goalkeeper ? [goalkeeper] : []), ...fieldPlayers];
      const ownTeam = Boolean(
        currentUserId && players.some((player) => player.id === currentUserId && !player.shared),
      );
      const rawTeamNumber =
        typeof team.teamNumber === 'number' && Number.isFinite(team.teamNumber) && team.teamNumber > 0
          ? team.teamNumber
          : index + 1;
      const total =
        typeof team.totalTierScore === 'number'
          ? team.totalTierScore
          : typeof team.totalScore === 'number'
            ? team.totalScore
            : undefined;
      const average =
        typeof team.averageTierScore === 'number'
          ? team.averageTierScore
          : typeof team.averageScore === 'number'
            ? team.averageScore
            : undefined;

      result.push({
        key: typeof team.id === 'string' && team.id ? team.id : `team-${rawTeamNumber}-${index}`,
        colorIndex: rawTeamNumber - 1,
        name: typeof team.name === 'string' && team.name.trim() ? team.name : `Team ${rawTeamNumber}`,
        goalkeeper,
        players,
        ownTeam,
        total,
        average,
      });
    });
    return result;
  }, [rawTeams, currentUserId]);

  const reserves = useMemo(
    () =>
      rawReserves
        .map((value, originalIndex) => ({
          player: normalizePlayer(value, 'reserve'),
          reserveOrder: objectValue(value)?.reserveOrder,
          originalIndex,
        }))
        .filter(
          (
            entry,
          ): entry is { player: NormalizedTeamPlayer; reserveOrder: unknown; originalIndex: number } =>
            Boolean(entry.player),
        )
        .sort((a, b) => {
          const aOrder =
            typeof a.reserveOrder === 'number' && Number.isFinite(a.reserveOrder)
              ? a.reserveOrder
              : null;
          const bOrder =
            typeof b.reserveOrder === 'number' && Number.isFinite(b.reserveOrder)
              ? b.reserveOrder
              : null;
          if (aOrder !== null && bOrder !== null) return aOrder - bOrder;
          if (aOrder !== null) return -1;
          if (bOrder !== null) return 1;
          return a.originalIndex - b.originalIndex;
        }),
    [rawReserves],
  );

  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({});

  const toggleTeam = (teamKey: string, currentExpanded: boolean) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [teamKey]: !currentExpanded,
    }));
  };

  const ownTeam = !visibleDraft ? normalizedTeams.find((team) => team.ownTeam) : undefined;
  const otherTeams = ownTeam
    ? normalizedTeams.filter((team) => team.key !== ownTeam.key)
    : normalizedTeams;
  const totalActivePlayers = normalizedTeams.reduce((acc, team) => acc + team.players.length, 0);

  const isTeamExpanded = (team: NormalizedTeam, indexInList: number, isOwnSection: boolean) => {
    const overrideKey = `${visibleDraft ? 'draft' : 'pub'}:${team.key}`;
    if (Object.hasOwn(expandedOverrides, overrideKey)) {
      return expandedOverrides[overrideKey];
    }
    if (isCompleted) return false;
    if (isOwnSection) return true;
    if (!ownTeam && indexInList === 0) return true;
    return false;
  };

  const renderTeamCard = (team: NormalizedTeam, indexInList: number, isOwnSection: boolean) => {
    const expanded = isTeamExpanded(team, indexInList, isOwnSection);
    const overrideKey = `${visibleDraft ? 'draft' : 'pub'}:${team.key}`;
    const dotColor = TeamColors[Math.abs(team.colorIndex) % TeamColors.length];
    const hasOwnHighlight = Boolean(visibleDraft ? expanded : team.ownTeam);
    const metricsText = [
      `${team.players.length} người`,
      typeof team.total === 'number' ? `${team.total} điểm` : null,
      typeof team.total !== 'number' && typeof team.average === 'number' ? `TB ${team.average}` : null,
    ]
      .filter(Boolean)
      .join(', ');

    return (
      <View
        key={team.key}
        style={[
          styles.teamCard,
          {
            backgroundColor: colors.surface,
            borderColor: hasOwnHighlight ? colors.primary : colors.border,
            borderWidth: hasOwnHighlight ? BorderWidth.active : BorderWidth.default,
          },
        ]}>
        <Pressable
          onPress={() => toggleTeam(overrideKey, expanded)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={({ pressed }) => [styles.teamHeader, pressed && styles.pressed]}>
          <View style={[styles.teamDot, { backgroundColor: dotColor }]} />
          <Text style={[Typography.teamTitle, { color: colors.text }]}>
            {team.name}
          </Text>
          {!visibleDraft && team.ownTeam ? (
            <View style={[styles.ownTeamPill, { backgroundColor: colors.primaryFill }]}>
              <Text style={[Typography.caption11, { color: colors.onPrimary }]}>
                Đội của bạn
              </Text>
            </View>
          ) : null}
          <View style={styles.spacer} />
          <Text style={[Typography.small12, { color: colors.textSecondary }]}>
            {metricsText}
          </Text>
          <Ionicons
            name={expanded ? 'chevron-down' : 'chevron-forward'}
            size={18}
            color={colors.textSecondary}
          />
        </Pressable>

        {expanded
          ? team.players.map((player, playerIndex) => (
              <View
                key={`${player.id ?? 'p'}-${playerIndex}`}
                style={[styles.playerDivider, { borderTopColor: colors.surfaceMuted }]}>
                <PersonLabel
                  variant="player"
                  name={player.name}
                  avatar={player.avatar}
                  tier={player.tier}
                  isMe={Boolean(player.id && player.id === currentUserId)}
                  isGoalkeeper={player.goalkeeper}
                  goalkeeperLabel="Thủ môn"
                  detail={formatGoalkeeperDetail(player)}
                />
              </View>
            ))
          : null}
      </View>
    );
  };

  const suggestionsStatus: TeamSuggestionsStatus =
    controls?.suggestionsStatus ??
    (controls?.counts?.length ? 'ready' : controls?.suggestionsError || controls?.error ? 'error' : 'idle');
  const hasCounts = Boolean(controls?.counts && controls.counts.length > 0);
  const isSuggestionsLoading = suggestionsStatus === 'loading';
  const isSuggestionsError = suggestionsStatus === 'error';
  const isSuggestionsReady = suggestionsStatus === 'ready' && hasCounts;
  const canSelectCount = isSuggestionsReady && Boolean(controls?.onSelectCount) && !controls?.busy;
  const canGenerate =
    isSuggestionsReady &&
    controls?.selectedCount !== undefined &&
    Boolean(controls?.counts?.includes(controls.selectedCount)) &&
    Boolean(controls?.onGenerate) &&
    !controls?.busy;

  const reservesLine = reserves
    .map((entry, index) => {
      const position =
        typeof entry.reserveOrder === 'number' && Number.isFinite(entry.reserveOrder)
          ? entry.reserveOrder
          : index + 1;
      const isMe = Boolean(entry.player.id && entry.player.id === currentUserId);
      return `#${position} ${entry.player.name}${isMe ? ' (Bạn)' : ''}`;
    })
    .join(', ');

  return (
    <View style={styles.section}>
      {/* 02e Waiting state when no teams exist yet */}
      {normalizedTeams.length === 0 && showWaitingCard ? (
        <View
          style={[
            styles.waitingCard,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <View style={[styles.waitingIconCircle, { backgroundColor: colors.primarySurface }]}>
            <Ionicons name="time-outline" size={24} color={colors.primary} />
          </View>
          <Text style={[Typography.section15, styles.centeredText, { color: colors.text }]}>
            Đang chờ chia đội
          </Text>
          <Text
            style={[Typography.small12, styles.centeredText, { color: colors.textSecondary }]}>
            {lineup
              ? 'Chưa có chi tiết cầu thủ để hiển thị.'
              : 'Admin sẽ công bố đội hình trước giờ đá. Bạn sẽ nhận thông báo khi có đội.'}
          </Text>
        </View>
      ) : null}

      {/* 02f Draft notice + optional absence/leave summary */}
      {visibleDraft ? (
        <>
          <View style={[styles.draftNotice, { backgroundColor: colors.primarySurface }]}>
            <Ionicons name="shield-outline" size={24} color={colors.primary} />
            <Text style={[Typography.small12, styles.draftNoticeText, { color: colors.text }]}>
              Bản nháp. Thành viên chỉ thấy &quot;Đang chờ chia đội&quot; đến khi bạn công bố.
            </Text>
          </View>

          {declinedCount > 0 || lateCancelCount > 0 ? (
            <Pressable
              onPress={onPressLeaveSummary}
              disabled={!onPressLeaveSummary}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.leaveSummaryCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && Boolean(onPressLeaveSummary) && styles.pressed,
              ]}>
              <View style={[styles.leaveIconTile, { backgroundColor: colors.primarySurface }]}>
                <Ionicons name="people-outline" size={22} color={colors.primary} />
              </View>
              <View style={styles.leaveTextCol}>
                <Text style={[Typography.title14, { color: colors.text }]}>
                  Thông tin xin nghỉ
                </Text>
                <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                  {lateCancelCount > 0
                    ? `${declinedCount} người báo nghỉ · ${lateCancelCount} báo sát giờ`
                    : `${declinedCount} người báo không tham gia`}
                </Text>
              </View>
              {onPressLeaveSummary ? (
                <Ionicons name="chevron-forward" size={20} color={colors.primary} />
              ) : null}
            </Pressable>
          ) : null}
        </>
      ) : null}

      {/* Teams list: 02f Draft vs 02f-1/02g/02h Published */}
      {normalizedTeams.length > 0 ? (
        visibleDraft ? (
          <View style={styles.groupBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[Typography.section15, { color: colors.text }]}>
                Đội hình (bản nháp)
              </Text>
              <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                {`${normalizedTeams.length} đội, ${totalActivePlayers} người`}
              </Text>
            </View>
            {normalizedTeams.map((team, index) => renderTeamCard(team, index, false))}
          </View>
        ) : ownTeam ? (
          <>
            <View style={styles.groupBlock}>
              <View style={styles.sectionHeader}>
                <Text style={[Typography.section15, { color: colors.text }]}>
                  {isCompleted ? 'Đội hình buổi này' : 'Đội của bạn'}
                </Text>
                {ownTeam.goalkeeper ? (
                  <Text
                    numberOfLines={1}
                    style={[Typography.small12, styles.gkHeaderLabel, { color: colors.textSecondary }]}>
                    {`Thủ môn: ${ownTeam.goalkeeper.name}`}
                  </Text>
                ) : null}
              </View>
              {renderTeamCard(ownTeam, 0, true)}
            </View>

            {otherTeams.length > 0 ? (
              <View style={styles.groupBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={[Typography.section15, { color: colors.text }]}>
                    Các đội khác
                  </Text>
                  <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                    Bấm để xem đội hình
                  </Text>
                </View>
                {otherTeams.map((team, index) => renderTeamCard(team, index, false))}
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.groupBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[Typography.section15, { color: colors.text }]}>
                {isCompleted ? 'Đội hình buổi này' : 'Đội hình đã công bố'}
              </Text>
              <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                {`${normalizedTeams.length} đội, ${totalActivePlayers} người`}
              </Text>
            </View>
            {normalizedTeams.map((team, index) => renderTeamCard(team, index, false))}
          </View>
        )
      ) : null}

      {/* Dashed Dự bị (Bench) row */}
      {reserves.length > 0 ? (
        <View style={[styles.benchRow, { borderColor: colors.border }]}>
          <Text style={[Typography.metaStrong13, styles.benchLabel, { color: colors.text }]}>
            Dự bị
          </Text>
          <Text style={[Typography.meta13, styles.benchPlayers, { color: colors.textSecondary }]}>
            {reservesLine}
          </Text>
        </View>
      ) : null}

      {/* Admin Team Balance Controls */}
      {admin ? (
        <View
          style={[
            styles.adminCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[Typography.section15, { color: colors.text }]}>Chia đội</Text>
          {isSuggestionsLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                Đang tải gợi ý số đội...
              </Text>
            </View>
          ) : isSuggestionsError ? (
            <>
              <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                Chưa thể tải gợi ý số đội cho lựa chọn hiện tại.
              </Text>
              {controls?.onRetrySuggestions ? (
                <AuthButton
                  label="Tải lại gợi ý"
                  variant="secondary"
                  onPress={controls.onRetrySuggestions}
                  disabled={controls.busy}
                />
              ) : null}
            </>
          ) : isSuggestionsReady ? (
            <View style={styles.options}>
              {controls?.counts?.map((count) => {
                const selected = controls.selectedCount === count;
                return (
                  <Pressable
                    key={count}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: !canSelectCount }}
                    disabled={!canSelectCount}
                    onPress={() => controls.onSelectCount?.(count)}
                    style={({ pressed }) => [
                      styles.optionChip,
                      {
                        backgroundColor: selected ? colors.primaryFill : colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && canSelectCount && styles.pressed,
                    ]}>
                    <Text
                      style={[
                        Typography.chip12,
                        { color: selected ? colors.onPrimary : colors.textSecondary },
                      ]}>
                      {count} đội
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : suggestionsStatus === 'ready' ? (
            <Text style={[Typography.small12, { color: colors.textSecondary }]}>
              Chưa có gợi ý số đội phù hợp cho lựa chọn hiện tại.
            </Text>
          ) : controls?.onRetrySuggestions ? (
            <AuthButton
              label="Tải lại gợi ý"
              variant="secondary"
              onPress={controls.onRetrySuggestions}
              disabled={controls.busy}
            />
          ) : null}

          {controls?.onAttendedOnlyChange ? (
            <View style={styles.switchRow}>
              <Text style={[Typography.body14, styles.grow, { color: colors.text }]}>
                Chỉ chia người đã điểm danh
              </Text>
              <Switch
                accessibilityLabel="Chỉ chia người đã điểm danh"
                value={Boolean(controls.useAttendedOnly)}
                onValueChange={controls.onAttendedOnlyChange}
                disabled={controls.busy}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
          ) : null}

          {controls?.goalkeepers?.length && controls.onGoalkeeperChange ? (
            <View style={styles.gkGroup}>
              <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                Điều chỉnh thủ môn
              </Text>
              {controls.goalkeepers.map((player) => (
                <View key={player.userId} style={styles.switchRow}>
                  <Text style={[Typography.body14, styles.grow, { color: colors.text }]}>
                    {player.displayName}
                  </Text>
                  <Switch
                    accessibilityLabel={`Thủ môn: ${player.displayName}`}
                    value={player.selected}
                    disabled={controls.busy}
                    onValueChange={(selected) => controls.onGoalkeeperChange?.(player.userId, selected)}
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>
              ))}
            </View>
          ) : null}

          <AuthButton
            label="Tạo bản nháp"
            onPress={() => controls?.onGenerate?.()}
            disabled={!canGenerate}
            loading={controls?.busy}
          />
          {visibleDraft && controls?.onPublish ? (
            <AuthButton
              label="Công bố đội hình"
              onPress={controls.onPublish}
              disabled={controls.busy}
            />
          ) : null}
          {published && controls?.onClear ? (
            <AuthButton
              label="Hủy đội hình đã lưu"
              variant="secondary"
              onPress={controls.onClear}
              disabled={controls.busy}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.md,
  },
  waitingCard: {
    borderRadius: Radius.lg,
    borderWidth: BorderWidth.hairline,
    borderStyle: 'dashed',
    paddingHorizontal: Spacing.xl,
    paddingVertical: 28,
    gap: 10,
    alignItems: 'center',
  },
  waitingIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
  draftNotice: {
    borderRadius: Radius.md + 2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  draftNoticeText: {
    flex: 1,
  },
  leaveSummaryCard: {
    borderRadius: Radius.card,
    borderWidth: BorderWidth.hairline,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  leaveIconTile: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  leaveTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  groupBlock: {
    gap: Spacing.md,
  },
  sectionHeader: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  gkHeaderLabel: {
    flexShrink: 1,
    textAlign: 'right',
  },
  teamCard: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  teamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: Spacing.sm,
  },
  teamDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  ownTeamPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  spacer: {
    flex: 1,
  },
  playerDivider: {
    borderTopWidth: BorderWidth.hairline,
  },
  benchRow: {
    borderRadius: Radius.card,
    borderWidth: BorderWidth.default,
    borderStyle: 'dashed',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  benchLabel: {
    flexShrink: 0,
  },
  benchPlayers: {
    flex: 1,
    minWidth: 0,
  },
  adminCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  optionChip: {
    borderWidth: BorderWidth.default,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  grow: {
    flex: 1,
  },
  gkGroup: {
    gap: Spacing.sm,
  },
  pressed: {
    opacity: 0.78,
  },
});
