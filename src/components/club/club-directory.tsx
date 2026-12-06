import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AuthButton } from '@/components/auth';
import { FormPopupModal } from '@/components/modals';
import { TierBadge } from '@/components/ui/person-label';
import {
  BorderWidth,
  Palette,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  type ApiSkillTier,
  type MembershipRequest,
  normalizeSkillTier,
  type ReviewMembershipDecision,
  type UserMember,
} from '@/types';
import { getUserInitials } from '@/utils/format';

type ClubFilter = 'Tất cả' | 'Ban cán sự' | 'Thủ môn' | 'Chưa xếp';
const tiers = ['S', 'A', 'B', 'C', 'D', null] as const;

export type MemberEditSaveResult =
  | { ok: true }
  | { ok: false; error: string; closeEditor?: boolean; savedTier?: ApiSkillTier };

interface MemberEditorState {
  member: UserMember;
  draftTier: ApiSkillTier;
  draftGoalkeeper: boolean;
  errorMessage: string | null;
}

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd');

/**
 * Shared header right-side Bell + Avatar actions matching Figma `01`, `04`, and `05`
 * (`HD/Bell button` `#213:1896` + `Avatar/Me` `#1:96`).
 */
export function ClubHeaderActions({
  unreadCount = 0,
  displayName,
  avatar,
  isGuest = false,
  isAuthenticated = true,
}: {
  unreadCount?: number;
  displayName?: string | null;
  avatar?: string | null;
  isGuest?: boolean;
  isAuthenticated?: boolean;
}) {
  const colors = useTheme();
  const [failedAvatarUri, setFailedAvatarUri] = useState<string | null>(null);
  const trimmedAvatar = avatar?.trim() || null;
  const showAvatarImage = Boolean(trimmedAvatar && failedAvatarUri !== trimmedAvatar);

  if (isGuest && !isAuthenticated) {
    return (
      <View style={styles.headerActions}>
        <Pressable
          testID="header-login-btn"
          onPress={() => router.push('/(auth)/login')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Đăng nhập"
          style={({ pressed }) => [
            styles.guestLoginPill,
            { backgroundColor: Palette.white },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="log-in-outline" size={16} color={Palette.blue} />
          <Text numberOfLines={1} style={[Typography.metaStrong13, { color: Palette.blue }]}>
            Đăng nhập
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.headerActions}>
      {isGuest ? (
        <Pressable
          testID="header-pending-pill"
          onPress={() => router.navigate('/(tabs)/profile')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Tài khoản đang chờ duyệt"
          style={({ pressed }) => [
            styles.guestPendingPill,
            { backgroundColor: colors.onPrimaryOverlay },
            pressed && styles.pressed,
          ]}>
          <Text numberOfLines={1} style={[Typography.chip12, { color: colors.onPrimary }]}>
            Khách · Chờ duyệt
          </Text>
        </Pressable>
      ) : (
        <Pressable
          testID="header-notifications-btn"
          onPress={() => router.push('/notifications')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Thông báo"
          style={({ pressed }) => [
            styles.bellButton,
            { backgroundColor: colors.onPrimaryOverlay },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="notifications-outline" size={24} color={colors.onPrimary} />
          {unreadCount > 0 ? (
            <View
              testID="header-notifications-badge"
              style={[
                styles.bellBadge,
                { backgroundColor: Palette.white, borderColor: Palette.blue },
              ]}>
              <Text numberOfLines={1} style={[Typography.notificationCount, { color: Palette.blue }]}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      )}

      <Pressable
        testID="header-avatar-btn"
        onPress={() => router.navigate('/(tabs)/profile')}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Tài khoản cá nhân"
        style={({ pressed }) => [
          styles.headerAvatarBtn,
          { backgroundColor: Palette.white },
          pressed && styles.pressed,
        ]}>
        <Text style={[Typography.title14, { color: Palette.blue }]}>
          {getUserInitials(displayName ?? 'HD')}
        </Text>
        {showAvatarImage && trimmedAvatar ? (
          <Image
            source={trimmedAvatar}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            onError={() => setFailedAvatarUri(trimmedAvatar)}
          />
        ) : null}
      </Pressable>
    </View>
  );
}

export function ClubDirectory({
  admin,
  members,
  requests,
  requestCount,
  loading,
  loadingRequests,
  busy,
  onLoadRequests,
  onReview,
  onSaveMemberEdit,
  onRemoveMember,
}: {
  admin: boolean;
  members?: readonly UserMember[];
  requests?: readonly MembershipRequest[];
  requestCount?: number;
  loading?: boolean;
  loadingRequests?: boolean;
  busy?: boolean;
  onLoadRequests?: () => void;
  onReview?: (request: MembershipRequest, decision: ReviewMembershipDecision) => void;
  onSaveMemberEdit?: (
    member: UserMember,
    changes: { tier: ApiSkillTier; isGoalkeeper: boolean },
  ) => Promise<MemberEditSaveResult>;
  onRemoveMember?: (member: UserMember) => void;
}) {
  const colors = useTheme();
  const [filter, setFilter] = useState<ClubFilter>('Tất cả');
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const [editor, setEditor] = useState<MemberEditorState | null>(null);

  const canManage = admin && Boolean(onSaveMemberEdit || onRemoveMember);
  const query = normalize(search.trim().replace(/^@/, ''));

  const openMemberEditor = (member: UserMember) => {
    if (busy) return;
    setEditor({
      member,
      draftTier: member.tier,
      draftGoalkeeper: member.isGoalkeeper,
      errorMessage: null,
    });
  };

  const closeMemberEditor = () => {
    if (busy) return;
    setEditor(null);
  };

  const handleSubmitMemberEditor = async () => {
    if (!editor || busy) return;
    if (!onSaveMemberEdit) {
      setEditor(null);
      return;
    }

    const tierChanged = editor.draftTier !== editor.member.tier;
    const gkChanged = editor.draftGoalkeeper !== editor.member.isGoalkeeper;
    if (!tierChanged && !gkChanged) {
      setEditor(null);
      return;
    }

    const targetMember = editor.member;
    const result = await onSaveMemberEdit(targetMember, {
      tier: editor.draftTier,
      isGoalkeeper: editor.draftGoalkeeper,
    });

    if (result.ok || result.closeEditor) {
      setEditor(null);
      return;
    }

    setEditor((prev) =>
      prev && prev.member.id === targetMember.id
        ? {
            ...prev,
            member:
              result.savedTier !== undefined
                ? { ...prev.member, tier: result.savedTier }
                : prev.member,
            errorMessage: result.error,
          }
        : prev,
    );
  };

  const goalkeeperCount = members?.filter((member) => member.isGoalkeeper).length ?? 0;
  const unrankedCount =
    members?.filter((member) => normalizeSkillTier(member.tier) === 'Mới').length ?? 0;

  const visible = members?.filter((member) => {
    if (filter === 'Ban cán sự' && member.role !== 'ADMIN') return false;
    if (filter === 'Thủ môn' && !member.isGoalkeeper) return false;
    if (filter === 'Chưa xếp' && normalizeSkillTier(member.tier) !== 'Mới') return false;
    return normalize(member.displayName).includes(query) || normalize(member.username).includes(query);
  });

  const adminMembers = visible?.filter((member) => member.role === 'ADMIN') ?? [];
  const regularMembers = visible?.filter((member) => member.role !== 'ADMIN') ?? [];

  const filterChips: readonly { key: ClubFilter; label: string }[] = [
    { key: 'Tất cả', label: members ? `Tất cả ${members.length}` : 'Tất cả' },
    { key: 'Ban cán sự', label: 'Ban cán sự' },
    { key: 'Thủ môn', label: members ? `Thủ môn ${goalkeeperCount}` : 'Thủ môn' },
    { key: 'Chưa xếp', label: members ? `Chưa xếp ${unrankedCount}` : 'Chưa xếp' },
  ];

  const renderMemberGroup = (title: string, groupMembers: readonly UserMember[]) => {
    if (!groupMembers.length) return null;

    return (
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <Text style={[Typography.section15, { color: colors.text }]}>{title}</Text>
          <Text style={[Typography.small12, { color: colors.textSecondary }]}>
            {`${groupMembers.length} người`}
          </Text>
        </View>

        <View
          style={[
            styles.groupedCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          {groupMembers.map((member, index) => {
            const isEditing = canManage && editor?.member.id === member.id;
            const subtitle = `@${member.username}${member._count ? `, ${member._count.votes} trận` : ''}`;

            return (
              <View key={member.id}>
                {index > 0 ? (
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                ) : null}

                <View style={styles.memberRow}>
                  <View style={[styles.memberAvatar, { backgroundColor: colors.primarySurface }]}>
                    <Text style={[Typography.title14, { color: colors.primary }]}>
                      {getUserInitials(member.displayName)}
                    </Text>
                    {member.avatar ? (
                      <Image
                        source={member.avatar}
                        contentFit="cover"
                        style={StyleSheet.absoluteFill}
                      />
                    ) : null}
                  </View>

                  <View style={styles.memberIdentity}>
                    <Text
                      numberOfLines={1}
                      style={[Typography.title14, { color: colors.text }]}>
                      {member.displayName}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[Typography.small12, { color: colors.textSecondary }]}>
                      {subtitle}
                    </Text>
                  </View>

                  <View style={styles.badges}>
                    {member.role === 'ADMIN' ? (
                      <View
                        style={[
                          styles.softRolePill,
                          { backgroundColor: colors.primarySurface },
                        ]}>
                        <Text style={[Typography.chip12, { color: colors.primary }]}>Admin</Text>
                      </View>
                    ) : (
                      <>
                        {member.isGoalkeeper ? (
                          <View
                            style={[
                              styles.gkPill,
                              { borderColor: colors.primary },
                            ]}>
                            <Text style={[Typography.caption11, { color: colors.primary }]}>
                              Thủ môn
                            </Text>
                          </View>
                        ) : null}
                        <TierBadge tier={member.tier} />
                      </>
                    )}

                    {canManage ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Quản lý ${member.displayName}`}
                        accessibilityState={{ expanded: isEditing, disabled: busy }}
                        disabled={busy}
                        hitSlop={6}
                        onPress={() => openMemberEditor(member)}
                        style={({ pressed }) => [
                          styles.manageBtn,
                          pressed && !busy && styles.pressed,
                        ]}>
                        <Ionicons
                          name="ellipsis-horizontal"
                          size={18}
                          color={colors.textSecondary}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.stack}>
      {admin ? (
        <View
          style={[
            styles.requestsCard,
            { backgroundColor: colors.primarySurface, borderColor: colors.border },
          ]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showRequests }}
            onPress={() => {
              if (!showRequests) onLoadRequests?.();
              setShowRequests(!showRequests);
            }}
            style={styles.requestsHeader}>
            <View style={[styles.requestIconTile, { backgroundColor: colors.surface }]}>
              <Ionicons name="person-add-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.grow}>
              <Text style={[Typography.title14, { color: colors.text }]}>Đơn gia nhập CLB</Text>
              {requestCount !== undefined ? (
                <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                  {`${requestCount} đơn chờ duyệt`}
                </Text>
              ) : null}
            </View>
            <Ionicons
              name={showRequests ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.primary}
            />
          </Pressable>

          {showRequests ? (
            loadingRequests ? (
              <ActivityIndicator accessibilityLabel="Đang tải đơn gia nhập" color={colors.primary} />
            ) : requests?.length ? (
              <View style={styles.requestList}>
                {requests.map((request, idx) => (
                  <View key={request.id} style={styles.requestItem}>
                    {idx > 0 ? (
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    ) : null}
                    <View style={styles.requestPersonRow}>
                      <View style={[styles.memberAvatar, { backgroundColor: colors.surface }]}>
                        <Text style={[Typography.title14, { color: colors.primary }]}>
                          {getUserInitials(request.displayName)}
                        </Text>
                      </View>
                      <View style={styles.memberIdentity}>
                        <Text numberOfLines={1} style={[Typography.title14, { color: colors.text }]}>
                          {request.displayName}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[Typography.small12, { color: colors.textSecondary }]}>
                          {`@${request.username}`}
                        </Text>
                      </View>
                    </View>
                    {onReview ? (
                      <View style={styles.requestActions}>
                        <AuthButton
                          label="Duyệt"
                          onPress={() => onReview(request, 'APPROVED')}
                          disabled={busy}
                          style={styles.requestActionBtn}
                        />
                        <AuthButton
                          label="Từ chối"
                          variant="secondary"
                          onPress={() => onReview(request, 'REJECTED')}
                          disabled={busy}
                          style={styles.requestActionBtn}
                        />
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[Typography.small12, { color: colors.textSecondary }]}>
                {requests ? 'Không có đơn chờ duyệt.' : 'Chưa có dữ liệu đơn gia nhập.'}
              </Text>
            )
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: colors.surface,
            borderColor: searchFocused ? colors.borderActive : colors.border,
          },
        ]}>
        <TextInput
          accessibilityLabel="Tìm thành viên"
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm theo tên hoặc @username"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          returnKeyType="search"
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          style={[styles.searchInput, Typography.body14, { color: colors.text }]}
        />
        {search.length > 0 ? (
          <Pressable
            onPress={() => setSearch('')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Xóa tìm kiếm"
            style={({ pressed }) => pressed && styles.pressed}>
            <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.chips}>
        {filterChips.map(({ key, label }) => {
          const selected = key === filter;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setFilter(key)}
              style={({ pressed }) => [
                styles.chip,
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
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator
          accessibilityLabel="Đang tải danh sách"
          color={colors.primary}
          style={styles.loader}
        />
      ) : null}

      {!loading && !visible?.length ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Text style={[Typography.body14, { color: colors.textSecondary }]}>
            {members ? 'Không tìm thấy thành viên phù hợp.' : 'Chưa có dữ liệu danh sách thành viên.'}
          </Text>
        </View>
      ) : null}

      {renderMemberGroup('Ban cán sự', adminMembers)}
      {renderMemberGroup('Thành viên', regularMembers)}

      <FormPopupModal
        testID="club-member-edit-modal"
        visible={Boolean(editor)}
        title="Chỉnh sửa thành viên"
        subtitle={editor ? `${editor.member.displayName} (@${editor.member.username})` : undefined}
        errorMessage={editor?.errorMessage}
        busy={busy}
        cancelLabel="Hủy"
        submitLabel="Lưu"
        onCancel={closeMemberEditor}
        onSubmit={() => void handleSubmitMemberEditor()}>
        {editor ? (
          <>
            <View style={styles.manageGroup}>
              <Text style={[Typography.metaStrong13, { color: colors.text }]}>
                Hạng thành viên
              </Text>
              <View style={styles.manageChips}>
                {tiers.map((tier) => {
                  const selected = editor.draftTier === tier;
                  return (
                    <Pressable
                      key={tier ?? 'unranked'}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: busy }}
                      disabled={busy}
                      onPress={() =>
                        setEditor((prev) =>
                          prev ? { ...prev, draftTier: tier, errorMessage: null } : prev,
                        )
                      }
                      style={({ pressed }) => [
                        styles.tierChoiceChip,
                        {
                          backgroundColor: selected ? colors.primaryFill : colors.surface,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                        pressed && !busy && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          Typography.chip12,
                          {
                            color: selected ? colors.onPrimary : colors.textSecondary,
                          },
                        ]}>
                        {tier ?? 'Chưa xếp'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.switchRow}>
              <Text
                style={[
                  Typography.metaStrong13,
                  styles.switchLabel,
                  { color: colors.text },
                ]}>
                Thủ môn
              </Text>
              <Switch
                accessibilityLabel={`Thủ môn: ${editor.member.displayName}`}
                value={editor.draftGoalkeeper}
                disabled={busy}
                onValueChange={(value) =>
                  setEditor((prev) =>
                    prev ? { ...prev, draftGoalkeeper: value, errorMessage: null } : prev,
                  )
                }
              />
            </View>

            {onRemoveMember && editor.member.role !== 'ADMIN' ? (
              <AuthButton
                label="Xóa thành viên"
                variant="secondary"
                disabled={busy}
                onPress={() => {
                  const target = editor.member;
                  setEditor(null);
                  onRemoveMember(target);
                }}
              />
            ) : null}
          </>
        ) : null}
      </FormPopupModal>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  guestLoginPill: {
    minHeight: 34,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  guestPendingPill: {
    minHeight: 30,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bellButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: BorderWidth.default,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  requestsCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  requestsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 40,
  },
  requestIconTile: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  requestList: { gap: Spacing.md },
  requestItem: { gap: Spacing.sm },
  requestPersonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.xs,
  },
  requestActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  requestActionBtn: {
    flex: 1,
  },
  searchBox: {
    height: 44,
    borderRadius: Radius.md,
    borderWidth: BorderWidth.default,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
    columnGap: Spacing.xs,
  },
  chip: {
    borderWidth: BorderWidth.default,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loader: {
    paddingVertical: Spacing.lg,
  },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: BorderWidth.default,
    padding: Spacing.lg,
  },
  sectionBlock: {
    gap: Spacing.sm,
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
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  memberIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  softRolePill: {
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  gkPill: {
    borderRadius: Radius.pill,
    borderWidth: BorderWidth.default,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  manageBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageGroup: {
    gap: Spacing.sm,
  },
  manageChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tierChoiceChip: {
    borderWidth: BorderWidth.default,
    borderRadius: Radius.pill,
    minWidth: 40,
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  switchLabel: {
    flex: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
