import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { colors, statusColors } from '../lib/theme';
import { CANCELLED_STATUSES, JOB_STATUSES, JobStatus, STATUS_LABELS } from '../lib/types';
import { DropdownAnchor, OptionDropdown, measureAnchor } from './OptionDropdown';
import { GRID_WIDTH } from './OptionGrid';
import { styles } from './StatusPill.styles';

/** Every status in lifecycle order, for pick lists. */
export const STATUS_OPTIONS = JOB_STATUSES.map((status) => ({
  value: status,
  label: STATUS_LABELS[status],
  leading: <View style={[styles.dot, { backgroundColor: statusColors[status] }]} />,
}));

const LIFECYCLE = JOB_STATUSES.filter((status) => !CANCELLED_STATUSES.includes(status));

type Props = {
  status: JobStatus;
  onChange: (status: JobStatus) => void;
  detail?: boolean;
};

/**
 * Tappable status chip with a lifecycle progress track. Opens the statuses as buttons.
 */
export function StatusPill({ status, onChange, detail = false }: Props) {
  const stepIndex = LIFECYCLE.indexOf(status);
  const { width: windowWidth } = useWindowDimensions();
  const pillRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<DropdownAnchor | null>(null);
  const open = () =>
    measureAnchor(pillRef, ({ x, y }) =>
      setAnchor({
        x: Math.max(8, Math.min(x, windowWidth - GRID_WIDTH - 8)),
        y: y + 4,
        width: GRID_WIDTH,
      })
    );

  return (
    <View style={[styles.row, detail && styles.detailRow]}>
      <Pressable
        ref={pillRef}
        accessibilityRole="button"
        onPress={open}
        hitSlop={6}
        style={({ pressed }) => [styles.pill, detail && styles.detailPill, pressed && styles.pillPressed]}
      >
        <View style={[styles.dot, { backgroundColor: statusColors[status] }]} />
        <Text style={[styles.pillText, detail && styles.detailPillText]}>{STATUS_LABELS[status]}</Text>
        <Ionicons name="chevron-expand" size={13} color={colors.textFaint} />
      </Pressable>

      <View style={[styles.track, detail && styles.detailTrack]}>
        {LIFECYCLE.map((s, index) => (
          <View
            key={s}
            style={[
              styles.segment,
              detail && styles.detailSegment,
              index <= stepIndex && { backgroundColor: statusColors[status] },
            ]}
          />
        ))}
      </View>

      <OptionDropdown
        anchor={anchor}
        options={STATUS_OPTIONS}
        value={status}
        mode="grid"
        onPick={(next) => {
          setAnchor(null);
          if (next !== status) onChange(next as JobStatus);
        }}
        onClose={() => setAnchor(null)}
      />
    </View>
  );
}
