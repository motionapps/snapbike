import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  PART_STATE_LABELS,
  PartOrder,
  PartState,
  fetchPartOrders,
  markPartWaiting,
  partState,
  removePartOrder,
} from '../lib/partOrders';
import { fetchJobStatus } from '../lib/supabase';
import { colors, fonts, fontSize, statusColors } from '../lib/theme';
import { JobStatus } from '../lib/types';
import { Message, MessageDialog } from './MessageDialog';
import { useStaff } from './StaffProvider';

type PartOrdersValue = {
  /** null until the job has been saved: parts can't be marked yet. */
  jobId: string | null;
  orders: Map<string, PartOrder>;
  /** Runs a part change, then reloads the parts and the job's status, also when the change failed. */
  run: (change: () => Promise<void>) => Promise<void>;
};

const PartOrdersContext = createContext<PartOrdersValue | null>(null);

/**
 * The parts (BikeOffice customer orders) of one job, for every PartStatusPill
 * inside. The database moves the job's status after its parts; onJobStatus
 * gets the new status.
 */
export function PartOrdersProvider({
  jobId,
  onJobStatus,
  children,
}: {
  jobId: string | null;
  onJobStatus: (jobId: string, status: JobStatus) => void;
  children: ReactNode;
}) {
  const [orders, setOrders] = useState<Map<string, PartOrder>>(new Map());

  const reload = useCallback(async () => {
    if (!jobId) return;
    const [next, status] = await Promise.all([fetchPartOrders(jobId), fetchJobStatus(jobId)]);
    setOrders(next);
    if (status) onJobStatus(jobId, status);
  }, [jobId, onJobStatus]);

  useEffect(() => {
    setOrders(new Map());
    if (!jobId) return;
    let stale = false;
    fetchPartOrders(jobId)
      .then((next) => {
        if (!stale) setOrders(next);
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [jobId]);

  const run = useCallback(
    async (change: () => Promise<void>) => {
      try {
        await change();
      } finally {
        await reload().catch(() => {});
      }
    },
    [reload]
  );

  const value = useMemo(() => ({ jobId, orders, run }), [jobId, orders, run]);
  return <PartOrdersContext.Provider value={value}>{children}</PartOrdersContext.Provider>;
}

const STATE_COLORS: Record<PartState, string> = {
  waiting: statusColors.awaiting_part,
  arrived: statusColors.part_arrived,
  handled: colors.textFaint,
};

/**
 * The "Väntar på del" section of a product's details. Unmarked: a link that
 * marks the product as a part we wait for. Marked: its state and a link that
 * takes the mark away. A spinner follows the link while the database works.
 */
export function PartOrderSection({ productId }: { productId: string }) {
  const ctx = useContext(PartOrdersContext);
  const { loginEmployeeId, pickEmployee } = useStaff();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const order = ctx?.orders.get(productId);
  const state = order ? partState(order.status) : null;

  const toggle = useCallback(async () => {
    if (!ctx?.jobId || busy) return;
    const jobId = ctx.jobId;
    let change: () => Promise<void>;
    if (order) {
      change = () => removePartOrder(order);
    } else {
      const employeeId = loginEmployeeId ?? (await pickEmployee('Vem beställer?', null));
      if (!employeeId) return;
      change = () => markPartWaiting(jobId, productId, employeeId);
    }
    setBusy(true);
    try {
      await ctx.run(change);
    } catch (err) {
      setMessage({ title: 'Väntar på del', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }, [ctx, busy, order, productId, loginEmployeeId, pickEmployee]);

  if (!ctx) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeader}>Väntar på del</Text>
      {state === 'waiting' ? (
        <Text style={styles.message}>
          Delen är tillagd som beställd. Glöm inte att beställa delen hos leverantören.
        </Text>
      ) : state ? (
        <Text style={[styles.label, { color: STATE_COLORS[state] }]}>{PART_STATE_LABELS[state]}</Text>
      ) : null}
      {!ctx.jobId ? (
        <Text style={styles.message}>Spara jobbet först.</Text>
      ) : state === 'handled' ? null : (
        <Pressable
          onPress={() => void toggle()}
          disabled={busy}
          hitSlop={8}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
        >
          <Text style={styles.link}>{order ? 'Ta bort väntar på del' : PART_STATE_LABELS.waiting}</Text>
          {busy ? <ActivityIndicator size="small" color={colors.accentLight} /> : null}
        </Pressable>
      )}
      <MessageDialog message={message} onClose={() => setMessage(null)} />
    </View>
  );
}

/** The part's state as coloured text, for a product row; nothing when it isn't marked. */
export function PartStateLabel({ productId }: { productId: string }) {
  const order = useContext(PartOrdersContext)?.orders.get(productId);
  if (!order) return null;
  const state = partState(order.status);
  return <Text style={[styles.label, { color: STATE_COLORS[state] }]}>{PART_STATE_LABELS[state]}</Text>;
}

const styles = StyleSheet.create({
  link: {
    color: colors.accentLight,
    fontFamily: fonts.semiBold,
    fontSize: fontSize.body,
    textDecorationLine: 'underline',
  },
  section: {
    gap: 6,
  },
  sectionHeader: {
    color: colors.textFaint,
    fontFamily: fonts.semiBold,
    fontSize: fontSize.small,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  message: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: fontSize.small - 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
