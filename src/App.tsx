import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, Power, Zap, Heart, Sparkles, Globe } from 'lucide-react';
import { AudioStreamer } from './lib/audio-streamer';
import { LiveSession, SessionState } from './lib/live-session';

export default function App() {
  const [state, setState] = useState<SessionState>('disconnected');
  const [error, setError] = useState<string | null>(null);
  const [isPowerOn, setIsPowerOn] = useState(false);
  
  const audioStreamerRef = useRef<AudioStreamer | null>(null);
  const liveSessionRef = useRef<LiveSession | null>(null);

  useEffect(() => {
    audioStreamerRef.current = new AudioStreamer();
    liveSessionRef.current = new LiveSession(process.env.GEMINI_API_KEY || '');

    return () => {
      handleDisconnect();
    };
  }, []);

  const handleConnect = async () => {
    if (!liveSessionRef.current || !audioStreamerRef.current) return;

    setError(null);
    try {
      await liveSessionRef.current.connect({
        onStateChange: (newState) => setState(newState),
        onAudioData: (base64Data) => audioStreamerRef.current?.addAudioChunk(base64Data),
        onInterrupted: () => audioStreamerRef.current?.stopPlayback(),
        onError: (err) => {
          console.error('Session Error:', err);
          setError('Lost connection to TAHER. She might be taking a break.');
          setIsPowerOn(false);
        },
      });

      await audioStreamerRef.current.startCapturing((base64Data) => {
        liveSessionRef.current?.sendAudio(base64Data);
      });
      
      setIsPowerOn(true);
    } catch (err) {
      console.error('Connection Error:', err);
      setError('Could not wake up TAHER. Check your mic and try again.');
      setIsPowerOn(false);
    }
  };

  const handleDisconnect = () => {
    audioStreamerRef.current?.stopCapturing();
    audioStreamerRef.current?.stopPlayback();
    liveSessionRef.current?.disconnect({
      onStateChange: (newState) => setState(newState),
      onAudioData: () => {},
      onInterrupted: () => {},
      onError: () => {},
    });
    setIsPowerOn(false);
  };

  const togglePower = () => {
    if (isPowerOn) {
      handleDisconnect();
    } else {
      handleConnect();
    }
  };

  const getStatusColor = () => {
    switch (state) {
      case 'connecting': return 'text-blue-400';
      case 'connected': return 'text-green-400';
      case 'listening': return 'text-pink-400';
      case 'speaking': return 'text-purple-400';
      default: return 'text-gray-500';
    }
  };

  const getGlowClass = () => {
    if (!isPowerOn) return 'bg-gray-800 border-gray-700';
    switch (state) {
      case 'connecting': return 'glow-blue border-blue-400 bg-blue-900/20';
      case 'connected': return 'glow-blue border-blue-400 bg-blue-900/20';
      case 'listening': return 'glow-pink border-pink-400 bg-pink-900/20';
      case 'speaking': return 'glow-purple border-purple-400 bg-purple-900/20';
      default: return 'bg-gray-800 border-gray-700';
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#050505] text-white p-6 relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-pink-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/10 blur-[120px] rounded-full" />
      </div>

      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute top-12 flex flex-col items-center"
      >
        <h1 className="text-4xl font-black tracking-tighter uppercase italic flex items-center gap-2">
          TAHER <Sparkles className="w-6 h-6 text-pink-500" />
        </h1>
        <p className={`text-xs font-mono uppercase tracking-[0.3em] mt-2 ${getStatusColor()}`}>
          {state === 'disconnected' ? 'Offline' : state}
        </p>
      </motion.div>

      {/* Main Interaction Area */}
      <div className="relative flex flex-col items-center justify-center">
        {/* Visualizer Rings */}
        <AnimatePresence>
          {isPowerOn && (
            <>
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1.2, opacity: 0.3 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                className={`absolute w-64 h-64 rounded-full border-2 ${getGlowClass()} opacity-20`}
              />
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1.5, opacity: 0.1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ repeat: Infinity, duration: 3, ease: "easeInOut", delay: 0.5 }}
                className={`absolute w-64 h-64 rounded-full border-2 ${getGlowClass()} opacity-10`}
              />
            </>
          )}
        </AnimatePresence>

        {/* Central Button */}
        <motion.button
          onClick={togglePower}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className={`relative z-10 w-48 h-48 rounded-full border-4 flex items-center justify-center transition-all duration-500 ${getGlowClass()}`}
        >
          {isPowerOn ? (
            state === 'speaking' ? (
              <Zap className="w-16 h-16 text-purple-400 animate-pulse" />
            ) : state === 'listening' ? (
              <Heart className="w-16 h-16 text-pink-400 animate-bounce" />
            ) : (
              <Mic className="w-16 h-16 text-blue-400" />
            )
          ) : (
            <Power className="w-16 h-16 text-gray-500" />
          )}
        </motion.button>

        {/* Status Text */}
        <AnimatePresence>
          {isPowerOn && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="mt-12 text-center"
            >
              <p className="text-lg font-medium text-gray-300 italic">
                {state === 'connecting' && "Waking her up..."}
                {state === 'connected' && "She's here. Say something witty."}
                {state === 'listening' && "She's all ears..."}
                {state === 'speaking' && "TAHER is teasing you..."}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 bg-red-900/20 border border-red-500/50 px-6 py-3 rounded-full text-red-400 text-sm font-medium"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer Info */}
      <div className="absolute bottom-12 flex gap-8 text-gray-600">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4" />
          <span className="text-[10px] uppercase tracking-widest font-mono">Real-time</span>
        </div>
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4" />
          <span className="text-[10px] uppercase tracking-widest font-mono">Gemini Live</span>
        </div>
      </div>
    </div>
  );
}
