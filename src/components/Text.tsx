import { Text as RNText, type TextProps } from 'react-native';
import { type Colors, type TypeVariant, type as typeStyles, useTheme } from '@/theme';

export function T({
  v = 'body',
  color = 'ink',
  style,
  ...rest
}: TextProps & { v?: TypeVariant; color?: keyof Colors }) {
  const { c } = useTheme();
  return <RNText {...rest} style={[typeStyles[v], { color: c[color] }, style]} />;
}
