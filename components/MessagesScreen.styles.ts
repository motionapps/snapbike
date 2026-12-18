import { StyleSheet } from 'react-native';
import { colors, gutter, inset, radius, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    paddingHorizontal: inset,
    paddingBottom: 10,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontFamily: fonts.displayExtraBold,
    flexShrink: 1,
  },
  subtitle: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    color: colors.textFaint,
    flex: 1,
  },
  back: {
    alignSelf: 'center',
  },
  empty: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 24,
    paddingHorizontal: gutter + 12,
  },
  loader: {
    paddingVertical: 24,
  },
  list: {
    paddingHorizontal: gutter,
    gap: 8,
  },
  row: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: 14,
    gap: 4,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.accentLight,
    alignSelf: 'center',
  },
  rowBodyUnread: {
    color: colors.text,
    fontFamily: fonts.semiBold,
  },
  rowName: {
    color: colors.text,
    fontSize: fontSize.emphasis,
    fontFamily: fonts.bold,
    flex: 1,
  },
  rowTime: {
    color: colors.textFaint,
    fontSize: fontSize.small, fontFamily: fonts.regular,
  },
  rowBody: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    color: colors.textSecondary,
  },
});
