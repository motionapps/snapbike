import { Ionicons } from '@expo/vector-icons';
import { RecordingPresets, useAudioRecorder } from 'expo-audio';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { setTaskSide, taskFromPriceItem } from '../lib/prices';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shareMessage } from '../lib/customerLink';
import { sendMessageToPhone } from '../lib/messages';
import { useOrderContext } from '../lib/orderContext';
import { approveJobListVerbally, fetchJobList, fetchJobStatus, sendJobList } from '../lib/supabase';
import { STRINGS } from '../lib/strings';
import { useScrollToTop } from '../lib/scrollToTop';
import { useTaskVoiceEdit } from '../lib/taskVoiceEdit';
import { colors } from '../lib/theme';
import {
  PriceItem,
  NewProduct,
  Task,
  approvedTotal,
  applyPicks,
  hasOpenChoices,
  hasStaffPicksLeft,
  jobTotal,
  pickedOption,
  splitJobList,
  taskTotal,
  tasksTotal,
  uid,
  Side,
} from '../lib/types';
import { AddTaskModal } from './AddTaskModal';
import { CustomerPreviewModal } from './CustomerPreviewModal';
import { CategoryCard } from './CategoryCard';
import { DoneButton, LockedBanner, StepLock, useSetStepDone, useStepLocked } from './StepDone';
import { useStaff } from './StaffProvider';
import { StepEmployeePicker, useEnsureStepEmployee } from './StepEmployee';
import { Message, MessageDialog, MIC_DENIED } from './MessageDialog';
import { ChecklistRow, TaskDetailModal } from './TaskChecklist';
import { ProductChoicePatch, ProductChoices } from './ProductChoices';
import { ProductLine } from './ProductDetail';
import { TaskCard } from './TaskCard';
import { TaskCardGrid } from './TaskCardGrid';
import { styles } from './JobListScreen.styles';
import { webScroll, webScrollContent } from '../lib/webEdge';
import { FitPressable } from './FitPressable';
import { WaveText } from './WaveText';

const kr = (n: number) => `${n.toLocaleString('sv-SE')} kr`;

const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** Takes over what the customer picked on the link, also when they change it later. */
function mergePicks(task: Task, stored?: Task): Task {
  if (!stored?.approval) return task;
  const picks: Record<string, string> = {};
  for (const choice of task.productChoices ?? []) {
    const picked = pickedOption(stored, choice);
    if (picked && picked.id !== pickedOption(task, choice)?.id) picks[choice.id] = picked.id;
  }
  return applyPicks(task, picks);
}

/** Takes customer answers from the stored list for tasks still unanswered locally. */
function mergeApprovals(local: Task[], stored: Task[]): Task[] {
  const answers = new Map(stored.filter((t) => t.approval).map((t) => [t.id, t.approval]));
  let changed = false;
  const merged = local.map((task) => {
    const approval = task.approval ?? answers.get(task.id);
    const picked = mergePicks(task, stored.find((t) => t.id === task.id));
    if (picked === task && task.approval === approval) return task;
    changed = true;
    return { ...picked, approval };
  });
  return changed ? merged : local;
}

/** Mottagning tasks: the customer's stored answer wins where it differs. */
function mergeReceptionApprovals(local: Task[], stored: Task[]): Task[] {
  const answers = new Map(stored.filter((t) => t.approval).map((t) => [t.id, t.approval]));
  let changed = false;
  const merged = local.map((task) => {
    const approval = answers.get(task.id) ?? task.approval;
    const picked = mergePicks(task, stored.find((t) => t.id === task.id));
    if (picked === task && task.approval === approval) return task;
    changed = true;
    return { ...picked, approval };
  });
  return changed ? merged : local;
}

/**
 * Jobblista: the tasks from the Besiktning remarks, i.e. what the customer is
 * asked to approve. Editable until sent; after that locked until "Ändra".
 */
export function JobListScreen({ active }: { active: boolean }) {
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const {
    tasks,
    setTasks,
    inspectionTasks,
    setInspectionTasks,
    jobListSend,
    setJobListSend,
    order,
    prices,
    setCurrentStatus,
    bikeAnalysis,
  } = useOrderContext();
  const bike = bikeAnalysis.status === 'ready' ? bikeAnalysis.bike.bike : null;
  const jobId = order.bookingId;
  const { storeName } = useStaff();
  const [editing, setEditing] = useState(false);
  const editingRef = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  useScrollToTop('jobList', (animated) => scrollRef.current?.scrollTo({ y: 0, animated }));
  editingRef.current = editing;
  // The list when "Ändra" was pressed; restored by "Avbryt".
  const backup = useRef<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [smsFailed, setSmsFailed] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [showAddTask, setShowAddTask] = useState(false);
  const [previewToken, setPreviewToken] = useState<string | null>(null);

  useEffect(() => {
    setEditing(false);
    setError('');
    setSmsFailed(false);
  }, [jobId]);

  // Load the send state, and pick up customer answers, when the tab opens.
  useEffect(() => {
    if (!active || !jobId) return;
    let cancelled = false;
    fetchJobList(jobId)
      .then(({ tasks: storedTasks, inspectionTasks: stored, send }) => {
        if (cancelled) return;
        setJobListSend(send);
        setTasks((current) => mergeReceptionApprovals(current, storedTasks));
        if (!editingRef.current) setInspectionTasks((current) => mergeApprovals(current, stored));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [active, jobId, setJobListSend, setInspectionTasks, setTasks]);

  const sent = !!jobListSend?.sentAt;
  const stepLocked = useStepLocked('jobList');
  // Klar also ends an edit in progress.
  const locked = (sent && !editing) || stepLocked;
  // Mottagning Klar without remarks: the Mottagning tasks are the whole list.
  const receptionDone = useStepLocked('note');
  const receptionOnly = inspectionTasks.length === 0 && receptionDone;
  // Once sent, or with only Mottagning, the list is the work checklist.
  const checklist = (sent && locked) || receptionOnly;
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const openTask =
    [...tasks, ...inspectionTasks].find((task) => task.id === openTaskId) ?? null;

  // Checklist changes (done, note, picked product) don't touch the customer's approval.
  const patchTask = useCallback(
    (taskId: string, patch: Pick<Task, 'done' | 'note'> | ProductChoicePatch) => {
      const apply = (list: Task[]) =>
        list.map((task) => (task.id === taskId ? { ...task, ...patch } : task));
      setInspectionTasks(apply);
      setTasks(apply);
    },
    [setInspectionTasks, setTasks]
  );

  /** Checklist row, or a plain row for a task the customer said no to. */
  const renderChecklistTask = (task: Task) =>
    task.approval === 'nekad' ? (
      <TaskRow key={task.id} task={task} />
    ) : (
      <ChecklistRow
        key={task.id}
        task={task}
        bike={bike}
        onSetDone={(done) => patchTask(task.id, { done })}
        // Sent and unanswered: the customer is picking. "Ändra" takes it back.
        onChangeChoices={
          sent && !task.approval && inspectionTasks.includes(task)
            ? undefined
            : (patch) => patchTask(task.id, patch)
        }
        onOpen={() => setOpenTaskId(task.id)}
      />
    );
  const changed = editing && JSON.stringify(inspectionTasks) !== JSON.stringify(backup.current);

  // A changed task needs a new answer from the customer.
  const changeTask = useCallback(
    (taskId: string, change: (task: Task) => Task) => {
      setInspectionTasks((current) =>
        current.map((task) =>
          task.id === taskId ? { ...change(task), approval: undefined } : task
        )
      );
    },
    [setInspectionTasks]
  );

  const removeTask = useCallback(
    (taskId: string) => setInspectionTasks((current) => current.filter((t) => t.id !== taskId)),
    [setInspectionTasks]
  );

  const addProduct = useCallback(
    (taskId: string, product: NewProduct) =>
      changeTask(taskId, (task) => ({
        ...task,
        products: [...task.products, { ...product, id: uid() }],
      })),
    [changeTask]
  );

  const updateProduct = useCallback(
    (taskId: string, productId: string, price: number) =>
      changeTask(taskId, (task) => ({
        ...task,
        products: task.products.map((p) => (p.id === productId ? { ...p, price } : p)),
      })),
    [changeTask]
  );

  const removeProduct = useCallback(
    (taskId: string, productId: string) =>
      changeTask(taskId, (task) => ({
        ...task,
        products: task.products.filter((p) => p.id !== productId),
      })),
    [changeTask]
  );

  const changeChoices = useCallback(
    (taskId: string, patch: ProductChoicePatch) =>
      changeTask(taskId, (task) => ({ ...task, ...patch })),
    [changeTask]
  );

  const setSide = useCallback(
    (taskId: string, side: Side) => changeTask(taskId, (task) => setTaskSide(task, side, bike)),
    [changeTask, bike]
  );

  // Mottagning tasks are edited here too; they were agreed at Mottagning, so
  // a change keeps their approval.
  const changeReceptionTask = useCallback(
    (taskId: string, change: (task: Task) => Task) =>
      setTasks((current) => current.map((task) => (task.id === taskId ? change(task) : task))),
    [setTasks]
  );

  // Voice edit works on both lists: a Mottagning task keeps its approval, a
  // remark task needs a new answer from the customer.
  const findTask = useCallback(
    (taskId: string) => [...tasks, ...inspectionTasks].find((task) => task.id === taskId),
    [tasks, inspectionTasks]
  );
  const replaceTask = useCallback(
    (taskId: string, updated: Task) =>
      tasks.some((task) => task.id === taskId)
        ? changeReceptionTask(taskId, () => updated)
        : changeTask(taskId, () => updated),
    [tasks, changeReceptionTask, changeTask]
  );
  const { toggleTaskVoice, voiceStateFor } = useTaskVoiceEdit({
    recorder,
    prices,
    bike,
    findTask,
    onRefined: replaceTask,
    onError: setError,
    onMicDenied: () => setMessage(MIC_DENIED),
  });

  const receptionHandlers = {
    onSetSide: (taskId: string, side: Side) =>
      changeReceptionTask(taskId, (task) => setTaskSide(task, side, bike)),
    onRemove: (taskId: string) => setTasks((current) => current.filter((t) => t.id !== taskId)),
    onAddProduct: (taskId: string, product: NewProduct) =>
      changeReceptionTask(taskId, (task) => ({
        ...task,
        products: [...task.products, { ...product, id: uid() }],
      })),
    onUpdateProduct: (taskId: string, productId: string, price: number) =>
      changeReceptionTask(taskId, (task) => ({
        ...task,
        products: task.products.map((p) => (p.id === productId ? { ...p, price } : p)),
      })),
    onRemoveProduct: (taskId: string, productId: string) =>
      changeReceptionTask(taskId, (task) => ({
        ...task,
        products: task.products.filter((p) => p.id !== productId),
      })),
    onChangeChoices: (taskId: string, patch: ProductChoicePatch) =>
      changeReceptionTask(taskId, (task) => ({ ...task, ...patch })),
  };

  const setApproval = useCallback(
    (taskId: string, approval: 'godkänd' | 'nekad' | undefined) =>
      setInspectionTasks((current) =>
        current.map((task) => (task.id === taskId ? { ...task, approval } : task))
      ),
    [setInspectionTasks]
  );

  const pickTask = useCallback(
    (item: PriceItem) => {
      setInspectionTasks((current) => [...current, taskFromPriceItem(item)]);
      setShowAddTask(false);
    },
    [setInspectionTasks]
  );

  const startEdit = () => {
    backup.current = inspectionTasks;
    setEditing(true);
  };

  const cancelEdit = () => {
    setInspectionTasks(backup.current);
    setEditing(false);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setSmsFailed(false);
    try {
      await action();
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  // The list is already saved as sent, so a failed SMS must not undo that.
  const sendJobListSms = async () => {
    if (!jobListSend) return;
    try {
      const delivered = await sendMessageToPhone(
        order.customer?.phone ?? '',
        shareMessage(order.customer?.firstName ?? '', storeName, jobListSend.shareToken),
        jobId
      );
      if (delivered) return;
      setError('Jobblistan är sparad, men kunden saknar telefonnummer – inget SMS skickades.');
    } catch (err) {
      setError(`Jobblistan är sparad, men SMS:et skickades inte. ${err instanceof Error ? err.message : String(err)}`);
    }
    setSmsFailed(true);
  };

  const send = () =>
    run(async () => {
      if (!jobId || !jobListSend) return;
      const sentAt = await sendJobList(jobId, inspectionTasks);
      setJobListSend((current) =>
        current
          ? { ...current, sentTasks: inspectionTasks, sentAt, verbalApprovalAt: null }
          : current
      );
      // Sending may move the job to Besiktigad.
      const status = await fetchJobStatus(jobId);
      if (status) setCurrentStatus(status);
      await sendJobListSms();
    });

  const approveVerbally = () =>
    run(async () => {
      if (!jobId) return;
      const approved = inspectionTasks.map((task) =>
        task.approval ? task : { ...task, approval: 'godkänd' as const }
      );
      const verbalApprovalAt = await approveJobListVerbally(jobId, approved);
      setInspectionTasks(approved);
      setJobListSend((current) =>
        current ? { ...current, sentTasks: approved, verbalApprovalAt } : current
      );
      // The approval moves the job to Godkänd av kund.
      const status = await fetchJobStatus(jobId);
      if (status) setCurrentStatus(status);
    });

  const preview = () => {
    if (jobListSend) setPreviewToken(jobListSend.shareToken);
  };

  // The customer sees both lists and picks among the alternatives themselves; a
  // verbal approval has no such step, so there every part must be picked first.
  const staffPicksLeft = hasStaffPicksLeft([...tasks, ...inspectionTasks]);
  const choicesOpen = hasOpenChoices([...tasks, ...inspectionTasks]);
  const split = splitJobList(inspectionTasks);
  const renderTask = (task: Task) =>
    checklist ? (
      renderChecklistTask(task)
    ) : locked ? (
      <TaskRow key={task.id} task={task} />
    ) : (
      <TaskCard
        key={task.id}
        task={task}
        onRemove={removeTask}
        onAddProduct={addProduct}
        onRemoveProduct={removeProduct}
        onUpdateProduct={updateProduct}
        onChangeChoices={changeChoices}
        onSetApproval={sent ? setApproval : undefined}
        onSetSide={setSide}
        voiceState={voiceStateFor(task.id)}
        onVoiceEdit={toggleTaskVoice}
        bike={bike}
      />
    );

  const renderReceptionTask = (task: Task) =>
    checklist ? (
      renderChecklistTask(task)
    ) : locked ? (
      <TaskRow key={task.id} task={task} />
    ) : (
      <TaskCard
        key={task.id}
        task={task}
        bike={bike}
        voiceState={voiceStateFor(task.id)}
        onVoiceEdit={toggleTaskVoice}
        {...receptionHandlers}
      />
    );

  // Cards go side by side on big screens.
  const cardGrid = (items: ReactNode[]) => <TaskCardGrid gap={16}>{items}</TaskCardGrid>;

  const statusText = jobListSend?.verbalApprovalAt
    ? `Muntligt godkänt ${timeFormat.format(new Date(jobListSend.verbalApprovalAt))}`
    : jobListSend?.sentAt
      ? `Skickad ${timeFormat.format(new Date(jobListSend.sentAt))}`
      : 'Inte skickad till kund';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView style={webScroll}
        ref={scrollRef}
        contentContainerStyle={[webScrollContent, styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Jobblista</Text>
            <Text style={styles.subtitle}>{statusText}</Text>
            {locked && !stepLocked ? (
              <Pressable onPress={startEdit} style={styles.editButton} hitSlop={8}>
                <Ionicons name="create-outline" size={15} color={colors.text} />
                <Text style={styles.editButtonText}>Ändra</Text>
              </Pressable>
            ) : null}
          </View>
          <LockedBanner tab="jobList" style={styles.lockedBanner} />
        </View>
        <StepLock tab="jobList" gap={16}>
        <StepEmployeePicker tab="jobList" />
        {inspectionTasks.length === 0 && !receptionOnly ? (
          <Text style={styles.empty}>
            Markera Mottagning som Klar, eller skapa jobblistan från anmärkningarna under Besiktning.
          </Text>
        ) : null}

        {tasks.length > 0 ? (
          // Open: this is what the mechanic works from (closed only for the customer).
          <Section title="Redan godkända vid mottagning" sum={tasksTotal(tasks)} initiallyOpen>
            {cardGrid(tasks.map(renderReceptionTask))}
          </Section>
        ) : null}

        {split.kind === 'single' ? (
          split.tasks.length > 0 ? (
            <Section
              title="Nya besiktningsanmärkningar vid besiktning"
              sum={approvedTotal(split.tasks)}
              initiallyOpen
            >
              {cardGrid(split.tasks.map(renderTask))}
            </Section>
          ) : null
        ) : (
          <>
            <Section title="Tidigare godkänt" sum={approvedTotal(split.previous)}>
              {cardGrid(split.previous.map(renderTask))}
            </Section>
            <Section title="Tilläggsorder" sum={approvedTotal(split.addOn)} initiallyOpen>
              {cardGrid(split.addOn.map(renderTask))}
            </Section>
          </>
        )}

        {!locked ? (
          <Pressable onPress={() => setShowAddTask(true)} style={styles.addTask}>
            <Ionicons name="add-circle-outline" size={20} color={colors.accentLight} />
            <Text style={styles.addTaskText}>{STRINGS.addActionManually}</Text>
          </Pressable>
        ) : null}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Totalt</Text>
          <Text style={styles.totalValue}>{kr(jobTotal(tasks, inspectionTasks))}</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="warning-outline" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
            {smsFailed && !editing ? (
              <Pressable onPress={() => run(sendJobListSms)} disabled={busy} style={styles.editButton} hitSlop={8}>
                <Ionicons name="refresh" size={15} color={colors.text} />
                <Text style={styles.editButtonText}>Försök igen</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {inspectionTasks.length > 0 ? (
          <View style={styles.actions}>
            {busy ? <ActivityIndicator color={colors.textSecondary} /> : null}
            {(staffPicksLeft && !sent) || (choicesOpen && changed) ? (
              <View style={styles.errorBox}>
                <Ionicons name="warning-outline" size={16} color={colors.danger} />
                <Text style={styles.errorText}>
                  {staffPicksLeft
                    ? 'Välj komponent där kunden inte har minst två alternativ med pris, innan jobblistan skickas.'
                    : 'Välj komponent på alla jobb för att kunna godkänna muntligt. Skickar du listan väljer kunden själv.'}
                </Text>
              </View>
            ) : null}
            {changed ? (
              <>
                <PrimaryButton label="Skicka igen" icon="send" disabled={busy || staffPicksLeft} fit onPress={send} />
                <SecondaryButton
                  label="Muntligt godkänt av kund"
                  icon="call-outline"
                  disabled={busy || choicesOpen}
                  fit
                  onPress={approveVerbally}
                />
              </>
            ) : null}
            <View style={styles.actionRow}>
              <View style={styles.actionRowItem}>
                <SecondaryButton
                  label="Förhandsgranska"
                  icon="eye-outline"
                  disabled={!jobListSend}
                  onPress={preview}
                />
              </View>
              {!sent ? (
                <View style={styles.actionRowItem}>
                  <PrimaryButton
                    label={jobId ? 'Skicka till kund' : 'Sparar…'}
                    icon="send"
                    disabled={busy || !jobListSend || staffPicksLeft}
                    onPress={send}
                  />
                </View>
              ) : null}
            </View>
            {editing ? (
              <Pressable onPress={cancelEdit} disabled={busy} style={styles.cancel} hitSlop={8}>
                <Text style={styles.cancelText}>Avbryt</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        </StepLock>

        <ReadyRow />
      </ScrollView>

      <TaskDetailModal
        task={openTask}
        onClose={() => setOpenTaskId(null)}
        onChange={patchTask}
      />
      <AddTaskModal
        visible={showAddTask}
        prices={prices}
        onClose={() => setShowAddTask(false)}
        onPick={pickTask}
      />
      <MessageDialog message={message} onClose={() => setMessage(null)} />
      <CustomerPreviewModal token={previewToken} onClose={() => setPreviewToken(null)} />
    </View>
  );
}

/**
 * Klar on the Jobblista: the bike is ready. "Skicka klarmeddelande" (on by
 * default) also messages the customer and then shows the message in Meddelanden.
 * Once Klar it is the unlock button, plus what went wrong if the message wasn't sent.
 */
function ReadyRow() {
  const { order, goToMessages } = useOrderContext();
  const { storeName } = useStaff();
  const locked = useStepLocked('jobList');
  const setStepDone = useSetStepDone('jobList');
  const ensureStepEmployee = useEnsureStepEmployee('jobList');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [smsError, setSmsError] = useState('');
  const jobId = order.bookingId;

  useEffect(() => {
    setNotify(true);
    setError('');
    setSmsError('');
  }, [jobId]);

  // The bike is already Klar, so a failed message must not undo that.
  const sendReadyMessage = async () => {
    setBusy(true);
    setSmsError('');
    try {
      const name = order.customer?.firstName.trim();
      const delivered = await sendMessageToPhone(
        order.customer?.phone ?? '',
        `Hej${name ? ` ${name}` : ''}! Din cykel är klar och kan hämtas hos ${storeName}. Välkommen!`,
        jobId
      );
      if (delivered) goToMessages();
      else setSmsError('Cykeln är klar, men kunden saknar telefonnummer – inget meddelande skickades.');
    } catch (err) {
      setSmsError(
        `Cykeln är klar, men klarmeddelandet skickades inte. ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setBusy(false);
    }
  };

  const markReady = async () => {
    setBusy(true);
    setError('');
    try {
      // Klar needs to know who did the work; Avbryt in the picker stops here.
      if (!(await ensureStepEmployee())) return;
      await setStepDone(true);
      if (notify) await sendReadyMessage();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (locked) {
    return (
      <View style={styles.readyWrap}>
        {busy ? <ActivityIndicator color={colors.textSecondary} /> : null}
        {smsError ? (
          <View style={styles.errorBox}>
            <Ionicons name="warning-outline" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{smsError}</Text>
            <Pressable onPress={sendReadyMessage} disabled={busy} style={styles.editButton} hitSlop={8}>
              <Ionicons name="refresh" size={15} color={colors.text} />
              <Text style={styles.editButtonText}>Försök igen</Text>
            </Pressable>
          </View>
        ) : null}
        <DoneButton tab="jobList" />
      </View>
    );
  }

  return (
    <View style={styles.readyWrap}>
      <View style={styles.readyRow}>
        <Pressable
          onPress={() => setNotify((n) => !n)}
          style={styles.notifyToggle}
          hitSlop={8}
        >
          <Ionicons
            name={notify ? 'checkbox' : 'square-outline'}
            size={22}
            color={notify ? colors.accentLight : colors.textFaint}
          />
          <Text style={styles.notifyText}>Skicka klarmeddelande</Text>
        </Pressable>
        <Pressable
          onPress={markReady}
          disabled={!jobId || busy}
          style={({ pressed }) => [
            styles.readyButton,
            (!jobId || busy) && styles.buttonDisabled,
            pressed && styles.readyButtonPressed,
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <>
              <Ionicons name="checkmark" size={18} color={colors.onAccent} />
              <Text style={styles.readyButtonText}>Klar</Text>
            </>
          )}
        </Pressable>
      </View>
      {error ? <Text style={styles.readyError}>{error}</Text> : null}
    </View>
  );
}

function Section({
  title,
  sum,
  initiallyOpen = false,
  children,
}: {
  title: string;
  sum: number;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.section}>
      <Pressable onPress={() => setOpen((o) => !o)} style={styles.sectionHeader} hitSlop={4}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSum}>{kr(sum)}</Text>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.textSecondary}
        />
      </Pressable>
      {open ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
}

/** Read-only task: Mottagning tasks, and the Jobblista while locked. */
function TaskRow({ task }: { task: Task }) {
  const rejected = task.approval === 'nekad';
  return (
    <CategoryCard
      category={task.category}
      approved={task.approval === 'godkänd'}
      style={rejected && styles.rowRejected}
    >
      <View style={styles.row}>
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, rejected && styles.struck]}>{task.title}</Text>
          {task.products.map((product) => (
            <ProductLine key={product.id} product={product}>
              <Text style={styles.rowProduct}>{product.name}</Text>
            </ProductLine>
          ))}
          {rejected ? null : <ProductChoices task={task} bike={null} />}
        </View>
        {rejected ? <Text style={[styles.rowBadge, styles.badgeRejected]}>NEKAD</Text> : null}
        <Text style={[styles.rowPrice, rejected && styles.struck]}>{kr(taskTotal(task))}</Text>
      </View>
    </CategoryCard>
  );
}

/** On hover the icon flies away up to the right and the label waves; both reset on leave. */
function PrimaryButton({
  label,
  icon,
  disabled,
  fit,
  onPress,
}: {
  label: string;
  icon: string;
  disabled?: boolean;
  /** Standalone (not in a row): fitted and centered on wider screens. */
  fit?: boolean;
  onPress: () => void;
}) {
  const Button = fit ? FitPressable : Pressable;
  const [hovered, setHovered] = useState(false);
  const flying = hovered && !disabled;
  const flight = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(flight, {
      toValue: flying ? 1 : 0,
      duration: flying ? 600 : 250,
      easing: flying ? Easing.in(Easing.quad) : Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [flight, flying]);

  return (
    <Button
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      disabled={disabled}
      style={[styles.primary, disabled && styles.buttonDisabled]}
    >
      <Animated.View
        style={{
          opacity: flight.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: flight.interpolate({ inputRange: [0, 1], outputRange: [0, 60] }) },
            { translateY: flight.interpolate({ inputRange: [0, 1], outputRange: [0, -60] }) },
            {
              rotate: flight.interpolate({
                inputRange: [0, 0.2, 1],
                outputRange: ['0deg', '-45deg', '-45deg'],
              }),
            },
          ],
        }}
      >
        <Ionicons name={icon as never} size={18} color={colors.onAccent} />
      </Animated.View>
      {flying ? (
        <WaveText text={label} style={styles.primaryText} restOpacity={1} />
      ) : (
        <Text style={styles.primaryText}>{label}</Text>
      )}
    </Button>
  );
}

function SecondaryButton({
  label,
  icon,
  disabled,
  fit,
  onPress,
}: {
  label: string;
  icon: string;
  disabled?: boolean;
  /** Standalone (not in a row): fitted and centered on wider screens. */
  fit?: boolean;
  onPress: () => void;
}) {
  const Button = fit ? FitPressable : Pressable;
  return (
    <Button
      onPress={onPress}
      disabled={disabled}
      style={[styles.secondary, disabled && styles.buttonDisabled]}
    >
      <Ionicons name={icon as never} size={18} color={colors.text} />
      <Text style={styles.secondaryText}>{label}</Text>
    </Button>
  );
}
