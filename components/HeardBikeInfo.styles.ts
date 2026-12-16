import { StyleSheet } from 'react-native';
import { colors, fonts, fontSize } from '../lib/theme';

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  text: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  values: {
    color: colors.ok,
    fontFamily: fonts.semiBold,
  },
});
