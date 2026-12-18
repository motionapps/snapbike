import { StyleSheet } from 'react-native';
import { colors, radius, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  overview: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  overviewEmpty: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    color: colors.textSecondary,
  },
  overviewRow: {
    gap: 2,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  overviewTitle: {
    fontSize: fontSize.emphasis,
    color: colors.text,
    fontFamily: fonts.semiBold,
  },
  overviewLine: {
    color: colors.textSecondary,
    fontSize: fontSize.small, fontFamily: fonts.regular,
  },
  overviewLineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  overviewNote: {
    color: colors.text,
    fontSize: fontSize.small,
    fontFamily: fonts.regular,
    fontStyle: 'italic',
    marginTop: 2,
  },
  overviewProductName: {
    flex: 1,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  totalLabel: {
    fontSize: fontSize.body,
    color: colors.textSecondary,
    fontFamily: fonts.semiBold,
  },
  totalValue: {
    color: colors.text,
    fontSize: fontSize.title,
    fontFamily: fonts.displayExtraBold,
  },
  plainProduct: {
    flex: 1,
  },
});
