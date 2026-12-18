import { StyleSheet } from 'react-native';
import { colors, fontSize, fonts, radius } from '../lib/theme';

export const styles = StyleSheet.create({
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
  // Circled in yellow. The margin takes back the circle's height, so the rows keep theirs.
  unknownLabel: {
    alignSelf: 'flex-start',
    marginVertical: -4.5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: colors.warning,
    borderRadius: 999,
    color: colors.warning,
    fontSize: fontSize.body,
    fontFamily: fonts.semiBold,
  },
  unknownLabelStacked: {
    fontSize: fontSize.small,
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
