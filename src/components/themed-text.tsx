import { Text, type TextProps, type TextStyle } from 'react-native';

import { FontFamilies, type ThemeColor, Typography, type TypographyVariant } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  variant?: TypographyVariant;
  themeColor?: ThemeColor;
};

export function ThemedText({
  style,
  type = 'default',
  variant,
  themeColor,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();
  const typographyStyle = variant ? Typography[variant] : textStyles[type];

  const color = theme[themeColor ?? (type === 'linkPrimary' ? 'primary' : 'text')];

  return <Text style={[typographyStyle, { color }, style]} {...rest} />;
}

const textStyles = {
  small: Typography.bodyMedium14,
  smallBold: { ...Typography.body14, fontFamily: FontFamilies.beVietnamBold },
  default: { ...Typography.bodyMedium14, fontSize: 16, lineHeight: 24 },
  title: Typography.screenTitle,
  subtitle: Typography.cardTitle,
  link: { ...Typography.body14, lineHeight: 30 },
  linkPrimary: { ...Typography.body14, lineHeight: 30 },
  code: Typography.chip12,
} as const satisfies Record<NonNullable<ThemedTextProps['type']>, TextStyle>;
