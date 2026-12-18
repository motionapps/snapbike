import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { isUnknownBrand } from '../lib/bikeAnalysis';
import { bikeLabel } from '../lib/bikeLabels';
import { distinctBikes } from '../lib/previousJobs';
import { jobThumbUrl } from '../lib/supabase';
import { colors, statusColors } from '../lib/theme';
import { Job, STATUS_LABELS, jobTotal } from '../lib/types';
import { webPage, webScroll, webScrollContent } from '../lib/webEdge';
import { BikeDetails } from './BikeDetails';
import { styles as sheetStyles } from './BookingPickerModal.styles';
import { bikeColorHex, textColorOnBike } from './CurrentBikeBar';
import { JobOverview } from './JobOverview';
import { styles } from './PreviousJobsModal.styles';

type Props = {
  /** jobs = the customer's history; bikes = pick which of their bikes this is; null = closed. */
  mode: 'jobs' | 'bikes' | null;
  /** Newest first. */
  jobs: Job[];
  onClose: () => void;
  /** Omitted = the order's bike can't be changed. */
  onUseBike?: (job: Job) => void;
  /** Omitted = no "Lägg till en annan cykel". */
  onOtherBike?: () => void;
};

/** The customer's earlier jobs, read-only, or just the bikes on them. */
export function PreviousJobsModal({ mode, jobs, onClose, onUseBike, onOtherBike }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  useEffect(() => setExpandedId(null), [mode]);
  const bikesOnly = mode === 'bikes';

  return (
    <Modal
      visible={mode !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[sheetStyles.sheet, webPage]}>
        <View style={sheetStyles.header}>
          <Text style={sheetStyles.heading}>{bikesOnly ? 'Välj cykel' : 'Tidigare jobb'}</Text>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            style={sheetStyles.close}
            accessibilityLabel="Stäng"
          >
            <Ionicons name="close" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
        <ScrollView
          style={webScroll}
          contentContainerStyle={[sheetStyles.listContent, webScrollContent]}
        >
          {(bikesOnly ? distinctBikes(jobs) : jobs).map((job) => {
            const expanded = expandedId === job.id;
            return (
              <View key={job.id} style={styles.card}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    bikesOnly ? onUseBike?.(job) : setExpandedId(expanded ? null : job.id)
                  }
                  style={({ pressed }) => [styles.row, pressed && sheetStyles.rowPressed]}
                >
                  <JobThumb job={job} />
                  <View style={sheetStyles.rowText}>
                    <Text style={sheetStyles.rowTitle}>
                      {bikesOnly ? bikeName(job) : jobDate(job)}
                    </Text>
                    {bikesOnly ? (
                      <Text style={sheetStyles.rowMeta}>Senast inne {jobDate(job)}</Text>
                    ) : (
                      <>
                        <View style={styles.status}>
                          <View style={[styles.dot, { backgroundColor: statusColors[job.status] }]} />
                          <Text style={sheetStyles.rowMeta}>{STATUS_LABELS[job.status]}</Text>
                        </View>
                        {job.bike ? <Text style={sheetStyles.rowMeta}>{bikeName(job)}</Text> : null}
                        <Text style={styles.total}>
                          {jobTotal(job.tasks, job.inspectionTasks).toLocaleString('sv-SE')} kr
                        </Text>
                      </>
                    )}
                  </View>
                  <Ionicons
                    name={bikesOnly ? 'chevron-forward' : expanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.textFaint}
                  />
                </Pressable>
                {expanded ? (
                  <View style={styles.details}>
                    <JobOverview job={job} readOnly />
                    {job.bike ? (
                      <BikeDetails state={{ status: 'ready', bike: job.bike }} onRetry={() => {}} />
                    ) : null}
                  </View>
                ) : null}
                {!bikesOnly && job.bike && onUseBike ? (
                  <ActionButton
                    icon="bicycle-outline"
                    label="Använd den här cykeln"
                    onPress={() => onUseBike(job)}
                  />
                ) : null}
              </View>
            );
          })}
          {onOtherBike ? (
            <View style={styles.card}>
              <ActionButton
                icon="add-circle-outline"
                label="Lägg till en annan cykel"
                onPress={onOtherBike}
              />
            </View>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const jobDate = (job: Job) =>
  new Date(job.createdAt).toLocaleDateString('sv-SE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

function bikeName(job: Job): string {
  if (!job.bike) return '';
  const { brand, bike_type, color } = job.bike.bike;
  return [isUnknownBrand(brand) ? '' : brand, bikeLabel(bike_type), bikeLabel(color)]
    .filter(Boolean)
    .join(' · ');
}

/** The job's photo, or a bike icon on the bike's colour. */
function JobThumb({ job }: { job: Job }) {
  const uri = jobThumbUrl(job.imagePath);
  if (uri) return <Image source={uri} style={styles.thumb} contentFit="cover" transition={150} />;
  const bike = job.bike?.bike;
  return (
    <View style={[styles.thumb, bike && { backgroundColor: bikeColorHex(bike) }]}>
      <Ionicons name="bicycle" size={32} color={bike ? textColorOnBike(bike) : colors.textFaint} />
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && sheetStyles.rowPressed]}
    >
      <Ionicons name={icon} size={18} color={colors.accentLight} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}
