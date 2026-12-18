import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useContext, useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, Text, View, ViewStyle } from 'react-native';
import { PageVisibleContext } from '../lib/pageVisible';
import { categoryColor, colors } from '../lib/theme';
import { styles } from './CategoryCard.styles';

/**
 * BikeOffice border-accent card: a 2px frame and a depth strip behind the
 * right edge in the category's color, with the category as a tag on top.
 * Each time its page is shown the card fades in quickly; then the strip fades
 * in, grows and glides out from behind it.
 * Approved by the customer: a green tag in the right corner.
 */
export function CategoryCard({
  category,
  approved = false,
  style,
  children,
}: {
  category: string;
  approved?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const accent = categoryColor(category);
  const pageVisible = useContext(PageVisibleContext);
  const fade = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fade.setValue(0);
    reveal.setValue(0);
    if (!pageVisible) return;
    // The card is solid before the strip starts, so the strip never shines through it.
    const animation = Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(reveal, {
        toValue: 1,
        duration: 1200,
        delay: 530,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [pageVisible, fade, reveal]);

  const translateX = reveal.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] });
  const scaleY = reveal.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  return (
    <View style={[styles.wrap, style]}>
      <Animated.View style={{ opacity: fade }}>
        <Animated.View
          style={[
            styles.depth,
            { backgroundColor: accent, opacity: reveal, transform: [{ translateX }, { scaleY }] },
          ]}
        />
        <View style={[styles.card, { borderColor: accent }]}>{children}</View>
        {category ? (
          <View style={[styles.tag, styles.categoryTag, { backgroundColor: accent }]}>
            <Text style={styles.tagText}>{category}</Text>
          </View>
        ) : null}
        {approved ? (
          <View style={[styles.tag, styles.approvedTag]}>
            <Ionicons name="checkmark-circle" size={14} color={colors.card} />
            <Text style={styles.tagText}>Godkänd av kund</Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}
