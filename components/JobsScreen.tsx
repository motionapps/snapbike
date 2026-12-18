import { Ionicons } from '@expo/vector-icons';
import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItemInfo,
  Platform,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { jobCardColumns } from '../lib/cardColumns';
import {
  deleteJob,
  fetchJobs,
  setJobStatus,
  updateJobComments,
} from '../lib/supabase';
import { syncBookings } from '../lib/bookings';
import { JobRef } from '../lib/router';
import { useScrollToTop } from '../lib/scrollToTop';
import { readTabSession, writeTabSession } from '../lib/tabSession';
import { colors } from '../lib/theme';
import { CANCELLED_STATUSES, Job, JobStatus } from '../lib/types';
import { JobCard } from './JobCard';
import { useOrderContext } from '../lib/orderContext';
import { CommentField } from './JobNotesModal';
import { JobDetailModal } from './JobDetailModal';
import { DropdownAnchor, measureAnchor, OptionDropdown } from './OptionDropdown';
import { GRID_WIDTH } from './OptionGrid';
import { STATUS_OPTIONS } from './StatusPill';
import { styles } from './JobsScreen.styles';
import { webScroll, webScrollContent } from '../lib/webEdge';

type Props = {
  active: boolean;
  onStartCheckIn: (job: Job) => void;
  onEditBikeDetails: (job: Job) => void;
  onEditCustomer: (job: Job) => void;
  onStartInspection: (job: Job) => void;
  onOpenJobList: (job: Job) => void;
  onSelectBike: (job: Job) => void;
  onNewJob: () => void;
  onJobDeleted: (id: string) => void;
  /** Opens that job's modal (id null closes it); the nonce lets the same job be opened again. */
  openRequest: { id: string | null; nonce: number } | null;
  /** The job in the modal; undefined while the list it is in is loading. */
  onOpenJobChange: (job: JobRef | null | undefined) => void;
};

const OPEN_JOB_KEY = 'service_open_job';
const BOOKING_SYNC_MS = 5 * 60 * 1000;

type Filter = 'active' | 'ready' | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'active', label: 'Aktiva' },
  { key: 'ready', label: 'Klara' },
  { key: 'all', label: 'Alla' },
];

type SortKey = 'createdDesc' | 'createdAsc' | 'sentToCustomer' | 'customerResponded';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'createdDesc', label: 'Skapad – nyast först' },
  { value: 'createdAsc', label: 'Skapad – äldst först' },
  { value: 'sentToCustomer', label: 'Senast skickad till kund' },
  { value: 'customerResponded', label: 'Senast kundsvar' },
];

const SORT_DROPDOWN_WIDTH = 240;

/** Newest first by the chosen date; jobs without that date last, newest created first. */
function sortJobs(jobs: Job[], sort: SortKey): Job[] {
  const byCreated = (a: Job, b: Job) => b.createdAt.localeCompare(a.createdAt);
  if (sort === 'createdDesc') return [...jobs].sort(byCreated);
  if (sort === 'createdAsc') return [...jobs].sort((a, b) => byCreated(b, a));
  const date = (job: Job) =>
    sort === 'sentToCustomer' ? job.sentToCustomerAt : job.customerRespondedAt;
  return [...jobs].sort((a, b) => {
    const da = date(a);
    const db = date(b);
    if (da && db) return db.localeCompare(da);
    if (da) return -1;
    if (db) return 1;
    return byCreated(a, b);
  });
}

function matchesFilter(job: Job, filter: Filter): boolean {
  if (filter === 'active') {
    return job.status !== 'ready' && job.status !== 'delivered' && !CANCELLED_STATUSES.includes(job.status);
  }
  if (filter === 'ready') return job.status === 'ready';
  return true;
}

/** Lowercased text of customer, bike and tasks, for the free-text search. */
function searchText(job: Job): string {
  const parts: string[] = [job.bookingNumber ?? ''];
  const customer = job.customer;
  if (customer) {
    // Also as it is written in Sweden: 070… for +4670….
    const national = customer.phone.replace(/^\+46/, '0');
    parts.push(customer.firstName, customer.lastName, customer.phone, national, customer.email);
  }
  const bike = job.bike?.bike;
  if (bike) {
    parts.push(bike.brand, bike.bike_type, bike.color);
  }
  for (const task of [...job.tasks, ...job.inspectionTasks]) parts.push(task.title);
  return parts.join(' ').toLowerCase();
}

export function JobsScreen({
  active,
  onStartCheckIn,
  onEditBikeDetails,
  onEditCustomer,
  onStartInspection,
  onOpenJobList,
  onSelectBike,
  onNewJob,
  onJobDeleted,
  openRequest,
  onOpenJobChange,
}: Props) {
  const insets = useSafeAreaInsets();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(() => readTabSession(OPEN_JOB_KEY));
  useEffect(() => writeTabSession(OPEN_JOB_KEY, openId), [openId]);
  const [filter, setFilter] = useState<Filter>('active');
  /** Ticked statuses replace the Aktiva/Klara/Alla filter; empty = that filter applies. */
  const [statuses, setStatuses] = useState<JobStatus[]>([]);
  const [statusAnchor, setStatusAnchor] = useState<DropdownAnchor | null>(null);
  const statusButtonRef = useRef<View>(null);
  const [sort, setSort] = useState<SortKey>('createdDesc');
  const [sortAnchor, setSortAnchor] = useState<DropdownAnchor | null>(null);
  const sortButtonRef = useRef<View>(null);
  const columns = jobCardColumns(useWindowDimensions().width);
  const listRef = useRef<FlatList<Job | null>>(null);
  useScrollToTop('jobs', (animated) => listRef.current?.scrollToOffset({ offset: 0, animated }));
  const [query, setQuery] = useState('');
  const [tagQuery, setTagQuery] = useState('');

  const visible = useMemo(() => {
    if (!jobs) return [];
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const tag = tagQuery.trim();
    const matching = jobs.filter((job) => {
      if (statuses.length ? !statuses.includes(job.status) : !matchesFilter(job, filter)) return false;
      if (tag && job.bikeNumber !== tag) return false;
      if (words.length === 0) return true;
      const text = searchText(job);
      // Phone numbers are matched without spaces or dashes too.
      const digits = text.replace(/[\s-]/g, '');
      return words.every((word) => text.includes(word) || digits.includes(word));
    });
    return sortJobs(matching, sort);
  }, [jobs, filter, statuses, query, tagQuery, sort]);

  // Empty cells fill the last row, so a lone card keeps its column width.
  const cells = useMemo<(Job | null)[]>(() => {
    const rest = visible.length % columns;
    return rest ? [...visible, ...Array<null>(columns - rest).fill(null)] : visible;
  }, [visible, columns]);

  const load = useCallback(async () => {
    try {
      setError('');
      setJobs(await fetchJobs());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    if (active) void load();
  }, [active, load]);

  // Online bookings are fetched when the tab opens and every five minutes while it is shown.
  useEffect(() => {
    if (!active) return;
    const sync = () =>
      syncBookings()
        .then((changed) => (changed ? load() : undefined))
        .catch((err) => setError(err instanceof Error ? err.message : String(err)));
    void sync();
    const timer = setInterval(sync, BOOKING_SYNC_MS);
    return () => clearInterval(timer);
  }, [active, load]);

  // A job reopened after a reload needs the list, whichever tab is shown.
  useEffect(() => {
    if (openId && !active) void load();
  }, []);

  // Opened from the bar on any tab: the list may not be loaded (or may lack the job) yet.
  useEffect(() => {
    if (!openRequest) return;
    setOpenId(openRequest.id);
    if (openRequest.id) void load();
  }, [openRequest, load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const { order, setComments, currentStatus, setCurrentStatus } = useOrderContext();

  // The current job's status is shared app state (Klar / Lås upp on any tab);
  // the list follows it at once instead of waiting for the next reload.
  useEffect(() => {
    const id = order.bookingId;
    if (!id || !currentStatus) return;
    setJobs((current) =>
      current?.some((job) => job.id === id && job.status !== currentStatus)
        ? current.map((job) => (job.id === id ? { ...job, status: currentStatus } : job))
        : current
    );
  }, [order.bookingId, currentStatus]);

  const changeStatus = useCallback(
    (id: string, status: JobStatus) => {
      // Keep the Klar marks of the current job in step.
      if (id === order.bookingId) setCurrentStatus(status);
      setJobs((current) =>
        current
          ? current.map((e) => (e.id === id ? { ...e, status } : e))
          : current
      );
      setJobStatus(id, status).catch((err) => {
        setError(err instanceof Error ? err.message : String(err));
        void load();
      });
    },
    [load, order.bookingId, setCurrentStatus]
  );

  // The database moved the job's status (a part was marked or arrived).
  const statusSynced = useCallback(
    (id: string, status: JobStatus) => {
      if (id === order.bookingId) setCurrentStatus(status);
      setJobs((current) =>
        current?.some((e) => e.id === id && e.status !== status)
          ? current.map((e) => (e.id === id ? { ...e, status } : e))
          : current
      );
    },
    [order.bookingId, setCurrentStatus]
  );

  const updateComment = useCallback(
    (id: string, field: CommentField, text: string) => {
      const job = jobs?.find((e) => e.id === id);
      if (!job) return;
      const updated = { ...job, [field]: text };
      // The current job auto-saves its own comments: keep them in step so the
      // next auto-save doesn't write the old text back.
      if (order.bookingId === id) {
        setComments((current) => ({ ...current, [field]: text }));
      }
      setJobs((current) =>
        current ? current.map((e) => (e.id === id ? updated : e)) : current
      );
      updateJobComments(id, {
        customerComment: updated.customerComment,
        mechanicComment: updated.mechanicComment,
      }).catch((err) => {
        setError(err instanceof Error ? err.message : String(err));
        void load();
      });
    },
    [jobs, load, order.bookingId, setComments]
  );

  const removeJob = useCallback(
    (id: string) => {
      setJobs((current) => (current ? current.filter((e) => e.id !== id) : current));
      deleteJob(id)
        .then(() => onJobDeleted(id))
        .catch((err) => {
          setError(err instanceof Error ? err.message : String(err));
          void load();
        });
    },
    [load, onJobDeleted]
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Job | null>) => {
      if (!item) return <View style={styles.gridCell} />;
      const card = <JobCard job={item} onChangeStatus={changeStatus} onPress={setOpenId} />;
      return columns > 1 ? <View style={styles.gridCell}>{card}</View> : card;
    },
    [changeStatus, columns]
  );

  const openDropdown = (
    ref: RefObject<View | null>,
    width: number,
    setAnchor: (anchor: DropdownAnchor) => void
  ) =>
    measureAnchor(ref, (anchor) =>
      setAnchor({
        x: Math.max(8, anchor.x + anchor.width - width),
        y: anchor.y + 4,
        width,
      })
    );

  const openJob =
    jobs?.find((job) => job.id === openId) ?? null;

  const openJobLoading = openId !== null && jobs === null;
  useEffect(() => {
    onOpenJobChange(
      openJobLoading ? undefined : openJob && { id: openJob.id, bikeNumber: openJob.bikeNumber }
    );
  }, [openJobLoading, openJob?.id, openJob?.bikeNumber]);

  // Scrolls away with the cards. An element, not a component, so the search fields keep focus.
  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Jobb</Text>
        <Text style={styles.subtitle}>
          {jobs ? `${visible.length} st` : ''}
        </Text>
        <Pressable onPress={onNewJob} style={styles.newJob} hitSlop={8}>
          <Ionicons name="add" size={20} color={colors.onAccent} />
          <Text style={styles.newJobText}>Nytt jobb</Text>
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((item) => {
          const selected = !statuses.length && filter === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                setFilter(item.key);
                setStatuses([]);
              }}
              style={[styles.filterChip, selected && styles.filterChipActive]}
            >
              <Text
                style={[styles.filterText, selected && styles.filterTextActive]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
        <View style={styles.dropdownButtons}>
          <Pressable
            ref={statusButtonRef}
            onPress={() => openDropdown(statusButtonRef, GRID_WIDTH, setStatusAnchor)}
            style={[styles.dropdownButton, statuses.length > 0 && styles.filterChipActive]}
            hitSlop={4}
          >
            <Text style={[styles.filterText, statuses.length > 0 && styles.filterTextActive]}>
              {statuses.length ? `Status (${statuses.length})` : 'Status'}
            </Text>
            <Ionicons
              name="chevron-down"
              size={16}
              color={statuses.length ? colors.onAccent : colors.textSecondary}
            />
          </Pressable>
          <Pressable
            ref={sortButtonRef}
            onPress={() => openDropdown(sortButtonRef, SORT_DROPDOWN_WIDTH, setSortAnchor)}
            style={[styles.dropdownButton, styles.sortButton]}
            hitSlop={4}
          >
            <Ionicons name="swap-vertical" size={16} color={colors.textSecondary} />
            <Text style={[styles.filterText, styles.sortText]} numberOfLines={1}>
              {SORTS.find((item) => item.value === sort)?.label}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchRow}>
        <View style={[styles.searchBox, styles.searchMain]}>
          <Ionicons name="search" size={16} color={colors.textFaint} />
          <TextInput
            style={styles.searchInput}
            placeholder="Namn, telefon, cykel…"
            placeholderTextColor={colors.textFaint}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <View style={[styles.searchBox, styles.searchTag]}>
          <Ionicons name="pricetag-outline" size={16} color={colors.textFaint} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tag"
            placeholderTextColor={colors.textFaint}
            value={tagQuery}
            onChangeText={(text) => setTagQuery(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            returnKeyType="search"
          />
        </View>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="warning-outline" size={16} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Wrapped: with a refreshControl, react-native-web puts the list's
          style on both the refresh wrapper and the list. */}
      <View style={[styles.listWrap, webScroll]}>
        <FlatList
          ref={listRef}
          // numColumns can't change on a mounted list.
          key={columns}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
          data={cells}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={[styles.listContent, webScrollContent]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={colors.accentLight}
            />
          }
          keyboardShouldPersistTaps="handled"
          // On web any scroll counts as a drag, and would blur the search fields inside the list.
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
          ListHeaderComponent={header}
          ListEmptyComponent={
            jobs === null && !error ? (
              <ActivityIndicator color={colors.accentLight} style={styles.empty} />
            ) : (
              <View style={styles.empty}>
                <Ionicons name="bicycle-outline" size={36} color={colors.textFaint} />
                <Text style={styles.emptyText}>
                  {jobs?.length ? 'Inga jobb matchar' : 'Inga sparade jobb ännu'}
                </Text>
              </View>
            )
          }
        />
      </View>

      <OptionDropdown
        anchor={statusAnchor}
        options={STATUS_OPTIONS}
        mode="grid"
        value={statuses}
        onPick={(value) => {
          const status = value as JobStatus;
          setStatuses((current) =>
            current.includes(status) ? current.filter((s) => s !== status) : [...current, status]
          );
        }}
        onClose={() => setStatusAnchor(null)}
      />

      <OptionDropdown
        anchor={sortAnchor}
        options={SORTS}
        value={sort}
        onPick={(value) => {
          setSort(value as SortKey);
          setSortAnchor(null);
        }}
        onClose={() => setSortAnchor(null)}
      />

      <JobDetailModal
        job={openJob}
        onClose={() => setOpenId(null)}
        onChangeStatus={changeStatus}
        onUpdateComment={updateComment}
        onStartCheckIn={onStartCheckIn}
        onEditBikeDetails={onEditBikeDetails}
        onEditCustomer={onEditCustomer}
        onStartInspection={onStartInspection}
        onOpenJobList={onOpenJobList}
        onSelectBike={onSelectBike}
        onDelete={removeJob}
        onStatusSynced={statusSynced}
      />
    </View>
  );
}

function keyExtractor(item: Job | null, index: number): string {
  return item?.id ?? `empty-${index}`;
}
