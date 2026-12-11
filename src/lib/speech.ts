type Listener = (activeId: string | null) => void;

let currentSpeechId: string | null = null;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((fn) => fn(currentSpeechId));
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopReadingAloud(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
  currentSpeechId = null;
  notify();
}

export function toggleReadingAloud(id: string, text: string): boolean {
  if (!isSpeechSupported()) return false;

  if (currentSpeechId === id) {
    stopReadingAloud();
    return false;
  }

  window.speechSynthesis.cancel();
  const clean = text
    .replace(/\*\*/g, '')
    .replace(/#+\s*/g, '')
    .replace(/→/g, ' to ')
    .trim();

  if (!clean) return false;

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = 0.94;
  utterance.pitch = 1;
  utterance.onend = () => {
    if (currentSpeechId === id) {
      currentSpeechId = null;
      notify();
    }
  };
  utterance.onerror = () => {
    if (currentSpeechId === id) {
      currentSpeechId = null;
      notify();
    }
  };

  currentSpeechId = id;
  notify();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function subscribeSpeechState(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentSpeechId);
  return () => {
    listeners.delete(listener);
  };
}
