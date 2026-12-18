import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Conversation,
  customerIdByPhone,
  fetchConversations,
  fetchThread,
  sendMessage,
} from '../lib/messages';
import { useOrderContext } from '../lib/orderContext';
import { useScrollToTop } from '../lib/scrollToTop';
import { colors } from '../lib/theme';
import { customerHasPhone } from '../lib/types';
import { MessageThread, formatTime } from './MessageThread';
import { styles } from './MessagesScreen.styles';
import { webScroll, webScrollContent } from '../lib/webEdge';

/**
 * Meddelanden: with a current bike, the conversation with its customer;
 * without one, every conversation, latest message first.
 */
export function MessagesScreen({ active }: { active: boolean }) {
  const insets = useSafeAreaInsets();
  const { order, bikeAnalysis } = useOrderContext();
  const customer = order.customer;
  const hasCurrentBike = customer !== null || bikeAnalysis.status === 'ready';
  const activePhone = customerHasPhone(customer) ? customer!.phone : '';

  // Thread opened from the overview (only used when no bike is current).
  const [opened, setOpened] = useState<{ customerId: string; name: string } | null>(null);
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [lookupDone, setLookupDone] = useState(false);

  useEffect(() => {
    setOpened(null);
  }, [hasCurrentBike]);

  useEffect(() => {
    if (!active || !activePhone) return;
    let cancelled = false;
    setLookupDone(false);
    customerIdByPhone(activePhone)
      .then((id) => {
        if (!cancelled) setActiveCustomerId(id);
      })
      .catch(() => {
        if (!cancelled) setActiveCustomerId(null);
      })
      .finally(() => {
        if (!cancelled) setLookupDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, [active, activePhone]);

  const topPadding = Platform.OS === 'android' ? insets.top + 16 : insets.top + 8;

  if (hasCurrentBike) {
    const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() || 'Kund' : '';
    return (
      <View style={styles.root}>
        <View style={[styles.titleRow, { paddingTop: topPadding }]}>
          <Text style={styles.title}>Meddelanden</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{name}</Text>
        </View>
        {!customer ? (
          <Text style={styles.empty}>Cykeln har ingen kund.</Text>
        ) : !activePhone ? (
          <Text style={styles.empty}>Kunden saknar telefonnummer.</Text>
        ) : !lookupDone ? (
          <ActivityIndicator color={colors.textSecondary} style={styles.loader} />
        ) : !activeCustomerId ? (
          <Text style={styles.empty}>Spara kunden först för att kunna skicka meddelanden.</Text>
        ) : (
          <Thread customerId={activeCustomerId} jobId={order.bookingId} active={active} />
        )}
      </View>
    );
  }

  if (opened) {
    return (
      <View style={styles.root}>
        <View style={[styles.titleRow, { paddingTop: topPadding }]}>
          <Pressable onPress={() => setOpened(null)} hitSlop={10} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>{opened.name || 'Kund'}</Text>
        </View>
        <Thread customerId={opened.customerId} active={active} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={[styles.titleRow, { paddingTop: topPadding }]}>
        <Text style={styles.title}>Meddelanden</Text>
      </View>
      <ConversationList
        active={active}
        onOpen={(c) => setOpened({ customerId: c.customerId, name: c.name })}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

function ConversationList({
  active,
  onOpen,
  bottomInset,
}: {
  active: boolean;
  onOpen: (conversation: Conversation) => void;
  bottomInset: number;
}) {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  useScrollToTop('messages', (animated) => scrollRef.current?.scrollTo({ y: 0, animated }));

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    fetchConversations()
      .then((list) => {
        if (!cancelled) {
          setConversations(list);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [active]);

  if (error && !conversations) return <Text style={styles.empty}>{error}</Text>;
  if (!conversations) return <ActivityIndicator color={colors.textSecondary} style={styles.loader} />;
  if (conversations.length === 0) {
    return (
      <Text style={styles.empty}>
        Inga meddelanden än. Välj en cykel för att skriva till kunden.
      </Text>
    );
  }

  return (
    <ScrollView style={webScroll} ref={scrollRef} contentContainerStyle={[webScrollContent, styles.list, { paddingBottom: bottomInset + 32 }]}>
      {conversations.map((c) => (
        <Pressable key={c.customerId} onPress={() => onOpen(c)} style={styles.row}>
          <View style={styles.rowHeader}>
            <Text style={styles.rowName} numberOfLines={1}>{c.name || c.phone || 'Kund'}</Text>
            <Text style={styles.rowTime}>{formatTime(c.last.createdAt)}</Text>
          </View>
          <Text style={styles.rowBody} numberOfLines={2}>
            {c.last.direction === 'out' ? 'Du: ' : ''}
            {c.last.body}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Thread({
  customerId,
  jobId = null,
  active,
}: {
  customerId: string;
  /** The current bike's job; without one, a reply goes to the latest message's job. */
  jobId?: string | null;
  active: boolean;
}) {
  const latestJobId = useRef<string | null>(null);
  const load = useCallback(async () => {
    const messages = await fetchThread(customerId);
    latestJobId.current = messages.findLast((m) => m.jobId)?.jobId ?? null;
    return messages;
  }, [customerId]);

  return (
    <MessageThread
      active={active}
      own="out"
      emptyText="Inga meddelanden med kunden än."
      load={load}
      onSend={(body) => sendMessage(customerId, body, jobId ?? latestJobId.current)}
    />
  );
}
