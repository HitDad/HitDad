import type { ViewProps } from 'react-native';
import Animated, { Easing, Keyframe, useReducedMotion } from 'react-native-reanimated';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const DIALOG_ENTER = new Keyframe({
  from: { transform: [{ scale: 0.97 }] },
  to: { transform: [{ scale: 1 }], easing: EASE_OUT },
}).duration(220);
const SHEET_ENTER = new Keyframe({
  from: { transform: [{ translateY: 24 }] },
  to: { transform: [{ translateY: 0 }], easing: EASE_OUT },
}).duration(260);

type PopupPanelProps = ViewProps & {
  placement?: 'center' | 'bottom';
};

/** The native Modal fades the backdrop while the panel settles into place. */
export function PopupPanel({ placement = 'center', ...props }: PopupPanelProps) {
  const reduceMotion = useReducedMotion();
  const entering = placement === 'bottom' ? SHEET_ENTER : DIALOG_ENTER;

  return <Animated.View {...props} entering={reduceMotion ? undefined : entering} />;
}
