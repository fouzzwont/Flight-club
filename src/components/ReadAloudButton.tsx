import React, { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import {
  isSpeechSupported,
  subscribeSpeechState,
  toggleReadingAloud,
} from '../lib/speech';

interface ReadAloudButtonProps {
  speechId: string;
  text: string;
  label?: string;
  stopLabel?: string;
  className?: string;
}

export const ReadAloudButton: React.FC<ReadAloudButtonProps> = ({
  speechId,
  text,
  label = 'Read this aloud',
  stopLabel = 'Stop reading',
  className = '',
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const supported = isSpeechSupported();

  useEffect(() => {
    return subscribeSpeechState(setActiveId);
  }, []);

  if (!supported || !text.trim()) {
    return null;
  }

  const isPlaying = activeId === speechId;

  return (
    <button
      type="button"
      onClick={() => toggleReadingAloud(speechId, text)}
      aria-pressed={isPlaying}
      className={`min-h-[48px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 ${
        isPlaying
          ? 'bg-amber-100 border-amber-500 text-amber-950 dark:bg-amber-950/60 dark:border-amber-500 dark:text-amber-200'
          : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800 dark:bg-[#1A1F28] dark:hover:bg-[#232A36] dark:border-[#333C4A] dark:text-slate-100'
      } ${className}`}
    >
      {isPlaying ? (
        <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
      ) : (
        <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      <span>{isPlaying ? stopLabel : label}</span>
    </button>
  );
};
