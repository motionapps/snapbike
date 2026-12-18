import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { styles } from './Collapsible.styles';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  /** Second line in the header, e.g. a summary of the content. */
  detail?: string;
  /** Left of the chevron. */
  headerRight?: ReactNode;
  initiallyOpen?: boolean;
  /** Changing it to a non-zero value expands the content. */
  expandNonce?: number;
  children: ReactNode;
};

/** A header row that slides its content open and closed. */
export function Collapsible({
  icon,
  title,
  detail,
  headerRight,
  initiallyOpen = false,
  expandNonce,
  children,
}: Props) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  const [contentHeight, setContentHeight] = useState(0);
  // Fully open: stop clipping so suggestions can float past the content.
  const [open, setOpen] = useState(initiallyOpen);
  const progress = useRef(new Animated.Value(initiallyOpen ? 1 : 0)).current;

  const slideTo = (next: boolean) => {
    setExpanded(next);
    setOpen(false);
    Animated.timing(progress, {
      toValue: next ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      // Height can't run on the native driver.
      useNativeDriver: false,
    }).start(({ finished }) => finished && setOpen(next));
  };

  useEffect(() => {
    if (expandNonce) slideTo(true);
  }, [expandNonce]);

  const onContentLayout = (event: LayoutChangeEvent) => {
    setContentHeight(event.nativeEvent.layout.height);
  };

  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <View style={styles.root}>
      <Pressable onPress={() => slideTo(!expanded)} style={styles.header} hitSlop={4}>
        <Ionicons name={icon} size={15} color={colors.accentLight} />
        <View style={styles.headerTexts}>
          <Text style={styles.headerText}>{title}</Text>
          {detail ? <Text style={styles.headerDetail}>{detail}</Text> : null}
        </View>
        {headerRight}
        <Animated.View style={[styles.chevron, { transform: [{ rotate }] }]}>
          <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
        </Animated.View>
      </Pressable>

      <Animated.View
        style={[
          styles.body,
          open && styles.bodyOpen,
          {
            height: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, contentHeight],
            }),
            opacity: progress,
          },
        ]}
        pointerEvents={expanded ? 'auto' : 'none'}
      >
        {/* Absolutely positioned so it lays out at its natural height. */}
        <View style={styles.content} onLayout={onContentLayout}>
          <View style={styles.divider} />
          {children}
        </View>
      </Animated.View>
    </View>
  );
}
