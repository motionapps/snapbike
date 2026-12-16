import { StyleSheet } from 'react-native';
import { colors, fonts, fontSize, radius } from '../lib/theme';

export const styles = StyleSheet.create({
  // Fills its cell, so cards side by side get the same height.
  root: {
    flexGrow: 1,
  },
  card: {
    flexGrow: 1,
    flexDirection: 'row',
    minHeight: 140,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  pressed: {
    opacity: 0.6,
  },
  photoPanel: {
    width: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 8,
    backgroundColor: colors.cardRaised,
  },
  // The suppliers' photos have a white background.
  photoLoaded: {
    backgroundColor: colors.onAccent,
  },
  photo: {
    width: '100%',
    height: 120,
  },
  noPhoto: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
  },
  details: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    padding: 12,
  },
  name: {
    marginBottom: 2,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: fontSize.body,
  },
  nameBesideRemove: {
    paddingRight: 32,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
  },
  value: {
    flexShrink: 1,
    minWidth: 0,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
    textAlign: 'right',
  },
  // At the bottom, so prices line up between cards side by side.
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 'auto',
    paddingTop: 4,
  },
  meta: {
    flexShrink: 1,
  },
  price: {
    color: colors.accentLight,
    fontFamily: fonts.bold,
    fontSize: fontSize.emphasis,
  },
  remove: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
});
