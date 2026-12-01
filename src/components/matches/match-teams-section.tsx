import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AuthAlert, AuthButton } from '@/components/auth';
import { PersonLabel } from '@/components/ui/person-label';
import { BorderWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SessionDetail, TeamSuggestionsResponse } from '@/types';

type TeamControls = {
  counts?: TeamSuggestionsResponse['suggestions']['available'];
  selectedCount?: number;
  onSelectCount?: (count: number) => void;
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

function objectValue(value: unknown) {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null;
}

function playerLabel(value: unknown) {
  const player = objectValue(value);
  if (!player || typeof player.displayName !== 'string') return null;
  return {
    id: typeof player.userId === 'string' ? player.userId : undefined,
    name: player.displayName,
    avatar: typeof player.avatar === 'string' ? player.avatar : null,
    tier: typeof player.tier === 'string' ? player.tier : null,
    goalkeeper: player.isGoalkeeper === true || player.role === 'GK',
    shared: player.isShared === true,
  };
}

export function MatchTeamsSection({ published, draft, currentUserId, admin, controls }: {
  published: SessionDetail['teams'];
  draft?: SessionDetail['teams'];
  currentUserId?: string;
  admin: boolean;
  controls?: TeamControls;
}) {
  const colors = useTheme();
  const visibleDraft = admin ? draft : null;
  const lineup = objectValue(visibleDraft ?? published);
  const teams: unknown[] = Array.isArray(lineup?.teams) ? lineup.teams : [];
  const reserves: unknown[] = Array.isArray(lineup?.reserves) ? lineup.reserves : [];
  const title = visibleDraft ? 'Bản nháp chưa công bố' : published ? 'Đội hình đã công bố' : 'Chờ chia đội';

  return (
    <View style={styles.section}>
      <View style={[styles.card, { backgroundColor: colors.primarySurface, borderColor: colors.border }]}>
        <Text style={[Typography.section15, { color: colors.text }]}>Đội hình</Text>
        <Text style={[Typography.metaStrong13, { color: colors.primary }]}>{title}</Text>
        {teams.length === 0 ? (
          <Text style={[Typography.small12, { color: colors.textSecondary }]}>
            {lineup ? 'Chưa có chi tiết cầu thủ để hiển thị.' : 'Danh sách sẽ xuất hiện khi ban cán sự công bố.'}
          </Text>
        ) : null}
      </View>

      {teams.map((value, index) => {
        const team = objectValue(value);
        if (!team) return null;
        const goalkeeper = playerLabel(team.goalkeeper);
        const fieldPlayers: unknown[] = Array.isArray(team.players) ? team.players : [];
        const players = [
          ...(goalkeeper ? [{ ...goalkeeper, goalkeeper: true }] : []),
          ...fieldPlayers.flatMap((value) => {
            const player = playerLabel(value);
            return player && (!goalkeeper?.id || player.id !== goalkeeper.id) ? [player] : [];
          }),
        ];
        const ownTeam = Boolean(currentUserId && players.some((player) => player.id === currentUserId && !player.shared));
        const total = team.totalTierScore ?? team.totalScore;
        const average = team.averageTierScore ?? team.averageScore;
        const metrics = [`${players.length} cầu thủ`, typeof total === 'number' ? `${total} điểm` : null, typeof average === 'number' ? `TB ${average}` : null];

        return (
          <View key={typeof team.id === 'string' ? team.id : index} style={[styles.card, { backgroundColor: colors.surface, borderColor: ownTeam ? colors.borderActive : colors.border }]}>
            <View style={styles.heading}>
              <Text style={[Typography.title14, styles.grow, { color: colors.text }]}>{typeof team.name === 'string' ? team.name : `Đội ${index + 1}`}</Text>
              {ownTeam ? <Text style={[Typography.small12, { color: colors.primary }]}>Đội của bạn</Text> : null}
            </View>
            <Text style={[Typography.small12, { color: colors.textSecondary }]}>{metrics.filter(Boolean).join(' · ')}</Text>
            {players.map((player, playerIndex) => (
              <View key={player.id ?? playerIndex} style={styles.person}>
                <PersonLabel {...player} detail={[
                  player.goalkeeper ? (player.shared ? 'Thủ môn dùng chung' : 'Thủ môn') : null,
                  player.id && player.id === currentUserId ? 'Bạn' : null,
                ].filter(Boolean).join(' · ') || undefined} />
              </View>
            ))}
          </View>
        );
      })}

      {reserves.length > 0 ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[Typography.title14, { color: colors.text }]}>Dự bị</Text>
          {reserves.map((value, index) => {
            const player = playerLabel(value);
            if (!player) return null;
            const position = objectValue(value)?.reserveOrder;
            return <PersonLabel key={player.id ?? index} {...player} detail={`#${typeof position === 'number' ? position : index + 1}`} />;
          })}
        </View>
      ) : null}

      {admin ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[Typography.title14, { color: colors.text }]}>Chia đội</Text>
          {controls?.error ? <AuthAlert title={controls.error} /> : null}
          {controls?.counts?.length ? <View style={styles.options}>
            {controls.counts.map((count) => {
              const selected = controls.selectedCount === count;
              return (
                <Pressable key={count} accessibilityRole="button" accessibilityState={{ selected, disabled: !controls.onSelectCount || controls.busy }} disabled={!controls.onSelectCount || controls.busy}
                  onPress={() => controls.onSelectCount?.(count)} style={[styles.option, { backgroundColor: selected ? colors.primarySurface : colors.surface, borderColor: selected ? colors.borderActive : colors.border }]}>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>{count} đội</Text>
                </Pressable>
              );
            })}
          </View> : null}
          {controls?.onAttendedOnlyChange ? (
            <View style={styles.heading}>
              <Text style={[Typography.body14, styles.grow, { color: colors.text }]}>Chỉ chia người đã điểm danh</Text>
              <Switch accessibilityLabel="Chỉ chia người đã điểm danh" value={controls.useAttendedOnly}
                onValueChange={controls.onAttendedOnlyChange} disabled={controls.busy} />
            </View>
          ) : null}
          {controls?.goalkeepers?.length && controls.onGoalkeeperChange ? (
            <>
              <Text style={[Typography.metaStrong13, { color: colors.text }]}>Điều chỉnh thủ môn</Text>
              {controls.goalkeepers.map((player) => (
                <View key={player.userId} style={styles.heading}>
                  <Text style={[Typography.body14, styles.grow, { color: colors.text }]}>{player.displayName}</Text>
                  <Switch accessibilityLabel={`Thủ môn: ${player.displayName}`} value={player.selected} disabled={controls.busy}
                    onValueChange={(selected) => controls.onGoalkeeperChange?.(player.userId, selected)} />
                </View>
              ))}
            </>
          ) : null}
          <AuthButton label="Tạo bản nháp" onPress={() => controls?.onGenerate?.()} disabled={!controls?.onGenerate || controls.busy} />
          {visibleDraft && controls?.onPublish ? <AuthButton label="Công bố đội hình" onPress={controls.onPublish} disabled={controls.busy} /> : null}
          {published && controls?.onClear ? <AuthButton label="Hủy đội hình đã lưu" variant="secondary" onPress={controls.onClear} disabled={controls.busy} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.md },
  card: { borderRadius: Radius.card, borderWidth: BorderWidth.default, padding: Spacing.lg, gap: Spacing.sm },
  heading: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignItems: 'center' },
  grow: { flexGrow: 1 },
  person: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  option: { borderWidth: BorderWidth.default, borderRadius: Radius.md, minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md },
});
