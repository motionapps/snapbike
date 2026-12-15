import { Platform } from 'react-native';

/**
 * Browser windows narrower than this get the phone layout: bottom tab bar, no
 * side margins. BikeOffice's header turns into its mobile menu at the same width.
 */
export const WEB_WIDE_MIN_WIDTH = 1024;

// Browser layout: content keeps 15% side margins, but scroll views still span
// the full width so their scrollbar sits at the window edge.
const EDGE = 15;
// CSS lengths that act as a switch on the window width, so the styles below
// follow a resize without a hook: hugely positive on one side, negative on the other.
const IF_WIDE = `(100vw - ${WEB_WIDE_MIN_WIDTH - 1}px) * 9999`;
const IF_NARROW = `(${WEB_WIDE_MIN_WIDTH - 1}px - 100vw) * 9999`;
const WIDE_EDGE = `clamp(0px, ${IF_WIDE}, ${EDGE}%)` as never;
const IS_WEB = Platform.OS === 'web';

/** On a full-width container (app root, modal sheet): the side margins. */
export const webPage = IS_WEB ? { paddingHorizontal: WIDE_EDGE } : null;

/**
 * On a vertical ScrollView/FlatList directly inside a webPage container:
 * stretches it back over the margins. Percent margins are relative to the
 * padded parent, which is (100 - 2 * EDGE)% of the full width.
 */
export const webScroll = IS_WEB
  ? { marginHorizontal: `clamp(${(-EDGE / (100 - 2 * EDGE)) * 100}%, ${IF_NARROW}, 0px)` as never }
  : null;

/** On that scroll view's contentContainerStyle: puts the margins back. */
export const webScrollContent = IS_WEB ? { marginHorizontal: WIDE_EDGE } : null;

/** Wide browser: cards two per row; a lone card still takes only half the row. */
const GRID_GAP = 10;
export const webGrid = IS_WEB
  ? { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: GRID_GAP }
  : { gap: GRID_GAP };
export const webHalf = IS_WEB ? { width: `clamp(50% - ${GRID_GAP / 2}px, ${IF_NARROW}, 100%)` as never } : null;
