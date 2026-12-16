import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import type { DropdownOption } from './OptionDropdown';
import { styles } from './OptionGrid.styles';

/** The same on phones and big screens, so every option keeps its place. */
export const GRID_COLUMNS = 2;
/** Room for two columns of buttons; still fits a phone. */
export const GRID_WIDTH = 340;
/** Button, its margins and the grid's padding (OptionGrid.styles). */
export const gridHeight = (count: number) => Math.ceil(count / GRID_COLUMNS) * 54 + 10;

type Props = {
  options: DropdownOption[];
  isSelected: (option: DropdownOption) => boolean;
  /** Option outlined by the arrow keys; -1 = none. */
  highlight?: number;
  onPick: (value: string) => void;
};

/** Options as buttons in two columns; a selected one is filled and has a check instead of its leading mark. */
export function OptionGrid({ options, isSelected, highlight = -1, onPick }: Props) {
  return (
    // Pressable, so a tap between the buttons doesn't reach what's behind (e.g. the job card).
    <Pressable accessible={false} focusable={false} style={styles.grid}>
      {options.map((option, index) => {
        const selected = isSelected(option);
        return (
          <View key={option.value} style={styles.cell}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onPick(option.value)}
              style={({ pressed }) => [
                styles.button,
                selected && styles.buttonSelected,
                index === highlight && styles.buttonHighlighted,
                pressed && styles.buttonPressed,
              ]}
            >
              {/* Fixed width, so the label doesn't move when selected. */}
              <View style={styles.mark}>
                {selected ? (
                  <Ionicons name="checkmark" size={18} color={colors.onAccent} />
                ) : (
                  option.leading
                )}
              </View>
              <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
            </Pressable>
          </View>
        );
      })}
    </Pressable>
  );
}
