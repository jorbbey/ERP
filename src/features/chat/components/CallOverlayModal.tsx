import React, { useEffect, useRef, useState } from 'react';
import { Box, Flex, Text, Heading, Button } from '@chakra-ui/react';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  MonitorOff,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2,
  Users
} from 'lucide-react';
import { formatDuration, getInitials, getSenderColor } from '../chatUtils';

export interface ActiveCallSession {
  channelId: string;
  title: string;
  type: 'audio' | 'video';
  isGroup: boolean;
  participants: string[];
  startedAt: number;
}

interface CallOverlayModalProps {
  call: ActiveCallSession | null;
  currentUserName: string;
  onEndCall: (summary: {
    channelId: string;
    type: 'audio' | 'video';
    durationSec: number;
    participants: string[];
  }) => void;
}

export const CallOverlayModal: React.FC<CallOverlayModalProps> = ({
  call,
  currentUserName,
  onEndCall
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [callState, setCallState] = useState<'connecting' | 'connected'>('connecting');
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(call?.type === 'video');
  const [speakerOn, setSpeakerOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Reset state & start media stream when a new call begins
  useEffect(() => {
    if (!call) return;
    setElapsedSec(0);
    setCallState('connecting');
    setMicMuted(false);
    setCameraOn(call.type === 'video');
    setSpeakerOn(true);
    setScreenSharing(false);
    setMinimized(false);
    setMediaNotice(null);

    const connectTimer = setTimeout(() => {
      setCallState('connected');
    }, 1100);

    const startMedia = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMediaNotice('Simulated in-house call (browser audio/video devices unavailable).');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: call.type === 'video'
        });
        localStreamRef.current = stream;
        if (localVideoRef.current && call.type === 'video') {
          localVideoRef.current.srcObject = stream;
        }
      } catch {
        setMediaNotice('Microphone/camera access was not granted — continuing in corporate conference mode.');
      }
    };

    startMedia();

    return () => {
      clearTimeout(connectTimer);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
    };
  }, [call?.channelId, call?.startedAt]);

  // Attach local video stream whenever video element mounts/toggles
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current && cameraOn) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [cameraOn, minimized]);

  // Call duration timer
  useEffect(() => {
    if (!call || callState !== 'connected') return;
    const interval = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [call, callState]);

  if (!call) return null;

  const toggleMic = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
  };

  const toggleCamera = async () => {
    const nextOn = !cameraOn;
    if (nextOn) {
      if (localStreamRef.current && localStreamRef.current.getVideoTracks().length > 0) {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = true;
        });
        setCameraOn(true);
      } else if (navigator.mediaDevices?.getUserMedia) {
        try {
          const vidStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: !micMuted });
          if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((t) => t.stop());
          }
          localStreamRef.current = vidStream;
          setCameraOn(true);
          setMediaNotice(null);
          setTimeout(() => {
            if (localVideoRef.current) localVideoRef.current.srcObject = vidStream;
          }, 50);
        } catch {
          setCameraOn(true);
          setMediaNotice('Camera unavailable — showing avatar tile.');
        }
      } else {
        setCameraOn(true);
      }
    } else {
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setCameraOn(false);
    }
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      setScreenSharing(false);
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Screen sharing is not supported in this browser.');
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = displayStream;
      setScreenSharing(true);
      displayStream.getVideoTracks()[0].onended = () => {
        setScreenSharing(false);
        screenStreamRef.current = null;
      };
      setTimeout(() => {
        if (screenVideoRef.current) screenVideoRef.current.srcObject = displayStream;
      }, 60);
    } catch {
      setMediaNotice('Screen share cancelled.');
    }
  };

  const handleHangup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    onEndCall({
      channelId: call.channelId,
      type: call.type,
      durationSec: elapsedSec,
      participants: call.participants
    });
  };

  const remoteParticipants = call.participants.filter((p) => p !== currentUserName).slice(0, 5);

  // Minimized floating dock bar so staff can multitask in chat during a call
  if (minimized) {
    return (
      <Flex
        position="fixed"
        bottom="20px"
        right="20px"
        zIndex={1650}
        bg="#0f172a"
        color="white"
        borderRadius="12px"
        px={4}
        py={3}
        align="center"
        gap={3}
        boxShadow="2xl"
        border="1px solid #334155"
      >
        <Flex
          w="36px"
          h="36px"
          borderRadius="10px"
          bg="#2563eb"
          align="center"
          justify="center"
          flexShrink={0}
        >
          {call.type === 'video' ? <Video size={17} /> : <Phone size={17} />}
        </Flex>
        <Box minW="120px" maxW="200px">
          <Text fontSize="xs" fontWeight="bold" truncate>{call.title}</Text>
          <Text fontSize="11px" color="#93c5fd" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {callState === 'connecting' ? 'Connecting...' : `Live · ${formatDuration(elapsedSec)}`}
          </Text>
        </Box>
        <Flex gap={1.5}>
          <Button
            size="xs"
            bg={micMuted ? '#dc2626' : '#1e293b'}
            color="white"
            _hover={{ bg: micMuted ? '#b91c1c' : '#334155' }}
            onClick={toggleMic}
            title={micMuted ? 'Unmute' : 'Mute'}
          >
            {micMuted ? <MicOff size={14} /> : <Mic size={14} />}
          </Button>
          <Button
            size="xs"
            bg="#1e293b"
            color="white"
            _hover={{ bg: '#334155' }}
            onClick={() => setMinimized(false)}
            title="Expand call window"
          >
            <Maximize2 size={14} />
          </Button>
          <Button
            size="xs"
            bg="#dc2626"
            color="white"
            _hover={{ bg: '#b91c1c' }}
            onClick={handleHangup}
            title="End call"
          >
            <PhoneOff size={14} />
          </Button>
        </Flex>
      </Flex>
    );
  }

  return (
    <Flex
      position="fixed"
      inset={0}
      bg="rgba(15, 23, 42, 0.88)"
      zIndex={1650}
      align="center"
      justify="center"
      p={{ base: 2, md: 6 }}
    >
      <Flex
        direction="column"
        bg="#0f172a"
        color="white"
        borderRadius="16px"
        border="1px solid #334155"
        w="100%"
        maxW="900px"
        h={{ base: '88vh', md: '620px' }}
        overflow="hidden"
        boxShadow="2xl"
      >
        {/* Top Call Header */}
        <Flex
          align="center"
          justify="space-between"
          px={5}
          py={3.5}
          bg="#020617"
          borderBottom="1px solid #1e293b"
        >
          <Flex align="center" gap={3} minW="0">
            <Flex
              w="34px"
              h="34px"
              borderRadius="10px"
              bg="#2563eb"
              align="center"
              justify="center"
              flexShrink={0}
            >
              {call.type === 'video' ? <Video size={16} /> : <Phone size={16} />}
            </Flex>
            <Box minW="0">
              <Flex align="center" gap={2}>
                <Heading size="xs" color="white" truncate>{call.title}</Heading>
                <Box
                  px={2}
                  py={0.5}
                  borderRadius="6px"
                  bg={callState === 'connected' ? 'rgba(37, 99, 235, 0.24)' : 'rgba(148, 163, 184, 0.2)'}
                  border="1px solid"
                  borderColor={callState === 'connected' ? '#2563eb' : '#475569'}
                >
                  <Text fontSize="10px" fontWeight="bold" color={callState === 'connected' ? '#93c5fd' : '#cbd5e1'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {callState === 'connecting' ? 'RINGING' : formatDuration(elapsedSec)}
                  </Text>
                </Box>
              </Flex>
              <Text fontSize="11px" color="#94a3b8" truncate>
                {call.isGroup
                  ? `Internal ${call.type === 'video' ? 'Video' : 'Voice'} Conference · ${call.participants.length} participants`
                  : `Internal ${call.type === 'video' ? 'Video' : 'Voice'} Call · In-house Workspace`}
              </Text>
            </Box>
          </Flex>

          <Flex align="center" gap={2}>
            <Button
              size="xs"
              variant="ghost"
              color="#cbd5e1"
              _hover={{ bg: '#1e293b', color: 'white' }}
              onClick={() => setMinimized(true)}
              title="Minimize to corner"
            >
              <Minimize2 size={15} /> Minimize
            </Button>
          </Flex>
        </Flex>

        {mediaNotice && (
          <Flex px={5} py={2} bg="#1e293b" borderBottom="1px solid #334155" align="center" justify="center">
            <Text fontSize="11px" color="#cbd5e1">{mediaNotice}</Text>
          </Flex>
        )}

        {/* Main Call Stage */}
        <Flex flex="1" p={5} gap={4} minH="0" direction={{ base: 'column', md: 'row' }} align="center" justify="center" position="relative">
          {/* Screen share main view when active */}
          {screenSharing ? (
            <Flex flex="1" w="100%" h="100%" bg="#020617" borderRadius="12px" border="1px solid #334155" overflow="hidden" position="relative" align="center" justify="center">
              <video
                ref={screenVideoRef}
                autoPlay
                playsInline
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
              <Box position="absolute" top="12px" left="12px" bg="rgba(15, 23, 42, 0.85)" px={3} py={1} borderRadius="8px" border="1px solid #334155">
                <Text fontSize="11px" fontWeight="semibold" color="#93c5fd">You are sharing your screen</Text>
              </Box>
            </Flex>
          ) : (
            /* Participant Tiles Grid */
            <Flex
              flex="1"
              w="100%"
              h="100%"
              flexWrap="wrap"
              gap={3}
              align="center"
              justify="center"
              alignContent="center"
            >
              {/* Remote Participant Tiles */}
              {(remoteParticipants.length > 0 ? remoteParticipants : [call.title]).map((name) => (
                <Flex
                  key={name}
                  direction="column"
                  align="center"
                  justify="center"
                  bg="#1e293b"
                  border="1px solid #334155"
                  borderRadius="14px"
                  p={5}
                  flex={remoteParticipants.length <= 1 ? '1' : '0 1 240px'}
                  minW="200px"
                  h={remoteParticipants.length <= 1 ? '100%' : '200px'}
                  maxH="360px"
                  position="relative"
                >
                  <Flex
                    w="78px"
                    h="78px"
                    borderRadius="18px"
                    bg={getSenderColor(name)}
                    color="white"
                    fontSize="2xl"
                    fontWeight="bold"
                    align="center"
                    justify="center"
                    mb={3}
                    border="2px solid rgba(255,255,255,0.16)"
                  >
                    {call.isGroup && remoteParticipants.length === 0 ? <Users size={30} /> : getInitials(name)}
                  </Flex>
                  <Text fontSize="sm" fontWeight="bold" color="white" textAlign="center" truncate maxW="100%">
                    {name}
                  </Text>
                  <Text fontSize="11px" color="#94a3b8" mt={0.5}>
                    {callState === 'connecting' ? 'Ringing...' : 'Connected'}
                  </Text>
                </Flex>
              ))}

              {/* Local User Tile (Live Camera Preview or Avatar) */}
              <Flex
                direction="column"
                align="center"
                justify="center"
                bg="#020617"
                border="1px solid #2563eb"
                borderRadius="14px"
                overflow="hidden"
                position="relative"
                w={remoteParticipants.length <= 1 ? { base: '100%', md: '260px' } : '240px'}
                h={remoteParticipants.length <= 1 ? { base: '180px', md: '220px' } : '200px'}
              >
                {cameraOn && localStreamRef.current && localStreamRef.current.getVideoTracks().length > 0 ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
                  />
                ) : (
                  <Flex direction="column" align="center" justify="center" p={4}>
                    <Flex
                      w="56px"
                      h="56px"
                      borderRadius="14px"
                      bg="#2563eb"
                      color="white"
                      fontSize="lg"
                      fontWeight="bold"
                      align="center"
                      justify="center"
                      mb={2}
                    >
                      {getInitials(currentUserName)}
                    </Flex>
                    <Text fontSize="xs" fontWeight="semibold" color="white">{currentUserName} (You)</Text>
                    <Text fontSize="10px" color="#94a3b8" mt={0.5}>
                      {micMuted ? 'Microphone muted' : cameraOn ? 'Camera preview' : 'Audio only'}
                    </Text>
                  </Flex>
                )}
                <Box position="absolute" bottom="8px" left="10px" bg="rgba(2, 6, 23, 0.78)" px={2} py={0.5} borderRadius="6px">
                  <Text fontSize="10px" fontWeight="semibold" color="white">
                    You {micMuted ? '(Muted)' : ''}
                  </Text>
                </Box>
              </Flex>
            </Flex>
          )}
        </Flex>

        {/* Bottom Call Control Dock */}
        <Flex
          align="center"
          justify="center"
          gap={3}
          px={5}
          py={4}
          bg="#020617"
          borderTop="1px solid #1e293b"
          flexWrap="wrap"
        >
          <Button
            size="sm"
            borderRadius="10px"
            px={4}
            bg={micMuted ? '#dc2626' : '#1e293b'}
            color="white"
            _hover={{ bg: micMuted ? '#b91c1c' : '#334155' }}
            onClick={toggleMic}
          >
            {micMuted ? <MicOff size={16} /> : <Mic size={16} />}
            {micMuted ? 'Unmute' : 'Mute'}
          </Button>

          <Button
            size="sm"
            borderRadius="10px"
            px={4}
            bg={cameraOn ? '#2563eb' : '#1e293b'}
            color="white"
            _hover={{ bg: cameraOn ? '#1d4ed8' : '#334155' }}
            onClick={toggleCamera}
          >
            {cameraOn ? <Video size={16} /> : <VideoOff size={16} />}
            {cameraOn ? 'Camera On' : 'Camera Off'}
          </Button>

          <Button
            size="sm"
            borderRadius="10px"
            px={4}
            bg={screenSharing ? '#2563eb' : '#1e293b'}
            color="white"
            _hover={{ bg: screenSharing ? '#1d4ed8' : '#334155' }}
            onClick={toggleScreenShare}
          >
            {screenSharing ? <MonitorOff size={16} /> : <MonitorUp size={16} />}
            {screenSharing ? 'Stop Share' : 'Share Screen'}
          </Button>

          <Button
            size="sm"
            borderRadius="10px"
            px={4}
            bg={speakerOn ? '#1e293b' : '#334155'}
            color="white"
            _hover={{ bg: '#334155' }}
            onClick={() => setSpeakerOn((v) => !v)}
          >
            {speakerOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {speakerOn ? 'Speaker' : 'Muted Out'}
          </Button>

          <Button
            size="sm"
            borderRadius="10px"
            px={5}
            bg="#dc2626"
            color="white"
            fontWeight="bold"
            _hover={{ bg: '#b91c1c' }}
            onClick={handleHangup}
          >
            <PhoneOff size={16} /> End Call
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
};
