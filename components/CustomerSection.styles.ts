import { StyleSheet } from 'react-native';
import { colors, radius, fontSize, fonts } from '../lib/theme';

export const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
  },
  buttonText: {
    fontSize: fontSize.body,
    color: colors.accentLight,
    fontFamily: fonts.semiBold,
  },
  historyButton: {
    marginLeft: 8,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  historyButtonPressed: {
    backgroundColor: colors.cardRaised,
  },
  historyText: {
    color: colors.accentLight,
    fontSize: fontSize.small,
    fontFamily: fonts.semiBold,
  },
  // Not clipped, and above what follows, so the customer suggestions float over it.
  card: {
    zIndex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
  },
  form: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 14,
  },
  // Two fields: under each other, or side by side when there is room.
  // Above what follows, so its suggestions float over it.
  pair: {
    zIndex: 1,
    gap: 14,
  },
  pairWide: {
    flexDirection: 'row',
    // Stretched, a field's wrapper loses its height and the suggestions cover the field.
    alignItems: 'flex-start',
  },
  // The names also float over the phone row.
  pairOnTop: {
    zIndex: 2,
  },
  half: {
    flex: 1,
    minWidth: 0,
  },
  field: {
    gap: 6,
  },
  label: {
    color: colors.textFaint,
    fontSize: fontSize.small,
    fontFamily: fonts.semiBold,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tagInput: {
    width: 90,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: fontSize.emphasis,
  },
  inputError: {
    borderColor: colors.danger,
  },
  hint: {
    color: colors.danger,
    fontSize: fontSize.small, fontFamily: fonts.regular,
  },
  input: {
    fontSize: fontSize.body,
    fontFamily: fonts.regular,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  slot: {
    position: 'relative',
  },
  // SuggestInput in a column: sized by its field, not flex: 1.
  suggestField: {
    flex: 0,
  },
  // The shared dropdown, flush under the field.
  suggestList: {
    left: 0,
    marginTop: 4,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: 15,
    marginTop: 6,
  },
  saveButtonWarning: {
    backgroundColor: colors.warning,
  },
  warningText: {
    color: colors.warning,
    fontSize: fontSize.small,
    fontFamily: fonts.semiBold,
    textAlign: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.4,
  },
  saveText: {
    fontSize: fontSize.body,
    color: colors.onAccent,
    fontFamily: fonts.bold,
  },
});
