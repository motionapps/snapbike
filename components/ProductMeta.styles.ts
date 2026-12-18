import { StyleSheet } from 'react-native';
import { colors, fontSize, fonts, statusColors } from '../lib/theme';

export const styles = StyleSheet.create({
  meta: {
    color: colors.textSecondary,
    fontSize: fontSize.small,
    lineHeight: 18,
    fontFamily: fonts.regular,
  },
  inStock: {
    color: colors.success,
    fontFamily: fonts.semiBold,
  },
  orderItem: {
    color: statusColors.inspected,
    fontFamily: fonts.semiBold,
  },
});
