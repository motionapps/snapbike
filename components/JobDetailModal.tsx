import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { isUpcomingWebBooking } from '../lib/bookings';
import { jobImageUrl } from '../lib/supabase';
import { heardWords } from '../lib/spokenBike';
import { colors, jobDetailColors } from '../lib/theme';
import { Job, JobStatus, jobTotal, openChoices, productTotal, standardPrice, taskProductsTotal } from '../lib/types';

const kr = (n: number) => `${n.toLocaleString('sv-SE')} kr`;
import { BikeDetails } from './BikeDetails';
import { JobHeader } from './JobHeader';
import { CommentField, JobNotesModal, NoteEntry } from './JobNotesModal';
import { PartOrdersProvider } from './PartOrders';
import { ProductLine } from './ProductDetail';
import { StatusPill } from './StatusPill';
import { ZoomableImageModal } from './ZoomableImageModal';
import { styles } from './JobDetailModal.styles';

type Props = {
  job: Job | null;
  onClose: () => void;
  onChangeStatus: (id: string, status: JobStatus) => void;
  onUpdateComment: (id: string, field: CommentField, text: string) => void;
  onStartCheckIn: (job: Job) => void;
  onEditBikeDetails: (job: Job) => void;
  onEditCustomer: (job: Job) => void;
  onStartInspection: (job: Job) => void;
  onOpenJobList: (job: Job) => void;
  onSelectBike: (job: Job) => void;
  onDelete: (id: string) => void;
  /** Marking a part moved the job's status in the database. */
  onStatusSynced: (id: string, status: JobStatus) => void;
};

/** The next step for each status: a label and what it does. */
type IconName = ComponentProps<typeof Ionicons>['name'];
type NextAction = { label: string; icon: IconName; run: () => void };

export function JobDetailModal({
  job,
  onClose,
  onChangeStatus,
  onUpdateComment,
  onStartCheckIn,
  onEditBikeDetails,
  onEditCustomer,
  onStartInspection,
  onOpenJobList,
  onSelectBike,
  onDelete,
  onStatusSynced,
}: Props) {
  const [zoomUri, setZoomUri] = useState<string | null>(null);
  // Snapshot of what the notes modal shows; null when it is closed.
  const [notes, setNotes] = useState<NoteEntry[] | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Rough overview of everything to do; denied Jobblista tasks are left out.
  const overviewTasks = job
    ? [...job.tasks, ...job.inspectionTasks.filter((task) => task.approval !== 'nekad')]
    : [];
  const laborTotal = overviewTasks.reduce((sum, task) => sum + task.price, 0);
  const productsTotal = overviewTasks.reduce(
    (sum, task) => sum + taskProductsTotal(task),
    0
  );

  const transcripts: NoteEntry[] = job
    ? [
        { title: 'Mottagningstranskribering', text: job.transcript },
        { title: 'Besiktningstranskribering', text: job.inspectionTranscript },
      ]
        .filter((entry) => entry.text.trim() !== '')
        .map((entry) => ({ ...entry, marked: heardWords(job.bike?.bike.from_recording) }))
    : [];

  // Navigation that switches tab waits until the modal is fully dismissed:
  // on iOS, hiding the Jobb tab mid-dismiss leaves an invisible modal that
  // blocks every touch on the tab.
  const afterDismiss = useRef<(() => void) | null>(null);

  const runAfterDismiss = () => {
    const action = afterDismiss.current;
    afterDismiss.current = null;
    action?.();
  };

  const closeThen = (action: () => void) => {
    if (Platform.OS === 'ios') {
      afterDismiss.current = action;
      close();
    } else {
      close();
      action();
    }
  };

  const close = () => {
    resetOverlays();
    onClose();
  };

  const resetOverlays = () => {
    setZoomUri(null);
    setNotes(null);
    setConfirmingDelete(false);
  };

  // The browser's back button changes the job without close(); a note left
  // open would otherwise be saved on the next job.
  useEffect(resetOverlays, [job?.id]);

  // On iOS, hiding the confirm modal and this sheet at once leaves the sheet
  // stuck on screen: the sheet closes only once the confirm modal is gone.
  const pendingDelete = useRef<string | null>(null);

  const finishDelete = () => {
    const id = pendingDelete.current;
    pendingDelete.current = null;
    if (!id) return;
    close();
    onDelete(id);
  };

  const deleteJob = () => {
    if (!job) return;
    pendingDelete.current = job.id;
    setConfirmingDelete(false);
    if (Platform.OS !== 'ios') finishDelete();
  };

  const nextAction = ((): NextAction | null => {
    if (!job) return null;
    switch (job.status) {
      // The first step not yet marked Klar.
      case 'booked':
      case 'checked_in':
        return {
          label: 'Mottagning',
          icon: 'enter-outline',
          run: () => {
            closeThen(() => onStartCheckIn(job));
          },
        };
      case 'received':
        return {
          label: 'Besiktning',
          icon: 'clipboard-outline',
          run: () => {
            closeThen(() => onStartInspection(job));
          },
        };
      case 'inspected':
      case 'awaiting_part':
      case 'part_arrived':
      case 'awaiting_customer':
      case 'customer_approved':
      case 'in_progress':
        return {
          label: 'Jobblista',
          icon: 'list-outline',
          run: () => {
            closeThen(() => onOpenJobList(job));
          },
        };
      case 'ready':
        return {
          label: 'Lämna ut',
          icon: 'exit-outline',
          run: () => onChangeStatus(job.id, 'delivered'),
        };
      default:
        return null;
    }
  })();

  return (
    <Modal
      visible={job !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}
      onDismiss={runAfterDismiss}
    >
      <PartOrdersProvider jobId={job?.id ?? null} onJobStatus={onStatusSynced}>
      {job ? (
        <KeyboardAvoidingView
          style={styles.sheet}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <JobHeader
            job={job}
            onClose={close}
            onPress={() => closeThen(() => onEditCustomer(job))}
          />

          <ScrollView
            contentContainerStyle={[styles.frame, styles.content]}
            keyboardShouldPersistTaps="handled"
          >
            <StatusPill
              detail
              status={job.status}
              onChange={(status) => onChangeStatus(job.id, status)}
            />

            <View style={styles.buttonRow}>
              <DetailButton
                variant="note"
                label="Verkstadskommentar"
                icon="construct-outline"
                filledIcon={job.mechanicComment.trim() ? 'construct' : undefined}
                onPress={() =>
                  setNotes([
                    { title: 'Verkstadskommentar', text: job.mechanicComment, field: 'mechanicComment' },
                  ])
                }
              />
              <DetailButton
                variant="note"
                label="Transkribering"
                icon="document-text-outline"
                filledIcon={transcripts.length > 0 ? 'document-text' : undefined}
                disabled={transcripts.length === 0}
                onPress={() => setNotes(transcripts)}
              />
              <DetailButton
                variant="note"
                label="Kundkommentar"
                icon="chatbubble-outline"
                filledIcon={job.customerComment.trim() ? 'chatbubble' : undefined}
                onPress={() =>
                  setNotes([
                    // Written by the customer when booking: read-only.
                    { title: 'Kundkommentar', text: job.customerComment },
                  ])
                }
              />
            </View>

            <View style={styles.buttonRow}>
              {nextAction ? (
                <DetailButton
                  variant="primary"
                  label={nextAction.label}
                  icon={nextAction.icon}
                  onPress={nextAction.run}
                />
              ) : null}

              <DetailButton
                label="Välj den här cykeln"
                icon="bicycle-outline"
                onPress={() => {
                  close();
                  onSelectBike(job);
                }}
              />
            </View>

            {job.imagePath ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Förstora cykelbilden"
                onPress={() => setZoomUri(jobImageUrl(job.imagePath))}
              >
                <Image
                  source={jobImageUrl(job.imagePath)}
                  style={styles.photo}
                  contentFit="cover"
                  transition={200}
                />
              </Pressable>
            ) : null}

            {job.bike ? (
              <View style={styles.bikeDetailsCard}>
                <BikeDetails
                  state={{ status: 'ready', bike: job.bike }}
                  onRetry={() => {}}
                  onEdit={() => {
                    closeThen(() => onEditBikeDetails(job));
                  }}
                />
              </View>
            ) : null}

            <View style={styles.overview}>
              {overviewTasks.length === 0 ? (
                <Text style={styles.overviewEmpty}>Inga jobb än</Text>
              ) : (
                overviewTasks.map((task) => (
                  <View key={task.id} style={styles.overviewRow}>
                    <Text style={styles.overviewTitle}>{task.title}</Text>
                    <View style={styles.overviewLineRow}>
                      <Text style={styles.overviewLine}>Arbete</Text>
                      <Text style={styles.overviewLine}>{kr(task.price)}</Text>
                    </View>
                    {task.products.map((product) => (
                      <View key={product.id} style={styles.overviewLineRow}>
                        <ProductLine product={product}>
                          <Text style={[styles.overviewLine, styles.overviewProductName]}>
                            {(product.quantity ?? 1) > 1
                              ? `${product.quantity} × ${product.name} (${kr(product.price)}/st)`
                              : product.name}
                          </Text>
                        </ProductLine>
                        <Text style={styles.overviewLine}>{kr(productTotal(product))}</Text>
                      </View>
                    ))}
                    {openChoices(task).map((choice) => (
                      <View key={choice.id} style={styles.overviewLineRow}>
                        <Text style={styles.overviewLine}>{choice.part} (ej vald)</Text>
                        <Text style={styles.overviewLine}>från {kr(standardPrice(choice))}</Text>
                      </View>
                    ))}
                    {task.note?.trim() ? (
                      <Text style={styles.overviewNote}>{task.note.trim()}</Text>
                    ) : null}
                  </View>
                ))
              )}
              {[
                { label: 'Verkstadskommentar', text: job.mechanicComment },
                { label: 'Kundkommentar', text: job.customerComment },
              ]
                .filter((comment) => comment.text.trim() !== '')
                .map((comment) => (
                  <View key={comment.label} style={styles.overviewRow}>
                    <Text style={styles.overviewTitle}>{comment.label}</Text>
                    <Text style={styles.overviewNote}>{comment.text.trim()}</Text>
                  </View>
                ))}
              <View style={styles.overviewLineRow}>
                <Text style={styles.overviewLine}>Arbete</Text>
                <Text style={styles.overviewLine}>{kr(laborTotal)}</Text>
              </View>
              <View style={styles.overviewLineRow}>
                <Text style={styles.overviewLine}>Produkter</Text>
                <Text style={styles.overviewLine}>{kr(productsTotal)}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Totalt</Text>
                <Text style={styles.totalValue}>
                  {kr(jobTotal(job.tasks, job.inspectionTasks))}
                </Text>
              </View>
            </View>

            {isUpcomingWebBooking(job) ? null : (
              <Pressable
                onPress={() => setConfirmingDelete(true)}
                style={({ pressed }) => [
                  styles.deleteButton,
                  pressed && styles.selectButtonPressed,
                ]}
              >
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
                <Text style={styles.deleteButtonText}>Ta bort jobb</Text>
              </Pressable>
            )}
          </ScrollView>
          <ZoomableImageModal uri={zoomUri} onClose={() => setZoomUri(null)} />
          <JobNotesModal
            entries={notes}
            listTitle="Transkribering"
            onSave={(field, text) => onUpdateComment(job.id, field, text)}
            onClose={() => setNotes(null)}
          />
          <Modal
            visible={confirmingDelete}
            transparent
            animationType="fade"
            onRequestClose={() => setConfirmingDelete(false)}
            onDismiss={finishDelete}
          >
            <Pressable style={styles.confirmBackdrop} onPress={() => setConfirmingDelete(false)}>
              <Pressable style={styles.confirmCard} onPress={() => {}}>
                <Text style={styles.confirmTitle}>Ta bort jobbet?</Text>
                <Text style={styles.confirmMessage}>Jobbet tas bort permanent.</Text>
                <View style={styles.confirmButtons}>
                  <Pressable
                    onPress={() => setConfirmingDelete(false)}
                    style={styles.confirmCancel}
                    hitSlop={8}
                  >
                    <Text style={styles.confirmCancelText}>Avbryt</Text>
                  </Pressable>
                  <Pressable
                    onPress={deleteJob}
                    style={({ pressed }) => [styles.confirmDelete, pressed && styles.confirmDeletePressed]}
                  >
                    <Text style={styles.confirmDeleteText}>Ta bort</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          </Modal>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.sheet} />
      )}
      </PartOrdersProvider>
    </Modal>
  );
}

type DetailButtonProps = {
  label: string;
  icon: IconName;
  variant?: 'note' | 'primary';
  /** Has content: shows the filled icon. */
  filledIcon?: IconName;
  disabled?: boolean;
  onPress: () => void;
};

function DetailButton({ label, icon, variant, filledIcon, disabled, onPress }: DetailButtonProps) {
  const primary = variant === 'primary';
  const iconColor = disabled ? jobDetailColors.disabledText
    : primary ? colors.onAccent
    : filledIcon ? colors.accentLight : colors.textSoft;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.detailButton,
        variant === 'note' && styles.noteButton,
        primary && styles.actionButton,
        pressed && (primary ? styles.actionButtonPressed : styles.selectButtonPressed),
        disabled && styles.detailButtonDisabled,
      ]}
    >
      <Ionicons name={filledIcon ?? icon} size={18} color={iconColor} />
      <Text style={[
        styles.detailButtonText,
        primary && styles.actionButtonText,
        disabled && styles.detailButtonTextDisabled,
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}
