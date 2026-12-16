import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { bikeLabel } from '../lib/bikeLabels';
import { fetchJobs } from '../lib/supabase';
import { colors, statusColors } from '../lib/theme';
import { Job, STATUS_LABELS } from '../lib/types';
import { DropdownOption, SuggestInput } from './OptionDropdown';
import { styles as jobsStyles } from './JobsScreen.styles';
import { styles } from './TagSearch.styles';

const SEARCH_DELAY_MS = 200;

/** Active jobs first, then Klara, then Utlämnade. */
function statusRank(job: Job): number {
  if (job.status === 'delivered') return 2;
  return job.status === 'ready' ? 1 : 0;
}

function toOption(job: Job): DropdownOption {
  const name = job.customer ? `${job.customer.firstName} ${job.customer.lastName}`.trim() : '';
  const bike = job.bike?.bike;
  return {
    value: job.id,
    label: [name || 'Okänd kund', bike?.brand, bike && bikeLabel(bike.bike_type)]
      .filter(Boolean)
      .join(' · '),
    leading: <View style={[styles.statusDot, { backgroundColor: statusColors[job.status] }]} />,
    detail: STATUS_LABELS[job.status],
  };
}

/** Tag field in the browser's top nav; the jobs with that tag drop down under it. */
export function TagSearch({ onPick }: { onPick: (jobId: string) => void }) {
  const [tag, setTag] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);

  useEffect(() => {
    setJobs([]);
    if (!tag) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      fetchJobs({ bikeNumber: tag })
        .then((found) => {
          // The sort is stable, so each group stays newest first.
          if (!cancelled) setJobs(found.sort((a, b) => statusRank(a) - statusRank(b)));
        })
        .catch((err) => console.warn(err instanceof Error ? err.message : err));
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tag]);

  return (
    <View style={[jobsStyles.searchBox, styles.box]}>
      <Ionicons name="pricetag-outline" size={16} color={colors.textFaint} />
      <SuggestInput
        value={tag}
        onChangeText={(text) => setTag(text.replace(/[^0-9]/g, ''))}
        options={jobs.map(toOption)}
        filter={false}
        minChars={1}
        onPick={(jobId) => {
          setTag('');
          onPick(jobId);
        }}
        placeholder="Tag"
        keyboardType="number-pad"
        style={[jobsStyles.searchInput, styles.input]}
        containerStyle={styles.inputWrap}
        listStyle={styles.list}
      />
    </View>
  );
}
