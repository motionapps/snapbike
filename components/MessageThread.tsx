import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ThreadMessage } from '../lib/messages';
import { colors } from '../lib/theme';
import { webScroll, webScrollContent } from '../lib/webEdge';
import { darkStyles, lightStyles } from './MessageThread.styles';

const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatTime = (iso: string) => timeFormat.format(new Date(iso));

type Props = {
  active: boolean;
  /** The direction written by whoever is looking: shown to the right. */
  own: ThreadMessage['direction'];
  emptyText: string;
  /** Replaces the text field when nothing can be written. */
  closedText?: string;
  maxLength?: number;
  /** The customer page's palette and width instead of the staff app's. */
  light?: boolean;
  /** Changing it reloads the thread without clearing it. */
  version: number;
  /** Must be stable: the thread starts over when it changes. */
  load: () => Promise<ThreadMessage[]>;
  onSend: (body: string) => Promise<ThreadMessage>;
};

/** A conversation with its text field, for both the staff and the customer page. */
export function MessageThread({
  active,
  own,
  emptyText,
  closedText,
  maxLength,
  light = false,
  version,
  load,
  onSend,
}: Props) {
  const styles = light ? lightStyles : darkStyles;
  const [messages, setMessages] = useState<ThreadMessage[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  // KeyboardAvoidingView measures itself relative to its parent, but the bike
  // bar and title sit above it: offset by its distance from the window top.
  const wrapRef = useRef<View>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  useEffect(() => setMessages(null), [load]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    load()
      .then((list) => {
        if (!cancelled) {
          setMessages(list);
          setLoadError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [load, active, version]);

  const send = useCallback(async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const message = await onSend(body);
      // A reload may already have brought it in.
      setMessages((current) => [...(current ?? []).filter((m) => m.id !== message.id), message]);
      setDraft('');
      setSendError(null);
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }, [draft, sending, onSend]);

  return (
    <View
      ref={wrapRef}
      style={styles.root}
      onLayout={() => wrapRef.current?.measureInWindow((_x, y) => setKeyboardOffset(y))}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={keyboardOffset}
      >
        <ScrollView
          style={light ? null : webScroll}
          ref={scrollRef}
          contentContainerStyle={[styles.thread, light ? null : webScrollContent]}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {!messages ? (
            loadError ? (
              <Text style={styles.empty}>{loadError}</Text>
            ) : (
              <ActivityIndicator color={colors.textSecondary} style={styles.loader} />
            )
          ) : messages.length === 0 ? (
            <Text style={styles.empty}>{emptyText}</Text>
          ) : (
            messages.map((m) => {
              const isOwn = m.direction === own;
              return (
                <View key={m.id} style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther]}>
                  <Text style={isOwn ? styles.bubbleTextOwn : styles.bubbleText}>{m.body}</Text>
                  <Text style={isOwn ? styles.bubbleTimeOwn : styles.bubbleTime}>
                    {formatTime(m.createdAt)}
                  </Text>
                </View>
              );
            })
          )}
        </ScrollView>
        {sendError ? <Text style={styles.sendError}>{sendError}</Text> : null}
        {closedText ? (
          <Text style={styles.empty}>{closedText}</Text>
        ) : (
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Skriv ett meddelande"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              maxLength={maxLength}
              multiline
            />
            <Pressable
              onPress={send}
              disabled={!draft.trim() || sending}
              style={[styles.sendButton, (!draft.trim() || sending) && styles.sendDisabled]}
              accessibilityLabel="Skicka meddelande"
              hitSlop={6}
            >
              {sending ? (
                <ActivityIndicator color={colors.onAccent} size="small" />
              ) : (
                <Ionicons name="arrow-up" size={20} color={colors.onAccent} />
              )}
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
