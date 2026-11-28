import { StyleSheet } from 'react-native';
import { colors, fonts, fontSize, radius } from '../lib/theme';

export const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lineText: {
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '85%',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardRaised,
  },
  heading: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.displayBold,
    fontSize: fontSize.title,
  },
  removeButton: {
    backgroundColor: colors.danger,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  removeLabel: {
    color: '#fff',
    fontFamily: fonts.semiBold,
    fontSize: fontSize.body,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  name: {
    color: colors.text,
    fontFamily: fonts.semiBold,
    fontSize: fontSize.emphasis,
  },
  field: {
    width: '50%',
    paddingRight: 10,
    gap: 2,
  },
  fieldLabel: {
    color: colors.textFaint,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
  },
  fieldValue: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  link: {
    color: colors.accentLight,
    fontFamily: fonts.semiBold,
    fontSize: fontSize.body,
    textDecorationLine: 'underline',
  },
  inStock: {
    color: colors.success,
    fontFamily: fonts.semiBold,
  },
  notInStock: {
    color: colors.textSecondary,
    fontFamily: fonts.semiBold,
  },
});
