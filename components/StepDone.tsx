import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useState } from 'react';
import { Pressable, StyleProp, Text, useWindowDimensions, View, ViewStyle } from 'react-native';
import { STEP_STATUS, StepTab, stepDone } from '../lib/jobSteps';
import { useOrderContext } from '../lib/orderContext';
import { setJobStatus } from '../lib/supabase';
import { colors, PHONE_MAX_WIDTH } from '../lib/theme';
import { styles } from './StepDone.styles';
import { FitPressable } from './FitPressable';
import { useEnsureStepEmployee } from './StepEmployee';

/** Whether the tab is marked Klar for the current job, i.e. read-only. */
export function useStepLocked(tab: StepTab): boolean {
  return stepDone(tab, useOrderContext().currentStatus);
}

/** Wraps a tab's content; blocks every touch while the tab is Klar. */
export function StepLock({ tab, gap, children }: { tab: StepTab; gap: number; children: ReactNode }) {
  const locked = useStepLocked(tab);
  return (
    <View pointerEvents={locked ? 'none' : 'auto'} style={{ gap, opacity: locked ? 0.4 : 1 }}>
      {children}
    </View>
  );
}

/** Grey "Låst" strip under a tab's header while the tab is Klar; pressing it unlocks the tab. */
export function LockedBanner({ tab, style }: { tab: StepTab; style?: StyleProp<ViewStyle> }) {
  const locked = useStepLocked(tab);
  const setStepDone = useSetStepDone(tab);
  const [failed, setFailed] = useState(false);
  if (!locked) return null;

  const unlock = () => {
    setFailed(false);
    setStepDone(false).catch(() => setFailed(true));
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={unlock}
      style={({ pressed }) => [styles.banner, style, pressed && styles.buttonPressed]}
    >
      <Ionicons name="lock-closed" size={12} color={colors.text} />
      <Text style={styles.bannerText}>
        {failed ? 'KUNDE INTE LÅSA UPP · FÖRSÖK IGEN' : 'LÅST · TRYCK FÖR ATT LÅSA UPP'}
      </Text>
    </Pressable>
  );
}

/** Marks a tab Klar (true) or unlocks it (false) by moving the job's status. */
export function useSetStepDone(tab: StepTab) {
  const { order, currentStatus, setCurrentStatus } = useOrderContext();
  const jobId = order.bookingId;
  return (done: boolean): Promise<void> => {
    if (!jobId) return Promise.resolve();
    const previous = currentStatus;
    const next = done ? STEP_STATUS[tab].done : STEP_STATUS[tab].undo;
    setCurrentStatus(next);
    return setJobStatus(jobId, next).catch((err) => {
      setCurrentStatus(previous);
      throw err;
    });
  };
}

/** Klar / Lås upp at the bottom of a tab: moves the job's status on or back. */
/** Mottagning also gets "Mottagen och besiktigad", which finishes Besiktning too. */
/** alignRight: on wider screens the fitted buttons sit at the right edge instead of centred. */
/** onMissingCustomer: called instead of finishing the step when the job has no customer. */
export function DoneButton({
  tab,
  alignRight = false,
  onMissingCustomer,
}: {
  tab: StepTab;
  alignRight?: boolean;
  onMissingCustomer?: () => void;
}) {
  const { order, goToInspection, goToJobList } = useOrderContext();
  const [error, setError] = useState('');
  const done = useStepLocked(tab);
  const setStepDone = useSetStepDone(tab);
  const setInspectionDone = useSetStepDone('inspect');
  const ensureStepEmployee = useEnsureStepEmployee(tab);
  const ensureInspectionEmployee = useEnsureStepEmployee('inspect');
  const jobId = order.bookingId;
  const warnCustomer = !done && !order.customer ? onMissingCustomer : undefined;
  // The warning also shows before the job has been saved.
  const disabled = !jobId && !warnCustomer;
  const isPhone = useWindowDimensions().width < PHONE_MAX_WIDTH;

  const toggle = async () => {
    // Klar needs to know who did the step; Avbryt in the picker stops here.
    if (!done && !(await ensureStepEmployee())) return;
    // Klar moves on to the next step: Mottagning → Besiktning → Jobblista.
    if (!done) {
      if (tab === 'note') goToInspection();
      if (tab === 'inspect') goToJobList();
    }
    await setStepDone(!done);
  };

  // The inspected status comes after received, so it finishes both steps.
  const finishWithInspection = async () => {
    if (!(await ensureStepEmployee()) || !(await ensureInspectionEmployee())) return;
    goToJobList();
    await setInspectionDone(true);
  };

  const renderButton = (label: string, icon: 'checkmark' | 'lock-open-outline', primary: boolean, action: () => Promise<void>) => (
    <FitPressable
      onPress={() => {
        setError('');
        if (warnCustomer) {
          warnCustomer();
          return;
        }
        action().catch((err) => setError(err instanceof Error ? err.message : String(err)));
      }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        isPhone && styles.buttonPhone,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        disabled && styles.buttonDisabled,
        pressed && styles.buttonPressed,
      ]}
    >
      <Ionicons name={icon} size={18} color={primary ? colors.onAccent : colors.text} />
      <Text style={[styles.text, primary ? styles.textPrimary : styles.textSecondary]}>{label}</Text>
    </FitPressable>
  );

  return (
    <View style={[styles.wrap, alignRight && !isPhone && styles.wrapRight]}>
      <View style={styles.buttonRow}>
        {tab === 'note' && !done
          ? renderButton('Mottagen och besiktigad', 'checkmark', false, finishWithInspection)
          : null}
        {done
          ? renderButton('Lås upp', 'lock-open-outline', false, toggle)
          : renderButton(tab === 'note' ? 'Mottagning klar' : 'Klar', 'checkmark', true, toggle)}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}
