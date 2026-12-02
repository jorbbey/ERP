import React, { useState, useRef, useEffect } from 'react';
import { Box, Flex, Text, Button } from '@chakra-ui/react';
import { Play, Pause, Mic, Trash2, Send, Square } from 'lucide-react';
import { formatDuration } from '../chatUtils';

interface VoiceMessagePlayerProps {
  audioData?: string;
  durationSec?: number;
  waveform?: number[];
  isMe: boolean;
}

const DEFAULT_WAVEFORM = [28, 45, 72, 38, 88, 64, 52, 92, 42, 70, 84, 55, 48, 78, 60, 35, 68, 86, 50, 40, 62, 74, 44, 30];

export const VoiceMessagePlayer: React.FC<VoiceMessagePlayerProps> = ({
  audioData,
  durationSec = 0,
  waveform,
  isMe
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec || 0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  const bars = waveform && waveform.length > 0 ? waveform : DEFAULT_WAVEFORM;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('ended', onEnded);
    };
  }, [audioData]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !audioData) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (barIdx: number) => {
    const audio = audioRef.current;
    if (!audio || !totalDuration) return;
    const ratio = (barIdx + 1) / bars.length;
    audio.currentTime = ratio * totalDuration;
    setCurrentTime(audio.currentTime);
  };

  const cycleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  };

  const progressRatio = totalDuration > 0 ? Math.min(1, currentTime / totalDuration) : 0;

  return (
    <Flex align="center" gap={2.5} minW="230px" maxW="300px" py={1}>
      {audioData && <audio ref={audioRef} src={audioData} preload="metadata" />}

      <Button
        size="xs"
        w="34px"
        h="34px"
        minW="34px"
        borderRadius="full"
        bg={isMe ? '#00a884' : '#0f172a'}
        color="white"
        _hover={{ opacity: 0.9 }}
        onClick={togglePlay}
        disabled={!audioData}
        aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
      >
        {isPlaying ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: '2px' }} />}
      </Button>

      <Box flex="1">
        <Flex align="center" gap="2px" h="26px" cursor="pointer">
          {bars.map((heightPct, idx) => {
            const filled = idx / bars.length <= progressRatio;
            return (
              <Box
                key={idx}
                flex="1"
                h={`${Math.max(18, Math.min(100, heightPct))}%`}
                borderRadius="full"
                bg={filled ? (isMe ? '#008069' : '#0284c7') : isMe ? '#9ecbb7' : '#cbd5e1'}
                transition="background-color 0.12s ease"
                onClick={() => handleSeek(idx)}
              />
            );
          })}
        </Flex>
        <Flex justify="space-between" align="center" mt={0.5}>
          <Text fontSize="10px" color="#475569" fontFamily="mono" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {isPlaying ? formatDuration(currentTime) : formatDuration(totalDuration)}
          </Text>
          <Button
            type="button"
            variant="ghost"
            h="18px"
            minW="30px"
            onClick={cycleSpeed}
            fontSize="10px"
            fontWeight="bold"
            px={1.5}
            py="1px"
            borderRadius="md"
            bg={isMe ? 'rgba(0, 128, 105, 0.14)' : '#f1f5f9'}
            color={isMe ? '#065f46' : '#334155'}
          >
            {speed}x
          </Button>
        </Flex>
      </Box>
    </Flex>
  );
};

interface VoiceRecorderBarProps {
  onSendVoice: (payload: { dataUrl: string; durationSec: number; waveform: number[]; sizeStr: string }) => void;
  onCancel: () => void;
}

export const VoiceRecorderBar: React.FC<VoiceRecorderBarProps> = ({ onSendVoice, onCancel }) => {
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [liveBars, setLiveBars] = useState<number[]>(Array(24).fill(22));
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const analyserTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const barsHistoryRef = useRef<number[]>([]);
  const elapsedRef = useRef(0);
  const shouldSendOnStopRef = useRef(false);

  const stopStreams = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (analyserTimerRef.current) clearInterval(analyserTimerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setErrorMsg('Voice recording is not supported in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        // Live amplitude metering via Web Audio API
        try {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const freqData = new Uint8Array(analyser.frequencyBinCount);
          analyserTimerRef.current = setInterval(() => {
            analyser.getByteFrequencyData(freqData);
            const avg = freqData.reduce((s, v) => s + v, 0) / Math.max(1, freqData.length);
            const normalized = Math.max(18, Math.min(96, Math.round((avg / 180) * 100)));
            barsHistoryRef.current.push(normalized);
            setLiveBars((prev) => [...prev.slice(1), normalized]);
          }, 120);
        } catch {
          // AudioContext optional
        }

        const mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          stopStreams();

          const rawHistory = barsHistoryRef.current;
          const finalWave =
            rawHistory.length >= 24
              ? Array.from({ length: 24 }, (_, idx) => {
                  const sampleIdx = Math.floor((idx / 24) * rawHistory.length);
                  return rawHistory[sampleIdx] || 40;
                })
              : DEFAULT_WAVEFORM;

          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            const sizeStr =
              blob.size > 1024 * 1024
                ? `${(blob.size / (1024 * 1024)).toFixed(1)} MB`
                : `${Math.max(1, Math.round(blob.size / 1024))} KB`;

            if (shouldSendOnStopRef.current && dataUrl) {
              onSendVoice({
                dataUrl,
                durationSec: Math.max(1, elapsedRef.current),
                waveform: finalWave,
                sizeStr
              });
            } else if (dataUrl) {
              setRecordedBlobUrl(dataUrl);
            }
          };
          reader.readAsDataURL(blob);
        };

        recorder.start(150);
        setIsRecording(true);
        timerRef.current = setInterval(() => {
          elapsedRef.current += 1;
          setElapsed(elapsedRef.current);
        }, 1000);
      } catch {
        setErrorMsg('Microphone permission was denied. Enable microphone access to record voice notes.');
      }
    })();

    return () => {
      active = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        shouldSendOnStopRef.current = false;
        mediaRecorderRef.current.stop();
      }
      stopStreams();
    };
  }, []);

  const handleStopAndPreview = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      shouldSendOnStopRef.current = false;
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleFinishAndSend = () => {
    if (recordedBlobUrl) {
      const sizeStr = `${Math.max(1, Math.round((recordedBlobUrl.length * 0.75) / 1024))} KB`;
      onSendVoice({
        dataUrl: recordedBlobUrl,
        durationSec: Math.max(1, elapsedRef.current),
        waveform: barsHistoryRef.current.length >= 24 ? barsHistoryRef.current.slice(-24) : DEFAULT_WAVEFORM,
        sizeStr
      });
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      shouldSendOnStopRef.current = true;
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleDiscard = () => {
    shouldSendOnStopRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    stopStreams();
    onCancel();
  };

  if (errorMsg) {
    return (
      <Flex align="center" justify="space-between" gap={3} w="100%" px={3} py={2} bg="#fef2f2" borderRadius="12px" border="1px solid #fecaca">
        <Text fontSize="xs" color="#991b1b" fontWeight="medium">{errorMsg}</Text>
        <Button size="xs" variant="outline" colorPalette="red" onClick={onCancel}>Dismiss</Button>
      </Flex>
    );
  }

  return (
    <Flex align="center" gap={3} w="100%" px={3} py={2} bg="#f0fdf4" borderRadius="12px" border="1px solid #bbf7d0">
      <Button
        size="xs"
        variant="ghost"
        colorPalette="red"
        onClick={handleDiscard}
        aria-label="Discard voice note"
        title="Discard recording"
      >
        <Trash2 size={16} />
      </Button>

      <Flex align="center" gap={2} flex="1" minW="0">
        {isRecording ? (
          <>
            <Box color="#dc2626" flexShrink={0}>
              <Mic size={16} />
            </Box>
            <Text fontSize="xs" fontWeight="bold" color="#dc2626" fontFamily="mono" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatDuration(elapsed)}
            </Text>
            <Flex align="center" gap="2px" flex="1" h="24px" px={2}>
              {liveBars.map((h, i) => (
                <Box
                  key={i}
                  flex="1"
                  h={`${h}%`}
                  bg="#00a884"
                  borderRadius="full"
                  transition="height 0.1s ease"
                />
              ))}
            </Flex>
          </>
        ) : recordedBlobUrl ? (
          <VoiceMessagePlayer
            audioData={recordedBlobUrl}
            durationSec={elapsed}
            waveform={barsHistoryRef.current.slice(-24)}
            isMe={true}
          />
        ) : (
          <Text fontSize="xs" color="#475569">Preparing microphone...</Text>
        )}
      </Flex>

      {isRecording && (
        <Button
          size="xs"
          variant="outline"
          borderColor="#cbd5e1"
          onClick={handleStopAndPreview}
          title="Stop & preview"
        >
          <Square size={12} /> Stop
        </Button>
      )}

      <Button
        size="sm"
        bg="#00a884"
        color="white"
        borderRadius="full"
        px={3.5}
        _hover={{ bg: '#008f72' }}
        onClick={handleFinishAndSend}
        disabled={!isRecording && !recordedBlobUrl}
      >
        <Send size={14} /> Send
      </Button>
    </Flex>
  );
};
