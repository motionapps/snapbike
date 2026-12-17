import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { Job, customerWarning } from '../lib/types';
import { bikeLabel } from '../lib/bikeLabels';
import { bookingLabel } from '../lib/bookings';
import { bikeColorHex, textColorOnBike } from './CurrentBikeBar';
import { styles as detailStyles } from './JobDetailModal.styles';
import { styles } from './JobHeader.styles';

type Props = {
  job: Job;
  onClose: () => void;
  /** Tapping the tag/customer area: edit the customer. */
  onPress: () => void;
};

/** Top of the job modal, tinted in the bike's colour. */
export function JobHeader({ job, onClose, onPress }: Props) {
  const customer = job.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : '';
  const bike = job.bike?.bike;
  const bikeText = bike
    ? [bikeLabel(bike.bike_type), bike.brand, bikeLabel(bike.color)].filter(Boolean).join(' · ')
    : '';
  const warning = customerWarning(customer);
  const booking = bookingLabel(job);
  const bikeColor = bike ? bikeColorHex(bike) : undefined;
  const textColor = bike ? textColorOnBike(bike) : colors.onAccent;
  const lightTint = textColor !== colors.onAccent;

  return (
    <View style={{ backgroundColor: bikeColor ?? colors.bg }}>
      {bikeColor && !lightTint ? <View pointerEvents="none" style={styles.headerShade} /> : null}
      <View style={[detailStyles.frame, styles.header]}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Redigera kunduppgifter"
          onPress={onPress}
          style={({ pressed }) => [styles.edit, pressed && styles.editPressed]}
        >
          {job.bikeNumber ? (
            <View style={styles.tag}>
              <Text style={styles.tagText}>#{job.bikeNumber}</Text>
            </View>
          ) : null}
          <View style={styles.info}>
            <Text style={[styles.name, { color: textColor }]} numberOfLines={2}>
              {name || 'Okänd kund'}
            </Text>
            {customer?.phone || booking || bikeText || warning ? (
              <View style={styles.meta}>
                {customer?.phone ? (
                  <Text style={[styles.detail, { color: textColor }]}>{customer.phone}</Text>
                ) : null}
                {booking ? (
                  <Text style={[styles.detail, { color: textColor }]}>{booking}</Text>
                ) : null}
                {bikeText ? (
                  <View style={styles.bikeRow}>
                    <View style={[styles.colorDot, { backgroundColor: bikeColor, borderColor: textColor }]} />
                    <Text style={[styles.detail, { color: textColor }]}>{bikeText}</Text>
                  </View>
                ) : null}
                {warning ? (
                  <View style={[styles.warningPill, lightTint && styles.lightBackground]}>
                    <Ionicons name="warning-outline" size={15} color={textColor} />
                    <Text style={[styles.warning, { color: textColor }]}>{warning}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Stäng jobbdetaljer"
          onPress={onClose}
          hitSlop={4}
          style={[styles.close, lightTint && styles.lightBackground]}
        >
          <Ionicons name="close" size={18} color={textColor} />
        </Pressable>
      </View>
    </View>
  );
}
