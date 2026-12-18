import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  SILHOUETTE_IMAGES,
  markerPosition,
  silhouetteType,
} from '../lib/bikeSilhouette';
import {
  CUSTOMER_MESSAGE_MAX,
  CustomerJob,
  WORKSHOP_NAME,
  WORKSHOP_PHONE,
  canAnswerReceptionTask,
  canAnswerTask,
  changeDeadline,
  fetchCustomerJob,
  fetchCustomerMessages,
  isPreviewLocation,
  sendCustomerMessage,
  sendCustomerResponse,
} from '../lib/customerLink';
import { INSPECTION_TEMPLATE, inspectionItemsForTitle } from '../lib/inspection';
import { productImageUrl } from '../lib/productSearch';
import { jobImageUrl } from '../lib/supabase';
import { inspectionImageUrl, taskImageUrl } from '../lib/taskImages';
import { statusColors } from '../lib/theme';
import {
  CUSTOMER_STATUS_LABELS,
  Product,
  Task,
  applyPicks,
  approvedTotal,
  customerOptions,
  needsStaffPick,
  optionPriceLabel,
  pickedOption,
  splitJobList,
  taskTotal,
} from '../lib/types';
import { useAppFonts } from '../lib/useAppFonts';
import { PAGE_MAX_WIDTH, c, styles } from './CustomerView.styles';
import { MessageThread } from './MessageThread';

/** How often an open thread looks for new messages. */
const MESSAGE_POLL_MS = 15_000;

type Approval = 'godkänd' | 'nekad';

type Marker = {
  itemId: string;
  title: string;
  note: string;
  tasks: Task[];
  critical: boolean;
  position: { left: `${number}%`; top: `${number}%` };
};

const kr = (n: number) => `${n.toLocaleString('sv-SE')} kr`;

const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

/** Font size that makes "#85" about a quarter of the page wide. */
function bikeNumberSize(bikeNumber: string, windowWidth: number): number {
  const pageWidth = Math.min(windowWidth, PAGE_MAX_WIDTH);
  // A bold character is about 0.65 of the font size wide.
  return Math.round((pageWidth * 0.25) / ((bikeNumber.length + 1) * 0.65));
}

export function CustomerView({ token, preview = isPreviewLocation() }: { token: string; preview?: boolean }) {
  useAppFonts();
  const { width: windowWidth } = useWindowDimensions();
  const [job, setJob] = useState<CustomerJob | null>(null);
  const [state, setState] = useState<'loading' | 'missing' | 'ready'>('loading');
  const [decisions, setDecisions] = useState<Record<string, Approval>>({});
  /** Choice id -> picked product id. */
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [showPhoto, setShowPhoto] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<'proposal' | 'messages'>('proposal');
  const loadMessages = useCallback(() => fetchCustomerMessages(token), [token]);
  // The customer has no login and so no live updates: the open thread asks now and then.
  const [messagesVersion, setMessagesVersion] = useState(0);
  useEffect(() => {
    if (tab !== 'messages') return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') setMessagesVersion((v) => v + 1);
    }, MESSAGE_POLL_MS);
    return () => clearInterval(timer);
  }, [tab]);

  const load = async () => {
    try {
      const data = await fetchCustomerJob(token);
      if (!data) {
        setState('missing');
        return;
      }
      // The staff preview shows the current draft instead of the sent list.
      const job = preview ? { ...data, inspectionTasks: data.draftInspectionTasks } : data;
      setJob(job);
      const initial: Record<string, Approval> = {};
      const initialPicks: Record<string, string> = {};
      // Everything is approved unless the customer has denied it.
      for (const task of [...job.tasks, ...(job.inspectionTasks ?? [])]) {
        initial[task.id] = task.approval ?? 'godkänd';
        // The cheapest alternative is picked until the customer takes another.
        for (const choice of task.productChoices ?? []) {
          const picked = pickedOption(task, choice) ?? customerOptions(choice)[0];
          if (picked) initialPicks[choice.id] = picked.id;
        }
      }
      setDecisions(initial);
      setPicks(initialPicks);
      setState('ready');
    } catch {
      setState('missing');
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  // With the picked alternatives among the products, so every sum follows them.
  const receptionTasks = (job?.tasks ?? []).map((task) => applyPicks(task, picks));
  const listTasks = (job?.inspectionTasks ?? []).map((task) => applyPicks(task, picks));

  const markers = useMemo<Marker[]>(() => {
    if (!job) return [];
    const bikeType = silhouetteType(job.bike);
    const list: Marker[] = [];
    // Mottagning tasks carry no item ids: place them from their title.
    const receptionTasksFor = (itemId: string) =>
      receptionTasks.filter((t) => inspectionItemsForTitle(t.title).includes(itemId));
    for (const section of INSPECTION_TEMPLATE) {
      for (const item of section.items) {
        const result = job.inspection?.[item.id];
        const reception = receptionTasksFor(item.id);
        if (result?.status !== 'issue' && reception.length === 0) continue;
        const position = markerPosition(item.id, bikeType);
        if (!position) continue;
        const tasks = [
          ...reception,
          ...listTasks.filter((t) => t.inspectionItemIds?.includes(item.id)),
        ];
        list.push({
          itemId: item.id,
          title: item.title,
          note: result?.status === 'issue' ? result.note : '',
          tasks,
          critical: tasks.some((t) => t.severity === 'kritisk'),
          position,
        });
      }
    }
    return list;
  }, [job, picks]);

  if (state === 'loading') {
    return (
      <View style={[styles.page, styles.center]}>
        <ActivityIndicator color={c.text} />
      </View>
    );
  }

  if (state === 'missing' || !job) {
    return (
      <View style={[styles.page, styles.center]}>
        <Text style={styles.title}>Länken fungerar inte längre</Text>
        <Text style={styles.muted}>Kontakta {WORKSHOP_NAME} om du har frågor.</Text>
        <ContactButton />
      </View>
    );
  }

  const sent = job.inspectionTasks !== null;
  const receptionIds = new Set(job.tasks.map((t) => t.id));
  const answerable = (task: Task) =>
    !preview &&
    (receptionIds.has(task.id) ? canAnswerReceptionTask(job) : canAnswerTask(job, task));
  const open = [...job.tasks, ...listTasks].some(answerable);
  const deadline = job.status === 'in_progress' ? null : changeDeadline(job.respondedAt);
  const selectedMarker = markers.find((m) => m.itemId === selected) ?? null;
  const photoUrl = jobImageUrl(job.imagePath);
  const split = splitJobList(listTasks);
  const total = [...receptionTasks, ...listTasks]
    .filter((t) => decisions[t.id] !== 'nekad')
    .reduce((sum, t) => sum + taskTotal(t), 0);

  const decide = (taskId: string, approval: Approval) => {
    setMessage(null);
    setDecisions((current) => ({ ...current, [taskId]: approval }));
  };

  const pickOption = (choiceId: string, productId: string) => {
    setMessage(null);
    setPicks((current) => ({ ...current, [choiceId]: productId }));
  };

  const send = async () => {
    setSending(true);
    setMessage(null);
    try {
      const answers: Record<string, Approval> = {};
      for (const task of [...job.tasks, ...listTasks]) {
        if (answerable(task)) answers[task.id] = decisions[task.id];
      }
      await sendCustomerResponse(token, answers, picks);
      await load();
      setMessage('Tack! Vi har fått ditt svar.');
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const taskRow = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      note={(task.inspectionItemIds ?? [])
        .map((id) => job.inspection?.[id]?.note?.trim())
        .filter(Boolean)
        .join(' ')}
      decision={decisions[task.id]}
      disabled={!answerable(task)}
      onDecide={decide}
      onPickOption={pickOption}
    />
  );

  const tabs = (
    <View style={[styles.tabs, preview && styles.tabsPreview]} accessibilityRole="tablist">
      {(['proposal', 'messages'] as const).map((key) => (
        <Pressable
          key={key}
          onPress={() => setTab(key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === key }}
          style={[styles.tab, tab === key && styles.tabActive]}
        >
          <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
            {key === 'proposal' ? 'Åtgärdsförslag' : 'Meddelanden'}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  if (tab === 'messages') {
    return (
      <View style={styles.page}>
        {tabs}
        <View style={styles.messages}>
          <MessageThread
            light
            active
            own="in"
            emptyText={`Har du en fråga? Skriv till ${WORKSHOP_NAME} här.`}
            closedText={
              preview
                ? 'Här kan kunden skriva till er.'
                : job.canMessage
                  ? undefined
                  : 'Det går inte att skriva här längre. Kontakta verkstaden om du har frågor.'
            }
            maxLength={CUSTOMER_MESSAGE_MAX}
            version={messagesVersion}
            load={loadMessages}
            onSend={(body) => sendCustomerMessage(token, body)}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
    {tabs}
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {preview ? (
        <View style={styles.lockedBanner}>
          <Ionicons name="eye" size={18} color={c.text} />
          <Text style={styles.lockedBannerText}>
            Förhandsgranskning – så här ser kunden jobblistan.
          </Text>
        </View>
      ) : null}
      <View style={styles.intro}>
        {job.bikeNumber ? (
          <Text
            style={[styles.bikeNumber, { fontSize: bikeNumberSize(job.bikeNumber, windowWidth) }]}
            numberOfLines={1}
          >
            #{job.bikeNumber}
          </Text>
        ) : null}
        <View style={styles.introTexts}>
          <Text style={styles.workshop}>{WORKSHOP_NAME}</Text>
          <Text style={styles.title}>
            {job.firstName ? `Hej ${job.firstName}!` : 'Hej!'}
          </Text>
          <View style={styles.statusPill}>
            <View style={[styles.statusDot, { backgroundColor: statusColors[job.status] }]} />
            <Text style={styles.statusText}>{CUSTOMER_STATUS_LABELS[job.status]}</Text>
          </View>
        </View>
      </View>
      <Text style={styles.muted}>
        {sent
          ? `Vi har gått igenom din cykel${job.bikeNumber ? ` (nr ${job.bikeNumber})` : ''}. ` +
            'Tryck på de markerade delarna för att se vad vi hittade.'
          : 'Vi går igenom din cykel och hör av oss när besiktningen är klar.'}
      </Text>

      {sent && !open && !preview ? (
        <View style={styles.lockedBanner}>
          <Ionicons name="lock-closed" size={18} color={c.text} />
          <Text style={styles.lockedBannerText}>
            {job.status === 'customer_approved'
              ? 'Tiden för att ändra ditt svar har gått ut'
              : 'Arbetet har redan startat'}{' '}
            – kontakta verkstaden för ändringar.
          </Text>
        </View>
      ) : null}

      {sent || markers.length > 0 ? (
        <View style={styles.card}>
          <View style={styles.bikeBox}>
            {showPhoto && photoUrl ? (
              <Image source={photoUrl} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <>
                <Image
                  source={SILHOUETTE_IMAGES[silhouetteType(job.bike)]}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                />
                {markers.map((marker) => (
                  <Glow
                    key={marker.itemId}
                    marker={marker}
                    selected={marker.itemId === selected}
                    onPress={() =>
                      setSelected((s) => (s === marker.itemId ? null : marker.itemId))
                    }
                  />
                ))}
              </>
            )}
            {photoUrl ? (
              <Pressable
                onPress={() => setShowPhoto((v) => !v)}
                style={styles.eye}
                hitSlop={8}
                accessibilityLabel={showPhoto ? 'Visa markeringar' : 'Visa din cykel'}
              >
                <Ionicons name={showPhoto ? 'eye-off' : 'eye'} size={20} color={c.text} />
              </Pressable>
            ) : null}
          </View>

          {selectedMarker && !showPhoto ? (
            <View style={styles.detail}>
              <View style={styles.detailHead}>
                <Image
                  source={inspectionImageUrl(selectedMarker.itemId, selectedMarker.title)}
                  style={styles.partImage}
                  contentFit="contain"
                />
                <Text style={styles.detailTitle}>{selectedMarker.title}</Text>
              </View>
              {selectedMarker.note ? (
                <Text style={styles.muted}>{selectedMarker.note}</Text>
              ) : null}
              {selectedMarker.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  decision={decisions[task.id]}
                  disabled={!answerable(task)}
                  onDecide={decide}
                  onPickOption={pickOption}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {job.tasks.length > 0 ? (
        <Section
          title="Redan godkända vid mottagning"
          sum={receptionTasks
            .filter((t) => decisions[t.id] !== 'nekad')
            .reduce((sum, t) => sum + taskTotal(t), 0)}
        >
          {receptionTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              decision={decisions[task.id]}
              disabled={!answerable(task)}
              onDecide={decide}
              onPickOption={pickOption}
            />
          ))}
        </Section>
      ) : null}

      {split.kind === 'single' ? (
        sent ? (
          <Section
            title="Nya besiktningsanmärkningar vid besiktning"
            sum={approvedTotal(split.tasks)}
            initiallyOpen
          >
            {split.tasks.length === 0 ? (
              <Text style={styles.muted}>Inga åtgärder behövs.</Text>
            ) : (
              split.tasks.map(taskRow)
            )}
          </Section>
        ) : null
      ) : (
        <>
          <Section title="Tidigare godkänt" sum={approvedTotal(split.previous)}>
            {split.previous.map(taskRow)}
          </Section>
          <Section title="Tilläggsorder" sum={approvedTotal(split.addOn)} initiallyOpen>
            {split.addOn.map(taskRow)}
          </Section>
        </>
      )}

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Totalt</Text>
        <Text style={styles.totalValue}>{kr(total)}</Text>
      </View>

      {preview || !sent ? null : open ? (
        <>
          <Pressable
            onPress={send}
            disabled={sending}
            style={[styles.send, sending && styles.sendDisabled]}
          >
            <Text style={styles.sendText}>
              {sending ? 'Skickar…' : job.respondedAt ? 'Uppdatera svar' : 'Skicka svar'}
            </Text>
          </Pressable>
          {deadline ? (
            <Text style={[styles.muted, styles.centerText]}>
              Du kan ändra ditt svar fram till {timeFormat.format(deadline)}.
            </Text>
          ) : null}
        </>
      ) : (
        <View style={styles.locked}>
          <Text style={styles.muted}>Kontakta verkstaden för att göra ändringar.</Text>
          <ContactButton />
        </View>
      )}
      {message ? <Text style={[styles.message, styles.centerText]}>{message}</Text> : null}
    </ScrollView>
    </View>
  );
}

/** Collapsible group of tasks with its sum. */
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
    <View style={styles.card}>
      <Pressable onPress={() => setOpen((o) => !o)} style={styles.sectionHeader} hitSlop={4}>
        <Text style={styles.sectionHeaderTitle}>{title}</Text>
        <Text style={styles.sectionSum}>{kr(sum)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.textSecondary} />
      </Pressable>
      {open ? children : null}
    </View>
  );
}

function TaskRow({
  task,
  note,
  decision,
  disabled,
  onDecide,
  onPickOption,
}: {
  task: Task;
  /** The mechanic's comment from the linked inspection item(s). */
  note?: string;
  decision?: Approval;
  disabled?: boolean;
  /** Without it the task is read-only (agreed at Mottagning). */
  onDecide?: (taskId: string, approval: Approval) => void;
  onPickOption: (choiceId: string, productId: string) => void;
}) {
  const choices = (task.productChoices ?? []).filter((choice) => !needsStaffPick(choice));
  // A picked alternative is already shown among its options below.
  const optionIds = new Set(choices.flatMap((choice) => choice.options.map((o) => o.id)));
  const products = task.products.filter((product) => !optionIds.has(product.id));
  return (
    <View style={styles.task}>
      <View style={styles.taskHead}>
        <Image source={taskImageUrl(task.title, task.partId)} style={styles.partImage} contentFit="contain" />
        <Text style={styles.taskTitle}>{task.title}</Text>
        <Text style={styles.taskPrice}>{kr(taskTotal(task))}</Text>
      </View>
      {note ? <Text style={styles.muted}>{note}</Text> : null}
      {task.severity === 'kritisk' ? (
        <View style={styles.criticalBadge}>
          <Ionicons name="warning" size={14} color={c.critical} />
          <Text style={styles.criticalText}>Påverkar säkerheten</Text>
        </View>
      ) : null}
      {products.map((product) => (
        <View key={product.id} style={styles.product}>
          <ProductPhoto product={product} />
          <Text style={styles.optionName}>
            {product.quantity ? `${product.quantity} st ` : ''}
            {product.name.trim()}
          </Text>
        </View>
      ))}
      {choices.map((choice) => (
        <View key={choice.id} style={styles.options}>
          <Text style={styles.muted}>Välj {choice.part.toLowerCase()}</Text>
          {customerOptions(choice).map((product) => {
            const picked = pickedOption(task, choice)?.id === product.id;
            return (
              <Pressable
                key={product.id}
                onPress={() => onPickOption(choice.id, product.id)}
                disabled={!!disabled}
                role="radio"
                aria-checked={picked}
                style={[
                  styles.option,
                  picked && styles.optionPicked,
                  !!disabled && !picked && styles.choiceDisabled,
                ]}
              >
                <Ionicons
                  name={picked ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={picked ? c.approve : c.textSecondary}
                />
                <ProductPhoto product={product} />
                <Text style={styles.optionName}>
                  {product.quantity ? `${product.quantity} st ` : ''}
                  {product.name.trim()}
                </Text>
                <Text style={styles.optionPrice}>{optionPriceLabel(choice, product)}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      {onDecide ? (
      <View style={styles.choiceRow}>
        <Choice
          label="Godkänn"
          active={decision === 'godkänd'}
          color={c.approve}
          disabled={!!disabled}
          onPress={() => onDecide(task.id, 'godkänd')}
        />
        <Choice
          label="Neka"
          active={decision === 'nekad'}
          color={c.textSecondary}
          disabled={!!disabled}
          onPress={() => onDecide(task.id, 'nekad')}
        />
      </View>
      ) : null}
    </View>
  );
}

/** The product's photo, or a placeholder so the names stay in line. */
function ProductPhoto({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);
  const url = productImageUrl(product);
  if (!url || failed) {
    return (
      <View style={[styles.partImage, styles.photoMissing]}>
        <Ionicons name="image-outline" size={22} color={c.textSecondary} />
      </View>
    );
  }
  return (
    <Image
      source={url}
      style={styles.partImage}
      contentFit="contain"
      accessibilityLabel={product.name}
      onError={() => setFailed(true)}
    />
  );
}

function Choice({
  label,
  active,
  color,
  disabled,
  onPress,
}: {
  label: string;
  active: boolean;
  color: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.choice,
        active && { backgroundColor: color, borderColor: color },
        disabled && !active && styles.choiceDisabled,
      ]}
    >
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
    </Pressable>
  );
}

/** Pulsing red/orange glow over a part with a remark. */
function Glow({
  marker,
  selected,
  onPress,
}: {
  marker: Marker;
  selected: boolean;
  onPress: () => void;
}) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const color = marker.critical ? c.critical : c.normal;
  const size = 56;
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={marker.title}
      style={[
        styles.glowHit,
        { left: marker.position.left, top: marker.position.top, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 },
      ]}
    >
      <Animated.View
        style={[
          styles.glow,
          {
            backgroundColor: color,
            boxShadow: `0 0 18px 10px ${color}`,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.7] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.1] }) }],
          },
        ]}
      />
      <View style={[styles.glowDot, { backgroundColor: color }, selected && styles.glowDotSelected]} />
    </Pressable>
  );
}

function ContactButton() {
  if (!WORKSHOP_PHONE) return null;
  return (
    <Pressable onPress={() => Linking.openURL(`tel:${WORKSHOP_PHONE}`)} style={styles.contact}>
      <Ionicons name="call" size={16} color={c.text} />
      <Text style={styles.contactText}>{WORKSHOP_PHONE}</Text>
    </Pressable>
  );
}
