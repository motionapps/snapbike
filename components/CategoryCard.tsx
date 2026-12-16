import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { categoryColor, colors } from '../lib/theme';
import { styles } from './CategoryCard.styles';

/**
 * BikeOffice border-accent card: a 2px frame and a depth strip behind the
 * right edge in the category's color, with the category as a tag on top.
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
  return (
    <View style={[styles.wrap, style]}>
      <View style={[styles.depth, { backgroundColor: accent }]} />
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
    </View>
  );
}
