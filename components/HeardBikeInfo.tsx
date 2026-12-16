import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { bikeSystemLabels } from '../lib/bikeLabels';
import { useSpokenBike } from '../lib/useSpokenBike';
import { colors } from '../lib/theme';
import { styles } from './HeardBikeInfo.styles';

/** "Uppfattat: 12 växlar · Shimano" under the mic; nothing until a recording has said it. */
export function HeardBikeInfo() {
  const { heardBike } = useSpokenBike();
  const labels = bikeSystemLabels(heardBike);
  if (labels.length === 0) return null;
  return (
    <View style={styles.row}>
      <Ionicons name="checkmark-circle" size={16} color={colors.ok} />
      <Text style={styles.text}>
        Uppfattat: <Text style={styles.values}>{labels.join(' · ')}</Text>
      </Text>
    </View>
  );
}
