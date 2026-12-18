import { StyleSheet } from 'react-native';
import { colors, fontSize, fonts, gutter, inset, radius } from '../lib/theme';
import { c } from './CustomerView.styles';

type Palette = {
  text: string;
  muted: string;
  ownBubble: string;
  otherBubble: string;
  field: string;
  border: string;
};

const createStyles = (p: Palette) =>
  StyleSheet.create({
    root: { flex: 1 },
    empty: {
      fontSize: fontSize.body,
      fontFamily: fonts.regular,
      color: p.muted,
      textAlign: 'center',
      paddingVertical: 24,
      paddingHorizontal: gutter + 12,
    },
    loader: { paddingVertical: 24 },
    thread: {
      paddingHorizontal: gutter + 8,
      paddingVertical: 8,
      gap: 6,
    },
    bubble: {
      maxWidth: '80%',
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      paddingHorizontal: 14,
      paddingVertical: 8,
      gap: 2,
    },
    bubbleOwn: { alignSelf: 'flex-end', backgroundColor: p.ownBubble },
    bubbleOther: { alignSelf: 'flex-start', backgroundColor: p.otherBubble },
    bubbleText: { color: p.text, fontSize: fontSize.body, fontFamily: fonts.regular },
    bubbleTextOwn: { color: colors.onAccent, fontSize: fontSize.body, fontFamily: fonts.regular },
    bubbleTime: { color: p.muted, fontSize: fontSize.small, fontFamily: fonts.regular },
    bubbleTimeOwn: {
      color: colors.onAccent,
      opacity: 0.6,
      fontSize: fontSize.small,
      fontFamily: fonts.regular,
      alignSelf: 'flex-end',
    },
    sendError: {
      fontSize: fontSize.body,
      fontFamily: fonts.regular,
      color: colors.danger,
      paddingHorizontal: gutter + 8,
      paddingBottom: 4,
    },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
      paddingHorizontal: inset,
      paddingVertical: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: p.border,
    },
    input: {
      flex: 1,
      color: p.text,
      backgroundColor: p.field,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 10,
      fontSize: fontSize.body,
      fontFamily: fonts.regular,
      maxHeight: 140,
    },
    sendButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: p.ownBubble,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: { opacity: 0.4 },
  });

/** The staff app. */
export const darkStyles = createStyles({
  text: colors.text,
  muted: colors.textFaint,
  ownBubble: colors.accent,
  otherBubble: colors.cardRaised,
  field: colors.card,
  border: colors.border,
});

/** The customer page. */
export const lightStyles = createStyles({
  text: c.text,
  muted: c.textSecondary,
  ownBubble: c.primary,
  otherBubble: c.border,
  field: c.card,
  border: c.border,
});
