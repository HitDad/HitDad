import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESS_EASING = cubicBezier(0.23, 1, 0.32, 1);

type FeedbackPressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
};

export function FeedbackPressable({
  disabled,
  onPressIn,
  onPressOut,
  style,
  ...props
}: FeedbackPressableProps) {
  const reduceMotion = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const active = pressed && !disabled;

  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[
        reduceMotion ? { opacity: 1 } : { transform: [{ scale: 1 }] },
        style,
        active && (reduceMotion ? { opacity: 0.88 } : { transform: [{ scale: 0.97 }] }),
        {
          transitionProperty: reduceMotion ? 'opacity' : 'transform',
          transitionDuration: active ? 140 : 100,
          transitionTimingFunction: PRESS_EASING,
        },
      ]}
    />
  );
}
