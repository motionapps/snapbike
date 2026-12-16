import { AudioModule, setAudioModeAsync, type AudioRecorder } from 'expo-audio';
import { useCallback, useState } from 'react';
import { BikeData } from './bikeAnalysis';
import { hasOpenAiKey, refineTask, transcribeAudio } from './llm-communication/api';
import { startWebSpeech, stopWebSpeech, webSpeechAvailable } from './speech';
import { PriceItem, Task } from './types';

type Options = {
  recorder: AudioRecorder;
  prices: PriceItem[];
  bike: BikeData['bike'] | null;
  findTask: (taskId: string) => Task | undefined;
  onRefined: (taskId: string, updated: Task) => void;
  onError: (message: string) => void;
  /** The app is not allowed to use the microphone. */
  onMicDenied: () => void;
  /** Another recording is running on the screen; don't start one. */
  blocked?: boolean;
};

/**
 * Röstredigering av ett enskilt jobb: tryck mic på kortet, prata in
 * ändringen (t.ex. "föreslå andra Pirelli 28 mm"), tryck stopp.
 */
export function useTaskVoiceEdit({ recorder, prices, bike, findTask, onRefined, onError, onMicDenied, blocked }: Options) {
  const [voiceEditId, setVoiceEditId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  // Utan Whisper-nyckel: använd webbläsarens taligenkänning på webben i stället.
  const useWebSpeech = !hasOpenAiKey && webSpeechAvailable;

  const toggleTaskVoice = useCallback(
    async (taskId: string) => {
      const task = findTask(taskId);
      if (!task) return;

      if (voiceEditId === taskId && recording) {
        setRecording(false);
        try {
          let text: string;
          if (useWebSpeech) {
            text = await stopWebSpeech();
          } else {
            await recorder.stop();
            await setAudioModeAsync({ allowsRecording: false });
            const uri = recorder.uri;
            if (!uri) throw new Error('Ingen inspelning hittades.');
            text = await transcribeAudio(uri);
          }
          if (!text) throw new Error('Ingen text uppfattades – försök igen.');
          onRefined(taskId, await refineTask(task, text, prices, bike));
        } catch (err) {
          onError(err instanceof Error ? err.message : String(err));
        } finally {
          setVoiceEditId(null);
        }
        return;
      }

      if (voiceEditId || blocked) return;
      onError('');
      try {
        if (useWebSpeech) {
          startWebSpeech();
        } else {
          const permission = await AudioModule.requestRecordingPermissionsAsync();
          if (!permission.granted) {
            onMicDenied();
            return;
          }
          await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
          await recorder.prepareToRecordAsync();
          recorder.record();
        }
        setVoiceEditId(taskId);
        setRecording(true);
      } catch (err) {
        onError(err instanceof Error ? err.message : String(err));
      }
    },
    [findTask, onRefined, onError, onMicDenied, blocked, recorder, useWebSpeech, voiceEditId, recording, prices, bike]
  );

  const voiceStateFor = (taskId: string): 'recording' | 'processing' | undefined =>
    voiceEditId === taskId ? (recording ? 'recording' : 'processing') : undefined;

  return { voiceEditId, toggleTaskVoice, voiceStateFor };
}
