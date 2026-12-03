import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Palette, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface AuthHeaderProps {
  variant: 'brand' | 'back';
  title: string;
  subtitle?: string;
  backLabel?: string;
  onBack?: () => void;
  rightActions?: ReactNode;
  footer?: ReactNode;
  paddingBottom?: number;
  includeTopInset?: boolean;
}

export interface AuthBrandTopBarProps {
  rightActions?: ReactNode;
  titleContent?: ReactNode;
  includeTopInset?: boolean;
  paddingBottom?: number;
  testID?: string;
}

function AuthBrandTopRow({
  rightActions,
  titleContent,
}: {
  rightActions?: ReactNode;
  titleContent?: ReactNode;
}) {
  const colors = useTheme();

  return (
    <View style={styles.topRow}>
      <View style={styles.brandRow}>
        <View style={[styles.crestCircle, { backgroundColor: Palette.white }]}>
          <Image
            source={require('@/assets/images/hitdad-crest.png')}
            style={styles.crestImage}
            contentFit="contain"
          />
        </View>
        <View style={styles.brandTextGroup}>
          {titleContent ?? (
            <>
              <Text numberOfLines={1} style={[Typography.title14, { color: colors.onPrimary }]}>
                HitDad
              </Text>
              <Text numberOfLines={1} style={[Typography.headerSub11, { color: colors.onPrimaryMuted }]}>
                CSE FC HCMUT
              </Text>
            </>
          )}
        </View>
      </View>

      {rightActions ? <View style={styles.rightActions}>{rightActions}</View> : null}
    </View>
  );
}

/**
 * Fixed HitDad brand top bar (logo, title/subtitle, notifications, avatar) aligned with `AuthHeader`.
 */
export function AuthBrandTopBar({
  rightActions,
  titleContent,
  includeTopInset = true,
  paddingBottom = 6,
  testID,
}: AuthBrandTopBarProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: colors.primaryFill,
          paddingTop: (includeTopInset ? insets.top : 0) + 6,
          paddingBottom,
        },
      ]}>
      <Image
        source={require('@/assets/images/hitdad-pitch-lines.png')}
        style={styles.topBarPitchOverlay}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />

      <View style={styles.topBarInner}>
        <AuthBrandTopRow rightActions={rightActions} titleContent={titleContent} />
      </View>
    </View>
  );
}

/**
 * Blue HitDad hero header replicating Figma `Header` with pitch-line texture,
 * safe-area support, optional right-side actions, optional footer controls, and 20px `chevron-back`.
 */
export function AuthHeader({
  variant,
  title,
  subtitle,
  backLabel = 'Trở về Đăng nhập',
  onBack,
  rightActions,
  footer,
  paddingBottom = 22,
  includeTopInset = true,
}: AuthHeaderProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.primaryFill,
          paddingTop: (includeTopInset ? insets.top : 0) + 6,
          paddingBottom,
        },
      ]}>
      <Image
        source={require('@/assets/images/hitdad-pitch-lines.png')}
        style={styles.pitchOverlay}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />

      <View style={styles.inner}>
        {variant === 'brand' ? (
          <AuthBrandTopRow rightActions={rightActions} />
        ) : (
          <View style={styles.topRow}>
            <Pressable
              onPress={onBack}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              style={({ pressed }) => [styles.backRow, pressed && styles.pressed]}>
              <View style={[styles.backCircle, { backgroundColor: colors.onPrimaryOverlay }]}>
                <Ionicons name="chevron-back" size={20} color={colors.onPrimary} />
              </View>
              <Text numberOfLines={1} style={[Typography.title14, styles.backLabel, { color: colors.onPrimary }]}>
                {backLabel}
              </Text>
            </Pressable>

            {rightActions ? <View style={styles.rightActions}>{rightActions}</View> : null}
          </View>
        )}

        <View style={styles.titleBlock}>
          <Text accessibilityRole="header" style={[Typography.screenTitle, { color: colors.onPrimary }]}>
            {title}
          </Text>
          {subtitle ? <Text style={[Typography.meta13, { color: Palette.sky }]}>{subtitle}</Text> : null}
        </View>

        {footer}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    paddingHorizontal: Spacing.screen,
  },
  pitchOverlay: {
    ...StyleSheet.absoluteFill,
    opacity: 0.16,
  },
  topBarPitchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
    opacity: 0.16,
  },
  topBarInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: 18,
  },
  topRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  crestCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  crestImage: {
    width: 26,
    height: 26,
  },
  brandTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 1,
    minWidth: 0,
  },
  backLabel: {
    flexShrink: 1,
  },
  backCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.78,
  },
  titleBlock: {
    gap: 6,
  },
});
