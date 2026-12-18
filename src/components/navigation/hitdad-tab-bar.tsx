import { Ionicons } from '@expo/vector-icons';
import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BorderWidth, MaxContentWidth, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

interface TabMeta {
  label: string;
  activeIcon: ComponentProps<typeof Ionicons>['name'];
  inactiveIcon: ComponentProps<typeof Ionicons>['name'];
}

const TAB_CONFIG: Record<string, TabMeta> = {
  index: {
    label: 'Lịch đá',
    activeIcon: 'calendar',
    inactiveIcon: 'calendar-outline',
  },
  club: {
    label: 'CLB',
    activeIcon: 'shield',
    inactiveIcon: 'shield-outline',
  },
  profile: {
    label: 'Tôi',
    activeIcon: 'person',
    inactiveIcon: 'person-outline',
  },
};

/**
 * Custom 3-tab bottom navigation bar replicating Figma `Bottom nav` (`#1:245`, instance `#1:369`)
 * with active sky pill indicator. Uses a keyed active backdrop inside an overflow-clipped capsule
 * so Android Fabric never drops pill corner radii during rapid tab switches or press-and-hold.
 */
export function HitDadTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.outer,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}>
      <View style={styles.inner}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_CONFIG[route.name] ?? {
            label: route.name,
            activeIcon: 'ellipse',
            inactiveIcon: 'ellipse-outline',
          };

          const handlePress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              testID={`bottom-tab-${route.name}`}
              onPress={handlePress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              hitSlop={4}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={meta.label}
              style={styles.tabItem}>
              {({ pressed }) => (
                <>
                  <View style={styles.pill} collapsable={false}>
                    {isFocused ? (
                      <View
                        key={`${route.key}-pill-active`}
                        pointerEvents="none"
                        collapsable={false}
                        style={[
                          styles.pillActiveBg,
                          { backgroundColor: colors.primarySurface },
                        ]}
                      />
                    ) : null}
                    <Ionicons
                      name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                      size={20}
                      color={isFocused ? colors.primary : colors.textSecondary}
                      style={pressed && !isFocused ? styles.pressed : undefined}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      isFocused ? Typography.caption11 : Typography.nav11,
                      { color: isFocused ? colors.primary : colors.textSecondary },
                      pressed && !isFocused ? styles.pressed : undefined,
                    ]}>
                    {meta.label}
                  </Text>
                </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const PILL_HEIGHT = 30;
const PILL_RADIUS = PILL_HEIGHT / 2;

const styles = StyleSheet.create({
  outer: {
    borderTopWidth: BorderWidth.hairline,
    paddingTop: 10,
    paddingHorizontal: 25,
  },
  inner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  tabItem: {
    width: 80,
    maxWidth: '33%',
    alignItems: 'center',
    gap: 4,
  },
  pill: {
    position: 'relative',
    width: 56,
    height: PILL_HEIGHT,
    borderRadius: PILL_RADIUS,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  pillActiveBg: {
    ...StyleSheet.absoluteFill,
    borderRadius: PILL_RADIUS,
  },
  pressed: {
    opacity: 0.72,
  },
});
