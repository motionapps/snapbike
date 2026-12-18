import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SafeAreaInsetsContext,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { AuthView } from './components/AuthView';
import { BikeAnalysisState } from './components/BikeDetails';
import { CheckInScreen } from './components/CheckInScreen';
import { CurrentBikeBar } from './components/CurrentBikeBar';
import { InspectionScreen } from './components/InspectionScreen';
import { JobListScreen } from './components/JobListScreen';
import { JobNotesModal, NoteEntry } from './components/JobNotesModal';
import { JobsScreen } from './components/JobsScreen';
import { Message, MessageDialog } from './components/MessageDialog';
import { MessagesScreen } from './components/MessagesScreen';
import { PartOrdersProvider } from './components/PartOrders';
import { SettingsScreen } from './components/SettingsScreen';
import { StaffProvider } from './components/StaffProvider';
import { TagSearch } from './components/TagSearch';
import { AuthProvider, useAuth } from './lib/auth/AuthProvider';
import { EMPTY_STEP_EMPLOYEES, fetchStepEmployees, StepEmployees } from './lib/employees';
import { InspectionState } from './lib/inspection';
import { LoadRequest } from './lib/jobSnapshot';
import { STEP_STATUS, StepTab, stepDone } from './lib/jobSteps';
import { OrderContext } from './lib/orderContext';
import { PageVisibleContext } from './lib/pageVisible';
import { pricesFor } from './lib/prices';
import { hasSpoken, NOTHING_SPOKEN, SpokenBike, withSpoken } from './lib/spokenBike';
import { JobRef, Page, parsePath, Router, useAppRouter } from './lib/router';
import { ScrollToTopContext, ScrollToTopRequest } from './lib/scrollToTop';
import { fetchJobStatus, isStaff } from './lib/supabase';
import { readTabSession, writeTabSession } from './lib/tabSession';
import { colors } from './lib/theme';
import {
  EMPTY_COMMENTS,
  EMPTY_ORDER,
  Job,
  JobComments,
  JobListSendState,
  JobStatus,
  ItemKind,
  OrderInfo,
  Task,
} from './lib/types';
import { useAppFonts } from './lib/useAppFonts';
import { useMessageUpdates } from './lib/useMessageUpdates';
import { useRouteSync } from './lib/useRouteSync';
import { WEB_WIDE_MIN_WIDTH, webPage } from './lib/webEdge';
import { styles } from './App.styles';

type Tab = Exclude<Page, 'settings'>;

const IS_WEB = Platform.OS === 'web';

const TABS: { key: Tab; label: string; icon: string; iconActive: string }[] = [
  { key: 'jobs', label: 'Jobb', icon: 'file-tray-full-outline', iconActive: 'file-tray-full' },
  { key: 'note', label: 'Mottagning', icon: 'mic-outline', iconActive: 'mic' },
  { key: 'inspect', label: 'Besiktning', icon: 'clipboard-outline', iconActive: 'clipboard' },
  { key: 'jobList', label: 'Jobblista', icon: 'list-outline', iconActive: 'list' },
  { key: 'messages', label: 'Meddelande', icon: 'chatbubbles-outline', iconActive: 'chatbubbles' },
];

const PAGE_KEY = 'service_page';

/** The page in the URL, else the one this browser tab showed last. */
function initialPage(path: string): Page {
  const { page } = parsePath(path);
  if (page) return page;
  const saved = readTabSession(PAGE_KEY);
  if (saved === 'settings') return saved;
  return TABS.find((item) => item.key === saved)?.key ?? 'note';
}

/** How many customer messages nobody has opened. */
function UnreadBadge({ count, onIcon = false }: { count: number; onIcon?: boolean }) {
  if (count === 0) return null;
  return (
    <View style={[styles.unreadBadge, onIcon && styles.unreadBadgeOnIcon]}>
      <Text style={styles.unreadBadgeText}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

function Root({ router }: { router: Router }) {
  const insets = useSafeAreaInsets();
  // In a wide browser the tabs sit on top as a text nav, like BikeOffice's
  // header; a narrow one gets the phone's tab bar at the bottom.
  const topNav = useWindowDimensions().width >= WEB_WIDE_MIN_WIDTH && IS_WEB;
  // 'settings' is browser-only and opened from the cog, not a tab.
  const [tab, setTab] = useState<Page>(() => initialPage(router.path));
  useEffect(() => writeTabSession(PAGE_KEY, tab), [tab]);
  const { version: messagesVersion, unread } = useMessageUpdates();
  const [scrollToTop, setScrollToTop] = useState<ScrollToTopRequest>(null);
  // Every tab opens at its top; hidden tabs would otherwise keep their position.
  useLayoutEffect(() => setScrollToTop({ tab, nonce: Date.now(), animated: false }), [tab]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [inspectionTasks, setInspectionTasks] = useState<Task[]>([]);
  const [jobListSend, setJobListSend] = useState<JobListSendState | null>(null);
  const [order, setOrder] = useState<OrderInfo>(EMPTY_ORDER);
  const [itemKind, setItemKind] = useState<ItemKind | null>(null);
  const [bikeAnalysis, setBikeAnalysis] = useState<BikeAnalysisState>({
    status: 'idle',
  });
  // What a recording said about the bike goes into its empty fields, as soon as there is a bike.
  const [spokenBike, setSpokenBike] = useState<SpokenBike>(NOTHING_SPOKEN);
  useEffect(() => {
    if (bikeAnalysis.status !== 'ready' || !hasSpoken(spokenBike)) return;
    const { bike } = bikeAnalysis;
    setBikeAnalysis({ status: 'ready', bike: { ...bike, bike: withSpoken(bike.bike, spokenBike) } });
    setSpokenBike(NOTHING_SPOKEN);
  }, [bikeAnalysis, spokenBike]);
  const prices = useMemo(
    () => pricesFor(itemKind, bikeAnalysis.status === 'ready' ? bikeAnalysis.bike.bike : null),
    [itemKind, bikeAnalysis]
  );

  const [inspection, setInspection] = useState<InspectionState>({});
  const [inspectionTranscript, setInspectionTranscript] = useState('');
  const [comments, setComments] = useState<JobComments>(EMPTY_COMMENTS);
  // Comment opened from the bike bar; null when closed.
  const [barNote, setBarNote] = useState<NoteEntry[] | null>(null);
  const [holdSave, setHoldSave] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<JobStatus | null>(null);
  const [stepEmployees, setStepEmployees] = useState<StepEmployees>(EMPTY_STEP_EMPLOYEES);

  // Who did each step is read from the job whenever it becomes current. A
  // choice made before a new job had its row is kept (Ny order clears it).
  useEffect(() => {
    const id = order.bookingId;
    if (!id) return;
    let cancelled = false;
    fetchStepEmployees(id)
      .then((loaded) => {
        if (cancelled) return;
        setStepEmployees((current) => ({
          note: loaded.note ?? current.note,
          inspect: loaded.inspect ?? current.inspect,
          jobList: loaded.jobList ?? current.jobList,
        }));
      })
      .catch(() => {
        // Offline: Klar asks again.
      });
    return () => {
      cancelled = true;
    };
  }, [order.bookingId]);

  const goToJobList = useCallback(() => setTab('jobList'), []);
  const goToMessages = useCallback(() => setTab('messages'), []);
  const goToInspection = useCallback(() => setTab('inspect'), []);

  // The stored status is the truth: re-read it for the current job on every
  // tab switch (and on start), so a local copy can never be stale.
  useEffect(() => {
    const id = order.bookingId;
    if (!id) return;
    let cancelled = false;
    fetchJobStatus(id)
      .then((status) => {
        if (!cancelled && status) setCurrentStatus(status);
      })
      .catch(() => {
        // Offline: keep the status we have.
      });
    return () => {
      cancelled = true;
    };
  }, [tab, order.bookingId]);
  const [loadRequest, setLoadRequest] = useState<LoadRequest | null>(null);

  // Fades the new view in after the job modal has closed and switched tab.
  const pageFade = useRef(new Animated.Value(1)).current;
  const fadeInPage = useCallback(() => {
    pageFade.setValue(0);
    Animated.timing(pageFade, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [pageFade]);

  const startCheckIn = useCallback((job: Job) => {
    setLoadRequest({ job, nonce: Date.now(), offerBikes: true });
    setTab('note');
    fadeInPage();
  }, [fadeInPage]);

  // Edit button on the job's bike details: Mottagning with Mer information open.
  const editBikeDetails = useCallback((job: Job) => {
    setLoadRequest({ job, nonce: Date.now(), focusBikeDetails: true, offerBikes: true });
    setTab('note');
    fadeInPage();
  }, [fadeInPage]);

  // Tapping the job modal's header: Mottagning scrolled to the customer section.
  const editCustomer = useCallback((job: Job) => {
    setLoadRequest({ job, nonce: Date.now(), editCustomer: true, offerBikes: true });
    setTab('note');
    fadeInPage();
  }, [fadeInPage]);

  const startInspection = useCallback((job: Job) => {
    setLoadRequest({ job, nonce: Date.now() });
    setTab('inspect');
    fadeInPage();
  }, [fadeInPage]);

  const openJobList = useCallback((job: Job) => {
    setLoadRequest({ job, nonce: Date.now() });
    setTab('jobList');
    fadeInPage();
  }, [fadeInPage]);

  const startNewJob = useCallback(() => {
    setLoadRequest({ job: null, nonce: Date.now() });
    setTab('note');
  }, []);

  // Make a saved job the current bike without leaving the Jobb tab.
  const selectBike = useCallback((job: Job) => {
    setLoadRequest({ job, nonce: Date.now() });
  }, []);

  // Tapping the bike bar: show the current job in the Jobb tab.
  const [openJobRequest, setOpenJobRequest] = useState<{ id: string | null; nonce: number } | null>(null);
  const openCurrentJob = useCallback(() => {
    if (order.bookingId) setOpenJobRequest({ id: order.bookingId, nonce: Date.now() });
  }, [order.bookingId]);

  const [openJob, setOpenJob] = useState<JobRef | null | undefined>(undefined);
  const [message, setMessage] = useState<Message | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  useRouteSync({
    router,
    page: tab,
    setPage: setTab,
    currentJob: order.bookingId ? { id: order.bookingId, bikeNumber: order.bikeNumber } : null,
    openJob,
    ready: draftRestored,
    loadJob: selectBike,
    showJob: (id) => setOpenJobRequest({ id, nonce: Date.now() }),
    onError: (text) => setMessage({ title: 'Kunde inte öppna cykeln', text }),
  });

  // A deleted job can't stay the current bike.
  const jobDeleted = useCallback(
    (id: string) => {
      if (order.bookingId === id) setLoadRequest({ job: null, nonce: Date.now() });
    },
    [order.bookingId]
  );

  // Marking a part moves the job's status in the database; follow it here.
  const currentJobId = order.bookingId;
  const partJobStatus = useCallback(
    (id: string, status: JobStatus) => {
      if (id === currentJobId) setCurrentStatus(status);
    },
    [currentJobId]
  );

  const currentBike = bikeAnalysis.status === 'ready' ? bikeAnalysis.bike.bike : null;
  const hasCurrentBike = order.customer !== null || currentBike !== null;

  const currentBikeBar = (
    <CurrentBikeBar
      customer={order.customer}
      bike={currentBike}
      bikeNumber={order.bikeNumber}
      status={currentStatus}
      topInset={IS_WEB ? 0 : insets.top}
      compact={topNav || tab === 'settings'}
      onPress={openCurrentJob}
      comments={tab === 'note' || tab === 'inspect' || tab === 'jobList' ? comments : null}
      showCustomerComment={tab !== 'note'}
      onOpenComment={(field) =>
        setBarNote([
          field === 'customerComment'
            ? // Written by the customer when booking: read-only.
            { title: 'Kundkommentar', text: comments.customerComment }
            : { title: 'Verkstadskommentar', text: comments.mechanicComment, field },
        ])
      }
    />
  );

  return (
    <OrderContext.Provider
      value={{
        tasks,
        setTasks,
        inspectionTasks,
        setInspectionTasks,
        jobListSend,
        setJobListSend,
        order,
        setOrder,
        goToJobList,
        goToInspection,
        goToMessages,
        itemKind,
        setItemKind,
        bikeAnalysis,
        setBikeAnalysis,
        spokenBike,
        setSpokenBike,
        prices,
        inspection,
        setInspection,
        inspectionTranscript,
        setInspectionTranscript,
        comments,
        setComments,
        holdSave,
        setHoldSave,
        currentStatus,
        setCurrentStatus,
        stepEmployees,
        setStepEmployees,
      }}
    >
      <View style={[styles.root, webPage]}>
        <MessageDialog message={message} onClose={() => setMessage(null)} />
        <StatusBar style="light" />

        {topNav ? (
          <View style={styles.topNav}>
            {TABS.map((item) => {
              const isActive = tab === item.key;
              const done = item.key in STEP_STATUS && stepDone(item.key as StepTab, currentStatus);
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    if (isActive) setScrollToTop({ tab: item.key, nonce: Date.now(), animated: true });
                    else setTab(item.key);
                  }}
                  style={[styles.topNavItem, isActive && styles.topNavItemActive]}
                >
                  <Text style={[styles.topNavLabel, isActive && styles.topNavLabelActive]}>
                    {item.label}
                  </Text>
                  {done ? <Ionicons name="checkmark" size={12} color={colors.accentLight} /> : null}
                  {item.key === 'messages' ? <UnreadBadge count={unread} /> : null}
                </Pressable>
              );
            })}
            <TagSearch onPick={(id) => setOpenJobRequest({ id, nonce: Date.now() })} />
            <Pressable onPress={() => setTab('settings')} hitSlop={10}>
              <Ionicons
                name={tab === 'settings' ? 'settings' : 'settings-outline'}
                size={20}
                color={tab === 'settings' ? colors.text : colors.textFaint}
              />
            </Pressable>
          </View>
        ) : null}

        {/* Settings shows the bar in its own title row instead. */}
        {hasCurrentBike && tab !== 'settings' ? currentBikeBar : null}
        <JobNotesModal
          entries={barNote}
          listTitle=""
          onSave={(field, text) => setComments((current) => ({ ...current, [field]: text }))}
          onClose={() => setBarNote(null)}
        />

        {/* The bar already covers the status bar area, so screens skip it. */}
        <SafeAreaInsetsContext.Provider
          value={hasCurrentBike ? { ...insets, top: 0 } : insets}
        >
        <ScrollToTopContext.Provider value={scrollToTop}>
        <PartOrdersProvider jobId={currentJobId} onJobStatus={partJobStatus}>

          <Animated.View style={[styles.page, { opacity: pageFade }]}>
          <View style={[styles.page, tab !== 'note' && styles.pageHidden]}>
            <PageVisibleContext.Provider value={tab === 'note'}>
              <CheckInScreen loadRequest={loadRequest} onRestored={() => setDraftRestored(true)} />
            </PageVisibleContext.Provider>
          </View>
          <View style={[styles.page, tab !== 'inspect' && styles.pageHidden]}>
            <InspectionScreen />
          </View>
          <View style={[styles.page, tab !== 'jobList' && styles.pageHidden]}>
            <PageVisibleContext.Provider value={tab === 'jobList'}>
              <JobListScreen active={tab === 'jobList'} />
            </PageVisibleContext.Provider>
          </View>
          <View style={[styles.page, tab !== 'messages' && styles.pageHidden]}>
            <MessagesScreen active={tab === 'messages'} version={messagesVersion} />
          </View>
          <View style={[styles.page, tab !== 'jobs' && styles.pageCollapsed]}>
            <JobsScreen
              active={tab === 'jobs'}
              onStartCheckIn={startCheckIn}
              onEditBikeDetails={editBikeDetails}
              onEditCustomer={editCustomer}
              onStartInspection={startInspection}
              onOpenJobList={openJobList}
              onSelectBike={selectBike}
              onNewJob={startNewJob}
              onJobDeleted={jobDeleted}
              openRequest={openJobRequest}
              onOpenJobChange={setOpenJob}
            />
          </View>
          {IS_WEB && tab === 'settings' ? <SettingsScreen headerRight={hasCurrentBike ? currentBikeBar : null} /> : null}
          </Animated.View>
        </PartOrdersProvider>
        </ScrollToTopContext.Provider>
        </SafeAreaInsetsContext.Provider>

        {topNav ? null : (
        <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom - 22, 6) }]}>
          {TABS.map((item) => {
            const isActive = tab === item.key;
            const done = item.key in STEP_STATUS && stepDone(item.key as StepTab, currentStatus);
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  // Pressing the tab already shown scrolls it to the top.
                  if (isActive) setScrollToTop({ tab: item.key, nonce: Date.now(), animated: true });
                  else setTab(item.key);
                }}
                style={[styles.tabItem, item.key === 'jobs' && styles.tabItemNarrow]}
              >
                <View style={[styles.tabIcon, done && styles.tabIconDone]}>
                  <Ionicons
                    name={(isActive ? item.iconActive : item.icon) as never}
                    size={22}
                    color={isActive ? colors.accentLight : colors.textFaint}
                  />
                  {done ? (
                    <View style={styles.tabCheck}>
                      <Ionicons name="checkmark" size={10} color={colors.onAccent} />
                    </View>
                  ) : null}
                  {item.key === 'messages' ? <UnreadBadge count={unread} onIcon /> : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    item.key === 'messages' && styles.tabLabelSmall,
                    isActive && styles.tabLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        )}
      </View>
    </OrderContext.Provider>
  );
}

/** router: the host page's own, when embedded in BikeOffice. */
export default function App({ router }: { router?: Router }) {
  const appRouter = useAppRouter();
  const [fontsLoaded, fontError] = useAppFonts();
  // On a load error, fall back to system fonts rather than a blank app.
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AuthGate router={router ?? appRouter} />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

/** Login first; only users on the service_staff allowlist reach the app. */
function AuthGate({ router }: { router: Router }) {
  const { session, loading, signOut } = useAuth();
  const userId = session?.user.id ?? null;
  const [staff, setStaff] = useState<boolean | null>(null);

  useEffect(() => {
    setStaff(null);
    if (!userId) return;
    let cancelled = false;
    isStaff()
      .then((ok) => {
        if (!cancelled) setStaff(ok);
      })
      .catch((err) => {
        console.warn(err instanceof Error ? err.message : err);
        if (!cancelled) setStaff(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading || (userId && staff === null)) {
    return (
      <View style={[styles.root, styles.centered]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  if (!session) return <AuthView />;
  if (!staff) {
    return (
      <View style={[styles.root, styles.centered]}>
        <StatusBar style="light" />
        <Text style={styles.noAccessText}>
          {`${session.user.email ?? 'Kontot'} har inte åtkomst till BikeOffice Service.`}
        </Text>
        <Pressable onPress={() => void signOut()} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Logga ut</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <StaffProvider userId={session.user.id}>
      <Root router={router} />
    </StaffProvider>
  );
}
