import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { analyzeBikePhoto, BikeData } from '../lib/bikeAnalysis';
import { EMPTY_STEP_EMPLOYEES } from '../lib/employees';
import { toJpeg } from '../lib/image';
import { classifyItemKind } from '../lib/itemKind';
import {
  emptyRemote,
  JobSnapshot,
  jobSignature,
  LoadRequest,
  RemoteJob,
  SaveStatus,
  snapshotIsEmpty,
} from '../lib/jobSnapshot';
import { analyzeTranscript, hasOpenAiKey, transcribeAudio } from '../lib/llm-communication/api';
import { useOrderContext } from '../lib/orderContext';
import { clearDraft, loadDraft, saveDraft } from '../lib/persist';
import { distinctBikes, reusedBike } from '../lib/previousJobs';
import { setTaskSide, taskFromPriceItem } from '../lib/prices';
import { heardWords, NOTHING_SPOKEN } from '../lib/spokenBike';
import { useSpokenBike } from '../lib/useSpokenBike';
import { useScrollToTop } from '../lib/scrollToTop';
import { useTaskVoiceEdit } from '../lib/taskVoiceEdit';
import { startWebSpeech, stopWebSpeech, webSpeechAvailable } from '../lib/speech';
import { STRINGS } from '../lib/strings';
import { fetchJobs, jobImageUrl, saveCustomer, saveJob, uploadJobImage } from '../lib/supabase';
import { colors } from '../lib/theme';
import {
  Customer,
  EMPTY_COMMENTS,
  EMPTY_ORDER,
  ItemKind,
  Job,
  NewProduct,
  PriceItem,
  SavedCustomer,
  Side,
  Task,
  approvedTotal,
  tasksTotal,
  uid,
} from '../lib/types';
import { webScroll, webScrollContent } from '../lib/webEdge';
import { AddTaskModal } from './AddTaskModal';
import { BikeDetails } from './BikeDetails';
import { BookingPickerModal } from './BookingPickerModal';
import { ChooseCustomerModal } from './ChooseCustomerModal';
import { CustomerSection } from './CustomerSection';
import { DoneButton, LockedBanner, StepLock, useStepLocked } from './StepDone';
import { FitPressable } from './FitPressable';
import { HeardBikeInfo } from './HeardBikeInfo';
import { InspectionGuide } from './InspectionGuide';
import { ManualBikeModal } from './ManualBikeModal';
import { MarkedText } from './MarkedText';
import { CAMERA_DENIED, Message, MessageDialog, MIC_DENIED } from './MessageDialog';
import { MicButton, MicPhase } from './MicButton';
import { PhotoCard } from './PhotoCard';
import { PreviousJobsModal } from './PreviousJobsModal';
import type { ProductChoicePatch } from './ProductChoices';
import { StepEmployeePicker } from './StepEmployee';
import { TaskCard } from './TaskCard';
import { TaskCardGrid } from './TaskCardGrid';
import { WaveText } from './WaveText';
import { styles } from './CheckInScreen.styles';

const ITEM_KIND_LABELS: Record<ItemKind, string> = {
  bike: 'Cykel',
  part: 'Lös del',
  trolley: 'Barnvagn',
  other: 'Övrigt',
};

function formatPrice(value: number): string {
  return `${value.toLocaleString('sv-SE')} kr`;
}

/** Mottagning: photo, customer, spoken notes and the agreed tasks. */
export function CheckInScreen({
  loadRequest,
  onRestored,
}: {
  loadRequest: LoadRequest | null;
  /** The auto-saved draft, if any, has been put back. */
  onRestored: () => void;
}) {
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const {
    tasks,
    setTasks,
    inspectionTasks,
    setInspectionTasks,
    setJobListSend,
    order,
    setOrder,
    itemKind,
    setItemKind,
    bikeAnalysis,
    setBikeAnalysis,
    setSpokenBike,
    prices,
    inspection,
    setInspection,
    inspectionTranscript,
    setInspectionTranscript,
    comments,
    setComments,
    holdSave,
    currentStatus,
    setCurrentStatus,
    setStepEmployees,
  } = useOrderContext();

  const { hearBike, heardBike } = useSpokenBike();

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const photoBase64 = useRef<string | null>(null);
  // Bumped per photo so a slow analysis of an old photo can't overwrite a newer one.
  const analysisRun = useRef(0);
  const [phase, setPhase] = useState<MicPhase>('idle');
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const [showAddTask, setShowAddTask] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  // Bumped when another customer is put in, so the customer fields start over from it.
  const [customerFormKey, setCustomerFormKey] = useState(0);
  const [showBookings, setShowBookings] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [showChooseCustomer, setShowChooseCustomer] = useState(false);
  const [showManualBike, setShowManualBike] = useState(false);
  // Row id of the order's customer once known, and that customer's jobs.
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerJobs, setCustomerJobs] = useState<Job[]>([]);
  const [historyMode, setHistoryMode] = useState<'jobs' | 'bikes' | null>(null);
  // The customer whose bikes have been offered, so it happens once per customer.
  const bikesOfferedFor = useRef<string | null>(null);
  // The bike came from an earlier job: a new photo must not replace its details.
  const bikeFromHistory = useRef(false);
  // What that job put in; while unchanged it goes away with its customer.
  const historyBike = useRef<{ bike: BikeData; photoUri: string | null } | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const restored = useRef(false);
  // What has been stored in Supabase for the current job. Replaced (not
  // mutated) on Ny order, so an in-flight save of the old job can't leak in.
  const remote = useRef<RemoteJob>(emptyRemote());
  // Signature of the state last saved (or loaded), to skip no-op saves.
  const lastSig = useRef('');
  // Set when a job is loaded from the Jobb tab: loading is not an edit.
  const skipNextSave = useRef(false);
  // Signature of a booking as it was opened, with any bike filled in for it. It stays
  // Bokad, unsaved, until something differs from this. markOpened: take it at the next change.
  const openedSig = useRef<string | null>(null);
  const markOpened = useRef(false);
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const scrollRef = useRef<ScrollView>(null);
  useScrollToTop('note', (animated) => scrollRef.current?.scrollTo({ y: 0, animated }));
  // Layout y of the photo section, of the bike details card inside it, and of the customer section.
  const photoSectionY = useRef(0);
  const bikeDetailsY = useRef(0);
  const customerY = useRef(0);
  // Set to expand that section and scroll its card to the top.
  const [focus, setFocus] = useState<{ section: 'bike' | 'customer'; nonce: number } | null>(null);

  const bike = bikeAnalysis.status === 'ready' ? bikeAnalysis.bike : null;
  const locked = useStepLocked('note');
  const previousJobs = customerJobs.filter((job) => job.id !== order.bookingId);
  const snapshot: JobSnapshot = {
    photoUri,
    transcript,
    tasks,
    inspectionTasks,
    customer: order.customer,
    bikeNumber: order.bikeNumber,
    bike,
    inspection,
    inspectionTranscript,
    comments,
  };
  const latest = useRef(snapshot);
  latest.current = snapshot;

  const itemKindRef = useRef(itemKind);
  itemKindRef.current = itemKind;
  const statusRef = useRef(currentStatus);
  statusRef.current = currentStatus;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  const isUntouchedBooking = useCallback(
    () => statusRef.current === 'booked' && jobSignature(latest.current) === openedSig.current,
    []
  );

  const writeDraft = useCallback(() => {
    const s = latest.current;
    const r = remote.current;
    saveDraft({
      photoUri: s.photoUri,
      itemKind: itemKindRef.current,
      bike: s.bike,
      bikeFromHistory: bikeFromHistory.current,
      transcript: s.transcript,
      inspectionTranscript: s.inspectionTranscript,
      comments: s.comments,
      tasks: s.tasks,
      inspectionTasks: s.inspectionTasks,
      order: { customer: s.customer, bikeNumber: s.bikeNumber, bookingId: r.jobId },
      inspection: s.inspection,
      imagePath: r.imagePath,
      uploadedPhotoUri: r.uploadedPhotoUri,
      customerId: r.customerId,
      customerKey: r.customerKey,
      jobStatus: statusRef.current,
      untouchedBooking: isUntouchedBooking(),
    });
  }, []);

  // Queues a Supabase save of the snapshot; saves run one at a time so the
  // first one's insert finishes before later ones update the same row.
  const persistRemote = useCallback((s: JobSnapshot, r: RemoteJob) => {
    saveChain.current = saveChain.current.then(async () => {
      const sig = jobSignature(s);
      const current = () => remote.current === r;
      if (current()) setSaveStatus('saving');
      try {
        if (s.photoUri && s.photoUri !== r.uploadedPhotoUri && !s.photoUri.startsWith('http')) {
          r.imagePath = await uploadJobImage(s.photoUri);
          r.uploadedPhotoUri = s.photoUri;
        }
        const customerKey = JSON.stringify(s.customer);
        if (customerKey !== r.customerKey) {
          r.customerId = s.customer ? await saveCustomer(s.customer, r.customerId) : null;
          r.customerKey = customerKey;
        }
        // Not when another customer has been put in meanwhile.
        if (current() && customerKey === JSON.stringify(latest.current.customer)) {
          setCustomerId(r.customerId ?? null);
        }
        r.jobId = await saveJob({
          jobId: r.jobId,
          imagePath: r.imagePath,
          transcript: s.transcript,
          inspectionTranscript: s.inspectionTranscript,
          comments: s.comments,
          tasks: s.tasks,
          inspectionTasks: s.inspectionTasks,
          customerId: r.customerId,
          bike: s.bike,
          bikeNumber: s.bikeNumber,
          inspection: s.inspection,
        });
        if (!current()) return;
        lastSig.current = sig;
        const jobId = r.jobId;
        setOrder((o) => (o.bookingId === jobId ? o : { ...o, bookingId: jobId }));
        // saveJob inserts as checked_in and moves a booking to checked_in.
        setCurrentStatus((st) => (!st || st === 'booked' ? 'checked_in' : st));
        writeDraft();
        setSaveStatus('saved');
      } catch (err) {
        if (!current()) return;
        // Force the next attempt even if nothing changes.
        lastSig.current = '';
        setSaveStatus('error');
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  }, []);

  // Changes what is stored for the current job, after the saves already queued:
  // one still running would otherwise put its own photo or customer back.
  const patchRemote = useCallback((patch: Partial<RemoteJob>) => {
    const r = remote.current;
    saveChain.current = saveChain.current.then(() => {
      Object.assign(r, patch);
    });
  }, []);

  // Saves changes that are still waiting (e.g. held by an open note) before
  // switching job.
  const flushSave = useCallback(() => {
    const s = latest.current;
    if (jobSignature(s) === lastSig.current || snapshotIsEmpty(s) || isUntouchedBooking()) return;
    persistRemote(s, remote.current);
  }, []);

  const retrySave = useCallback(() => {
    if (snapshotIsEmpty(latest.current)) return;
    persistRemote(latest.current, remote.current);
  }, []);

  // Restore an auto-saved draft on start.
  useEffect(() => {
    void (async () => {
      const draft = await loadDraft();
      if (draft) {
        let photo = draft.photoUri;
        // The camera photo lives in the cache folder, which the OS may clear, and
        // a web blob: URL dies on reload; then fall back to the uploaded copy.
        let photoGone = photo?.startsWith('blob:') ?? false;
        if (photo && Platform.OS !== 'web' && photo.startsWith('file:')) {
          const info = await FileSystem.getInfoAsync(photo).catch(() => null);
          photoGone = !info?.exists;
        }
        if (photoGone) photo = draft.imagePath ? jobImageUrl(draft.imagePath) : null;
        remote.current = {
          jobId: draft.order?.bookingId ?? null,
          imagePath: draft.imagePath ?? null,
          uploadedPhotoUri: draft.uploadedPhotoUri ?? null,
          customerId: draft.customerId,
          customerKey: draft.customerKey ?? 'null',
        };
        markOpened.current = draft.untouchedBooking ?? false;
        bikeFromHistory.current = draft.bikeFromHistory ?? false;
        bikesOfferedFor.current = draft.customerId ?? null;
        setCustomerId(draft.customerId ?? null);
        setPhotoUri(photo);
        setItemKind(draft.itemKind ?? null);
        if (draft.bike) setBikeAnalysis({ status: 'ready', bike: draft.bike });
        setTranscript(draft.transcript);
        setTasks(draft.tasks);
        setInspectionTasks(draft.inspectionTasks ?? []);
        setInspection(draft.inspection ?? {});
        setInspectionTranscript(draft.inspectionTranscript ?? '');
        setComments(draft.comments ?? EMPTY_COMMENTS);
        setCurrentStatus(draft.jobStatus ?? (draft.order?.bookingId ? 'checked_in' : null));
        // Older drafts stored customerName/customerPhone; drop those.
        setOrder({
          bikeNumber: draft.order?.bikeNumber ?? '',
          customer: draft.order?.customer ?? null,
          bookingId: draft.order?.bookingId ?? null,
        });
        setCustomerFormKey((key) => key + 1);
      }
      restored.current = true;
      onRestored();
    })();
  }, []);

  // Auto-save on every change (after any draft has been restored): to the
  // device at once, to Supabase when the edit is done. Most edits are already
  // whole steps (photo, closed modal, added task, tapped status); typing a
  // note or recording holds the save until the field is left / it finishes.
  useEffect(() => {
    if (!restored.current) return;
    const sig = jobSignature(latest.current);
    if (markOpened.current) {
      markOpened.current = false;
      openedSig.current = sig;
    }
    writeDraft();
    if (skipNextSave.current) {
      skipNextSave.current = false;
      lastSig.current = sig;
      return;
    }
    if (holdSave || phase !== 'idle') return;
    if (sig === lastSig.current || snapshotIsEmpty(latest.current) || isUntouchedBooking()) return;
    persistRemote(latest.current, remote.current);
  }, [photoUri, itemKind, bikeAnalysis, transcript, tasks, inspectionTasks, order, inspection, inspectionTranscript, comments, holdSave, phase, currentStatus]);

  const saveCustomerForm = useCallback((customer: Customer, bikeNumber: string) => {
    // Unknown until saved, so the previous customer's jobs don't show for this one.
    if (JSON.stringify(customer) !== JSON.stringify(latest.current.customer)) setCustomerId(null);
    setOrder((current) => ({ ...current, customer, bikeNumber }));
  }, []);

  // An existing customer goes on the order at once; their row needs no save.
  const pickCustomer = useCallback(({ id, customer }: SavedCustomer) => {
    patchRemote({ customerId: id, customerKey: JSON.stringify(customer) });
    setOrder((current) => ({ ...current, customer }));
    setCustomerId(id);
  }, []);

  const clearBike = useCallback(() => {
    analysisRun.current += 1;
    photoBase64.current = null;
    bikeFromHistory.current = false;
    historyBike.current = null;
    patchRemote({ imagePath: null, uploadedPhotoUri: null });
    setPhotoUri(null);
    setItemKind(null);
    setBikeAnalysis({ status: 'idle' });
  }, []);

  // Puts an earlier job's bike and photo on the order.
  const applyPreviousBike = useCallback((job: Job) => {
    if (!job.bike) return;
    const data = reusedBike(job.bike);
    const uri = jobImageUrl(job.imagePath);
    clearBike();
    patchRemote({ imagePath: job.imagePath });
    bikeFromHistory.current = true;
    historyBike.current = { bike: data, photoUri: uri };
    setPhotoUri(uri);
    setItemKind('bike');
    setBikeAnalysis({ status: 'ready', bike: data });
    setHistoryMode(null);
  }, []);

  // A customer came on the order: their only bike is filled in, several are offered.
  // A bike that staff photographed, entered or edited stays.
  const offerBikes = useCallback((jobs: Job[]) => {
    if (lockedRef.current) return;
    const { photoUri: currentPhoto, bike: currentBike } = latest.current;
    const unchangedHistoryBike =
      historyBike.current !== null &&
      historyBike.current.bike === currentBike &&
      historyBike.current.photoUri === currentPhoto;
    if ((currentPhoto || currentBike) && !unchangedHistoryBike) return;
    if (unchangedHistoryBike) clearBike();
    const bikes = distinctBikes(jobs);
    if (bikes.length === 1) {
      // Filling in an opened booking isn't staff changing it.
      markOpened.current = isUntouchedBooking();
      applyPreviousBike(bikes[0]);
    }
    // iOS can't present a modal while the booking list is still sliding away.
    if (bikes.length > 1) setTimeout(() => setHistoryMode('bikes'), Platform.OS === 'ios' ? 500 : 0);
  }, []);

  // Also when the order changes: the one just left is now an earlier job.
  useEffect(() => {
    setCustomerJobs((jobs) => jobs.filter((job) => job.customerId === customerId));
    if (!customerId) return;
    let cancelled = false;
    fetchJobs({ customerId })
      .then((jobs) => {
        if (cancelled) return;
        setCustomerJobs(jobs);
        if (bikesOfferedFor.current === customerId) return;
        bikesOfferedFor.current = customerId;
        offerBikes(jobs.filter((job) => job.id !== remote.current.jobId));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [customerId, order.bookingId]);

  // Import a booking: its customer, its tasks (before any already noted) and,
  // if the photo hasn't produced bike data, the booking's bike.
  const importBooking = useCallback((booking: Job) => {
    // From now on the booking's row is the one saved. Its customer already
    // has a row, so it is only re-saved if edited.
    remote.current.jobId = booking.id;
    remote.current.customerId = booking.customerId;
    remote.current.customerKey = JSON.stringify(booking.customer);
    setCustomerId(booking.customerId);
    // Show the job's saved photo unless a photo has already been taken.
    if (booking.imagePath) {
      const bookingPhoto = jobImageUrl(booking.imagePath);
      if (!remote.current.imagePath) remote.current.imagePath = booking.imagePath;
      setPhotoUri((current) => current ?? bookingPhoto);
    }
    setOrder((current) => ({
      ...current,
      customer: booking.customer,
      bookingId: booking.id,
      bikeNumber: booking.bikeNumber || current.bikeNumber,
    }));
    setCustomerFormKey((key) => key + 1);
    setTasks((current) => [...booking.tasks, ...current]);
    setInspectionTasks(booking.inspectionTasks ?? []);
    setInspection(booking.inspection ?? {});
    setInspectionTranscript(booking.inspectionTranscript ?? '');
    setComments({
      customerComment: booking.customerComment,
      mechanicComment: booking.mechanicComment,
    });
    setTranscript(booking.transcript);
    setCurrentStatus(booking.status);
    if (booking.bike) {
      setItemKind((current) => current ?? 'bike');
      setBikeAnalysis((current) =>
        current.status === 'ready' ? current : { status: 'ready', bike: booking.bike! }
      );
    }
    setShowBookings(false);
  }, []);

  const newOrder = useCallback(() => {
    flushSave();
    remote.current = emptyRemote();
    lastSig.current = '';
    setSaveStatus('idle');
    clearDraft();
    setCustomerId(null);
    setHistoryMode(null);
    openedSig.current = null;
    markOpened.current = false;
    bikesOfferedFor.current = null;
    bikeFromHistory.current = false;
    historyBike.current = null;
    setPhotoUri(null);
    analysisRun.current += 1;
    photoBase64.current = null;
    setItemKind(null);
    setBikeAnalysis({ status: 'idle' });
    setSpokenBike(NOTHING_SPOKEN);
    setTranscript('');
    setTranscriptOpen(false);
    setTasks([]);
    setInspectionTasks([]);
    setJobListSend(null);
    setInspection({});
    setInspectionTranscript('');
    setComments(EMPTY_COMMENTS);
    setOrder(EMPTY_ORDER);
    setCustomerFormKey((key) => key + 1);
    setCurrentStatus(null);
    setStepEmployees(EMPTY_STEP_EMPLOYEES);
    setError('');
  }, []);

  // Started from the Jobb modal: replace the current order with that job.
  useEffect(() => {
    if (!loadRequest) return;
    newOrder();
    if (loadRequest.job) {
      // A job already checked in keeps its bike as it was saved.
      const booked = loadRequest.job.status === 'booked';
      if (!booked || !loadRequest.offerBikes) bikesOfferedFor.current = loadRequest.job.customerId;
      markOpened.current = booked;
      importBooking(loadRequest.job);
      skipNextSave.current = true;
    }
    if (loadRequest.focusBikeDetails) setFocus({ section: 'bike', nonce: loadRequest.nonce });
    if (loadRequest.editCustomer) setFocus({ section: 'customer', nonce: loadRequest.nonce });
  }, [loadRequest, newOrder, importBooking]);

  // Wait for the tab to lay out and the card to expand before scrolling.
  useEffect(() => {
    if (!focus) return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y:
          focus.section === 'bike'
            ? photoSectionY.current + bikeDetailsY.current
            : customerY.current,
        animated: true,
      });
      setFocus(null);
    }, 350);
    return () => clearTimeout(timer);
  }, [focus]);

  const takePhoto = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setMessage(CAMERA_DENIED);
      return;
    }
    setError('');
    try {
      const result = await ImagePicker.launchCameraAsync({ quality: 1 });
      if (result.canceled || !result.assets[0]) return;
      const photo = await toJpeg(result.assets[0].uri, 0.7);
      setPhotoUri(photo.uri);
      photoBase64.current = photo.base64;
      if (!bikeFromHistory.current) void runPhotoAnalysis(photo.uri);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  // Jev decides what the photo shows; only a bike gets the detailed bike analysis.
  const runPhotoAnalysis = useCallback(async (uri: string) => {
    const run = ++analysisRun.current;
    setItemKind(null);
    setBikeAnalysis({ status: 'analyzing' });
    let kind: ItemKind | null = null;
    try {
      kind = await classifyItemKind(uri);
    } catch (err) {
      if (run === analysisRun.current) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }
    if (run !== analysisRun.current) return;
    setItemKind(kind);
    if (kind && kind !== 'bike') {
      setBikeAnalysis({ status: 'idle' });
      return;
    }
    void runBikeAnalysis();
  }, []);

  const runBikeAnalysis = useCallback(async () => {
    const base64 = photoBase64.current;
    const run = ++analysisRun.current;
    if (!base64) {
      setBikeAnalysis({ status: 'idle' });
      return;
    }
    setBikeAnalysis({ status: 'analyzing' });
    try {
      const { bike, tagNumber } = await analyzeBikePhoto(base64);
      if (run === analysisRun.current) {
        setBikeAnalysis({ status: 'ready', bike });
        // A tag that is already set (by hand or from the booking) is kept.
        if (tagNumber) {
          setOrder((o) => (o.bikeNumber ? o : { ...o, bikeNumber: tagNumber }));
        }
      }
    } catch (err) {
      if (run === analysisRun.current) {
        setBikeAnalysis({
          status: 'error',
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }, []);

  // Utan Whisper-nyckel: använd webbläsarens taligenkänning på webben i stället.
  const useWebSpeech = !hasOpenAiKey && webSpeechAvailable;

  const startRecording = useCallback(async () => {
    setError('');
    if (useWebSpeech) {
      try {
        startWebSpeech();
        setPhase('recording');
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
      return;
    }
    const permission = await AudioModule.requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setMessage(MIC_DENIED);
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setPhase('recording');
  }, [recorder, useWebSpeech]);

  const stopRecording = useCallback(async () => {
    try {
      setPhase('transcribing');
      let text: string;
      if (useWebSpeech) {
        text = await stopWebSpeech();
        if (!text) throw new Error('Ingen text uppfattades – försök igen.');
      } else {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
        const uri = recorder.uri;
        if (!uri) throw new Error('Ingen inspelning hittades.');
        text = await transcribeAudio(uri);
      }
      // Tasks are added to the job, so the spoken text is added too.
      setTranscript((current) => `${current} ${text}`.trim());
      setTranscriptOpen(true);

      setPhase('analyzing');
      // First what the bike has, then the jobs with the parts that fit it.
      const spoken = await hearBike(text);
      const newTasks = await analyzeTranscript(text, prices, bike?.bike ?? null, spoken);
      setTasks((current) => [...current, ...newTasks]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPhase('idle');
    }
  }, [recorder, useWebSpeech, prices, bike, hearBike]);

  const findTask = useCallback((taskId: string) => tasks.find((task) => task.id === taskId), [tasks]);
  const replaceTask = useCallback(
    (taskId: string, updated: Task) =>
      setTasks((current) => current.map((item) => (item.id === taskId ? updated : item))),
    [setTasks]
  );
  const { voiceEditId, toggleTaskVoice, voiceStateFor } = useTaskVoiceEdit({
    recorder,
    prices,
    bike: bike?.bike ?? null,
    findTask,
    onRefined: replaceTask,
    onError: setError,
    onMicDenied: () => setMessage(MIC_DENIED),
    blocked: phase !== 'idle',
  });

  const handleToggle = useCallback(() => {
    if (phase === 'recording') {
      void stopRecording();
    } else if (phase === 'idle' && !voiceEditId) {
      void startRecording();
    }
  }, [phase, startRecording, stopRecording, voiceEditId]);

  const removeTask = useCallback((taskId: string) => {
    setTasks((current) => current.filter((task) => task.id !== taskId));
  }, []);

  const addProduct = useCallback((taskId: string, product: NewProduct) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId
          ? { ...task, products: [...task.products, { ...product, id: uid() }] }
          : task
      )
    );
  }, []);

  const updateProduct = useCallback(
    (taskId: string, productId: string, price: number) => {
      setTasks((current) =>
        current.map((task) =>
          task.id === taskId
            ? {
              ...task,
              products: task.products.map((product) =>
                product.id === productId ? { ...product, price } : product
              ),
            }
            : task
        )
      );
    },
    []
  );

  const removeProduct = useCallback((taskId: string, productId: string) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId
          ? { ...task, products: task.products.filter((p) => p.id !== productId) }
          : task
      )
    );
  }, []);

  const changeChoices = useCallback((taskId: string, patch: ProductChoicePatch) => {
    setTasks((current) =>
      current.map((task) => (task.id === taskId ? { ...task, ...patch } : task))
    );
  }, []);

  const setSide = useCallback((taskId: string, side: Side) => {
    setTasks((current) =>
      current.map((task) => (task.id === taskId ? setTaskSide(task, side, bike?.bike ?? null) : task))
    );
  }, [bike]);

  const pickTask = useCallback((item: PriceItem) => {
    setTasks((current) => [...current, taskFromPriceItem(item)]);
    setShowAddTask(false);
  }, []);

  const total = tasksTotal(tasks);
  const approved = approvedTotal(tasks);
  const hasRejected = tasks.some((task) => task.approval === 'nekad');

  return (
    <View style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={webScroll}
          ref={scrollRef}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[webScrollContent, 
            styles.content,
            {
              paddingTop: Platform.OS === 'android' ? insets.top + 16 : 16,
              paddingBottom: insets.bottom + 32,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.titleRow}>
            <Text style={styles.title}>BikeOffice Service</Text>
            <Text style={styles.subtitle}>Mottagning</Text>
            {transcript || tasks.length > 0 || photoUri || bike ? (
              <Pressable onPress={newOrder} style={styles.newOrder} hitSlop={8}>
                <Ionicons name="add" size={15} color={colors.textSoft} />
                <Text style={styles.newOrderText}>Ny order</Text>
              </Pressable>
            ) : null}
          </View>

          <LockedBanner tab="note" />

          <StepLock tab="note" gap={20}>
            <StepEmployeePicker tab="note" />
          </StepLock>

          {/* Outside the lock: the customer can be corrected while Mottagning is Klar. */}
          <View
            style={styles.customerSection}
            onLayout={(e) => (customerY.current = e.nativeEvent.layout.y)}
          >
            <CustomerSection
              key={customerFormKey}
              customer={order.customer}
              bikeNumber={order.bikeNumber}
              onImportBooking={() => setShowBookings(true)}
              onSave={saveCustomerForm}
              onPickCustomer={pickCustomer}
              onShowHistory={previousJobs.length > 0 ? () => setHistoryMode('jobs') : undefined}
              expandNonce={focus?.section === 'customer' ? focus.nonce : 0}
            />
          </View>

          <View onLayout={(e) => (photoSectionY.current = e.nativeEvent.layout.y)}>
            <StepLock tab="note" gap={20}>
              <View style={styles.photoSection}>
                <PhotoCard
                  uri={photoUri}
                  onTakePhoto={takePhoto}
                  onAddManually={bike ? undefined : () => setShowManualBike(true)}
                  addedManually={!!bike}
                />
                {photoUri && itemKind && itemKind !== 'bike' ? (
                  <View style={styles.bikeDetailsCard}>
                    <Text style={styles.itemKindText}>{ITEM_KIND_LABELS[itemKind]}</Text>
                  </View>
                ) : null}
                {(photoUri || bike) && bikeAnalysis.status !== 'idle' ? (
                  <View
                    style={styles.bikeDetailsCard}
                    onLayout={(e) => (bikeDetailsY.current = e.nativeEvent.layout.y)}
                  >
                    <BikeDetails
                      key={`${customerFormKey}-${photoUri ?? 'manual'}`}
                      expandNonce={focus?.section === 'bike' ? focus.nonce : 0}
                      state={bikeAnalysis}
                      onRetry={runBikeAnalysis}
                      onChange={(bike) => setBikeAnalysis({ status: 'ready', bike })}
                    />
                  </View>
                ) : null}
              </View>
            </StepLock>
          </View>

          {/* Written by the customer when booking: read-only. */}
          {comments.customerComment.trim() ? (
            <View style={styles.transcriptBox}>
              <Text style={styles.transcriptLabel}>KUNDKOMMENTAR</Text>
              <Text style={styles.customerComment}>{comments.customerComment}</Text>
            </View>
          ) : null}

          <StepLock tab="note" gap={20}>
            <InspectionGuide />

            <MicButton
              phase={phase}
              onToggle={handleToggle}
              onHoldStart={() => {
                if (phase === 'idle') void startRecording();
              }}
              onHoldEnd={() => {
                if (phase === 'recording') void stopRecording();
              }}
            />
            <HeardBikeInfo />

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="warning-outline" size={16} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

          </StepLock>

          {/* Outside the lock: the transcript can be read while Mottagning is Klar. */}
          {transcript ? (
            <View style={styles.transcriptBox}>
              <Pressable
                onPress={() => setTranscriptOpen((open) => !open)}
                style={styles.transcriptHeader}
                hitSlop={8}
              >
                <Text style={styles.transcriptLabel}>TRANSKRIPTION</Text>
                <Ionicons
                  name={transcriptOpen ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={colors.textFaint}
                />
              </Pressable>
              {transcriptOpen ? (
                <MarkedText
                  text={transcript}
                  words={heardWords(heardBike.heard)}
                  style={styles.transcriptText}
                />
              ) : null}
              {phase === 'analyzing' ? (
                <WaveText text="Väljer arbeten…" style={styles.transcriptWaitText} />
              ) : null}
            </View>
          ) : null}

          <StepLock tab="note" gap={20}>
            {tasks.length > 0 ? (
              <View style={styles.tasksSection}>
                <Text style={styles.sectionHeading}>Jobb</Text>
                <TaskCardGrid gap={12}>
                  {tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onRemove={removeTask}
                      onAddProduct={addProduct}
                      onRemoveProduct={removeProduct}
                      onUpdateProduct={updateProduct}
                      onChangeChoices={changeChoices}
                      voiceState={voiceStateFor(task.id)}
                      onVoiceEdit={toggleTaskVoice}
                      onSetSide={setSide}
                      bike={bikeAnalysis.status === 'ready' ? bikeAnalysis.bike.bike : null}
                    />
                  ))}
                </TaskCardGrid>
              </View>
            ) : null}

            <FitPressable onPress={() => setShowAddTask(true)} style={styles.addTask}>
              <Ionicons name="add-circle-outline" size={20} color={colors.accentLight} />
              <Text style={styles.addTaskText}>{STRINGS.addActionManually}</Text>
            </FitPressable>

            {tasks.length > 0 ? (
              <View style={styles.footer}>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>
                    {hasRejected ? 'Att betala (godkänt)' : 'Totalt'}
                  </Text>
                  <View style={styles.totalValues}>
                    {hasRejected ? (
                      <Text style={styles.totalStruck}>{formatPrice(total)}</Text>
                    ) : null}
                    <Text style={styles.totalValue}>{formatPrice(approved)}</Text>
                  </View>
                </View>
              </View>
            ) : null}

          </StepLock>

          <DoneButton
            tab="note"
            alignRight
            onMissingCustomer={() => setShowChooseCustomer(true)}
          />

          {saveStatus === 'error' ? (
            <Pressable onPress={retrySave} style={styles.saveStatus}>
              <Ionicons name="cloud-offline-outline" size={16} color={colors.danger} />
              <Text style={[styles.saveStatusText, styles.saveStatusError]}>
                Kunde inte spara – tryck för att försöka igen
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <AddTaskModal
        visible={showAddTask}
        prices={prices}
        onClose={() => setShowAddTask(false)}
        onPick={pickTask}
      />
      <MessageDialog message={message} onClose={() => setMessage(null)} />
      <ChooseCustomerModal
        visible={showChooseCustomer}
        onClose={() => setShowChooseCustomer(false)}
        onImportBooking={() => setShowBookings(true)}
        onFillIn={() => setFocus({ section: 'customer', nonce: Date.now() })}
      />
      <BookingPickerModal
        visible={showBookings}
        onClose={() => setShowBookings(false)}
        onPick={importBooking}
      />
      <PreviousJobsModal
        mode={historyMode}
        jobs={previousJobs}
        onClose={() => setHistoryMode(null)}
        onUseBike={locked ? undefined : applyPreviousBike}
        onOtherBike={
          locked || (historyMode === 'jobs' && !bikeFromHistory.current)
            ? undefined
            : () => {
                if (bikeFromHistory.current) clearBike();
                setHistoryMode(null);
              }
        }
      />
      <ManualBikeModal
        visible={showManualBike}
        initial={bike}
        onClose={() => setShowManualBike(false)}
        onSave={(data) => {
          // A manual entry wins over any analysis still running.
          analysisRun.current++;
          setItemKind('bike');
          setBikeAnalysis({ status: 'ready', bike: data });
        }}
      />
    </View>
  );
}
