import { StyleSheet } from 'react-native';
import { colors, fontSize, fonts, radius } from '../lib/theme';

export const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  headerTexts: {
    flex: 1,
    gap: 2,
  },
  headerSystems: {
    color: colors.ok,
    fontSize: fontSize.small,
    fontFamily: fonts.semiBold,
  },
  headerText: {
    fontSize: fontSize.body,
    color: colors.text,
    fontFamily: fonts.semiBold,
  },
  headerFaint: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    flex: 1,
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    flex: 1,
    color: colors.danger,
  },
  editButton: {
    paddingHorizontal: 4,
  },
  chevron: {
    width: 18,
    height: 18,
  },
  // Above what follows, so the brand suggestions float over it.
  root: {
    zIndex: 1,
  },
  body: {
    overflow: 'hidden',
  },
  bodyOpen: {
    overflow: 'visible',
  },
  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
    marginBottom: 4,
    backgroundColor: colors.border,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  // Stretches so every cell in a line, and its Ja/Nej tint, gets the same height.
  cell: {
    flexDirection: 'column',
  },
  cellOnTop: {
    zIndex: 1,
  },
  manualHeading: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    color: colors.textFaint,
    fontSize: fontSize.small,
    fontFamily: fonts.semiBold,
  },
  row: {
    flexGrow: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  // Top-aligned, so the labels line up when a value wraps.
  rowStacked: {
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 16,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.cardRaised,
  },
  rowText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowTextStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 4,
  },
  rowLabel: {
    width: 130,
    color: colors.textSecondary,
    fontSize: fontSize.emphasis, fontFamily: fonts.regular,
  },
  rowLabelStacked: {
    width: 'auto',
    fontSize: fontSize.small,
    lineHeight: 16,
  },
  rowValue: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.emphasis,
    fontFamily: fonts.semiBold,
  },
  rowValueStacked: {
    fontSize: fontSize.body,
    lineHeight: 20,
  },
  valueTexts: {
    flex: 1,
  },
  // In a column beside an icon, so it must not stretch to the column's height.
  valueText: {
    flex: 0,
  },
  valueSet: {
    color: colors.ok,
  },
  fromRecording: {
    color: colors.textSecondary,
    fontSize: fontSize.small,
    fontFamily: fonts.regular,
  },
  rowValueWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowValueWrapStacked: {
    flex: 0,
  },
  suggestListStacked: {
    marginTop: 16,
    right: 'auto',
    width: 240,
  },
  rowInput: {
    paddingVertical: 0,
  },
  swatch: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
});
