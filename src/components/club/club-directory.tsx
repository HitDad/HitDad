import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AuthAlert, AuthButton, AuthInput } from '@/components/auth';
import { PersonLabel } from '@/components/ui/person-label';
import { BorderWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ApiSkillTier, MembershipRequest, ReviewMembershipDecision, UserMember } from '@/types';

const filters = ['Tất cả', 'Ban cán sự', 'Thủ môn', 'Chưa xếp'] as const;
const tiers = ['S', 'A', 'B', 'C', 'D', null] as const;
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export function ClubDirectory({
  admin, members, requests, requestCount, loading, busy, error, onRetry, onLoadRequests, onReview,
  onTierChange, onGoalkeeperChange, onRemoveMember,
}: {
  admin: boolean;
  members?: readonly UserMember[];
  requests?: readonly MembershipRequest[];
  requestCount?: number;
  loading?: boolean;
  busy?: boolean;
  error?: string;
  onRetry?: () => void;
  onLoadRequests?: () => void;
  onReview?: (request: MembershipRequest, decision: ReviewMembershipDecision) => void;
  onTierChange?: (member: UserMember, tier: ApiSkillTier) => void;
  onGoalkeeperChange?: (member: UserMember, isGoalkeeper: boolean) => void;
  onRemoveMember?: (member: UserMember) => void;
}) {
  const colors = useTheme();
  const [filter, setFilter] = useState<(typeof filters)[number]>('Tất cả');
  const [search, setSearch] = useState('');
  const [showRequests, setShowRequests] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const canManage = admin && Boolean(onTierChange || onGoalkeeperChange || onRemoveMember);
  const query = normalize(search.trim().replace(/^@/, ''));
  const visible = members?.filter((member) => {
    if (filter === 'Ban cán sự' && member.role !== 'ADMIN') return false;
    if (filter === 'Thủ môn' && !member.isGoalkeeper) return false;
    if (filter === 'Chưa xếp' && member.tier !== null) return false;
    return normalize(member.displayName).includes(query) || normalize(member.username).includes(query);
  });

  return (
    <View style={styles.stack}>
      {admin ? (
        <View style={[styles.card, { backgroundColor: colors.primarySurface, borderColor: colors.border }]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showRequests }} onPress={() => {
            if (!showRequests) onLoadRequests?.();
            setShowRequests(!showRequests);
          }} style={styles.row}>
            <Ionicons name="person-add-outline" size={22} color={colors.primary} />
            <View style={styles.grow}>
              <Text style={[Typography.title14, { color: colors.text }]}>Đơn gia nhập CLB</Text>
              {requestCount !== undefined ? <Text style={[Typography.small12, { color: colors.textSecondary }]}>{requestCount} đơn chờ duyệt</Text> : null}
            </View>
            <Ionicons name={showRequests ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
          </Pressable>
          {showRequests ? requests?.length ? requests.map((request) => (
            <View key={request.id} style={styles.stack}>
              <PersonLabel name={request.displayName} detail={`@${request.username}`} />
              {onReview ? (
                <View style={styles.chips}>
                  <AuthButton label="Duyệt" onPress={() => onReview(request, 'APPROVED')} disabled={busy} />
                  <AuthButton label="Từ chối" variant="secondary" onPress={() => onReview(request, 'REJECTED')} disabled={busy} />
                </View>
              ) : null}
            </View>
          )) : (
            <Text style={[Typography.small12, { color: colors.textSecondary }]}>{requests ? 'Không có đơn chờ duyệt.' : 'Chưa có dữ liệu đơn gia nhập.'}</Text>
          ) : null}
        </View>
      ) : null}

      <AuthInput label="Tìm thành viên" accessibilityLabel="Tìm thành viên" value={search} onChangeText={setSearch} placeholder="Tên hoặc @username" autoCapitalize="none" returnKeyType="search" />
      <View style={styles.chips}>
        {filters.map((label) => (
          <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: label === filter }} onPress={() => setFilter(label)}
            style={[styles.chip, { backgroundColor: label === filter ? colors.primarySurface : colors.surface, borderColor: label === filter ? colors.borderActive : colors.border }]}>
            <Text style={[Typography.metaStrong13, { color: colors.text }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.row}>
        <Text style={[Typography.section15, styles.grow, { color: colors.text }]}>Danh sách thành viên</Text>
        {visible ? <Text style={[Typography.small12, { color: colors.textSecondary }]}>{visible.length} thành viên</Text> : null}
      </View>
      {error ? <AuthAlert title={error} /> : null}
      {error && onRetry ? <AuthButton label="Thử lại" variant="secondary" onPress={onRetry} disabled={loading} /> : null}
      {loading ? <ActivityIndicator accessibilityLabel="Đang tải danh sách" color={colors.primary} /> : null}
      {!loading && !error && !visible?.length ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[Typography.body14, { color: colors.textSecondary }]}>
            {members ? 'Không tìm thấy thành viên phù hợp.' : 'Chưa có dữ liệu danh sách thành viên.'}
          </Text>
        </View>
      ) : null}
      {visible?.map((member) => (
        <View key={member.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.row}>
            <PersonLabel name={member.displayName} avatar={member.avatar} tier={member.tier}
              detail={[
                `@${member.username}`, member.role === 'ADMIN' ? 'Ban cán sự' : null,
                member.isGoalkeeper ? 'Thủ môn' : null,
                member._count ? `${member._count.votes} trận` : null,
              ].filter(Boolean).join(' · ')} />
            {canManage ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Quản lý ${member.displayName}`}
                accessibilityState={{ expanded: editingId === member.id, disabled: busy }} disabled={busy}
                onPress={() => setEditingId(editingId === member.id ? null : member.id)} style={styles.iconButton}>
                <Ionicons name="ellipsis-horizontal" size={20} color={colors.primary} />
              </Pressable>
            ) : null}
          </View>
          {canManage && editingId === member.id ? (
            <View style={styles.stack}>
              {onTierChange ? (
                <>
                  <Text style={[Typography.metaStrong13, { color: colors.text }]}>Hạng thành viên</Text>
                  <View style={styles.chips}>
                    {tiers.map((tier) => (
                      <Pressable key={tier ?? 'unranked'} accessibilityRole="button" accessibilityState={{ selected: member.tier === tier, disabled: busy }}
                        disabled={busy} onPress={() => onTierChange(member, tier)}
                        style={[styles.chip, { borderColor: member.tier === tier ? colors.borderActive : colors.border, backgroundColor: member.tier === tier ? colors.primarySurface : colors.surface }]}>
                        <Text style={[Typography.metaStrong13, { color: colors.text }]}>{tier ?? 'Chưa xếp'}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : null}
              {onGoalkeeperChange ? (
                <View style={styles.row}>
                  <Text style={[Typography.metaStrong13, styles.grow, { color: colors.text }]}>Thủ môn</Text>
                  <Switch accessibilityLabel={`Thủ môn: ${member.displayName}`} value={member.isGoalkeeper} disabled={busy}
                    onValueChange={(value) => onGoalkeeperChange(member, value)} />
                </View>
              ) : null}
              {onRemoveMember && member.role !== 'ADMIN' ? <AuthButton label="Xóa thành viên" variant="secondary"
                onPress={() => onRemoveMember(member)} disabled={busy} /> : null}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  card: { borderRadius: Radius.card, borderWidth: BorderWidth.default, padding: Spacing.md, gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 44 },
  grow: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { borderWidth: BorderWidth.default, borderRadius: Radius.md, minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
});
