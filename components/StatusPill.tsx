import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, statusColors } from '../lib/theme';
import { JOB_STATUSES, JobStatus, STATUS_LABELS } from '../lib/types';
import { useChoiceSheet } from './ChoiceSheet';
import { styles } from './StatusPill.styles';

type Props = {
  status: JobStatus;
  onChange: (status: JobStatus) => void;
  detail?: boolean;
};

/**
 * Tappable status chip with a lifecycle progress track. Opens the native
 * action sheet on iOS and a themed modal sheet on Android.
 */
export function StatusPill({ status, onChange, detail = false }: Props) {
  const stepIndex = JOB_STATUSES.indexOf(status);
  const choices = useMemo(
    () =>
      JOB_STATUSES.map((s) => ({
        key: s,
        label: STATUS_LABELS[s],
        dotColor: statusColors[s],
        selected: s === status,
      })),
    [status]
  );
  const { open, sheet } = useChoiceSheet('Ändra status', choices, (next) => {
    if (next !== status) onChange(next);
  });

  return (
    <View style={[styles.row, detail && styles.detailRow]}>
      <Pressable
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
        {JOB_STATUSES.map((s, index) => (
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

      {sheet}
    </View>
  );
}
