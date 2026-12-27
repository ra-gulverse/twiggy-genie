import { Mic, MicOff, Volume2, Square } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
type Recognizer = {
  lang: string;
  interimResults: boolean;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognizer;
  webkitSpeechRecognition?: new () => Recognizer;
};
function recognizer() {
  const browser = window as SpeechWindow;
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}
const noop = () => () => {};
export function Dictate({
  onText,
  error,
  disabled,
}: {
  onText: (value: string) => void;
  error: (message: string) => void;
  disabled: boolean;
}) {
  const supported = useSyncExternalStore(
    noop,
    () => !!recognizer(),
    () => false,
  );
  const [active, set] = useState(false);
  const device = useRef<Recognizer | null>(null);
  useEffect(
    () => () => {
      const r = device.current;
      device.current = null;
      r?.abort();
    },
    [],
  );
  if (!supported) return null;
  function toggle() {
    if (device.current) {
      const r = device.current;
      device.current = null;
      r.abort();
      set(false);
      return;
    }
    const Speech = recognizer();
    if (!Speech) return;
    try {
      const r = new Speech();
      device.current = r;
      r.lang = "en-IN";
      r.interimResults = false;
      r.onresult = (e) => {
        const t = e.results[0]?.[0]?.transcript;
        if (device.current === r && t) onText(t.slice(0, 600));
      };
      r.onerror = () => {
        if (device.current === r)
          error(
            "Speech input is unavailable. Check browser microphone access or type your message.",
          );
      };
      r.onend = () => {
        if (device.current === r) {
          device.current = null;
          set(false);
        }
      };
      r.start();
      set(true);
    } catch {
      device.current = null;
      set(false);
      error("Could not start dictation. You can still type.");
    }
  }
  return (
    <button
      type="button"
      disabled={disabled && !active}
      className="voice"
      aria-pressed={active}
      aria-label={active ? "Stop listening" : "Dictate message"}
      title="Use browser speech recognition. Review the text before sending."
      onClick={toggle}
    >
      {active ? <MicOff size={19} /> : <Mic size={19} />}
    </button>
  );
}
export function Speak({ text }: { text: string }) {
  const supported = useSyncExternalStore(
    noop,
    () => !!window.speechSynthesis && !!window.SpeechSynthesisUtterance,
    () => false,
  );
  const [playing, set] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(
    () => () => {
      if (current.current) {
        current.current = null;
        window.speechSynthesis.cancel();
      }
    },
    [],
  );
  if (!supported) return null;
  function read() {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (playing) {
      set(false);
      current.current = null;
      return;
    }
    const utterance = new SpeechSynthesisUtterance(
      text.replace(/₹(\d+)/g, "$1 rupees"),
    );
    current.current = utterance;
    utterance.lang = "en-IN";
    utterance.onend = utterance.onerror = () => {
      if (current.current === utterance) {
        set(false);
        current.current = null;
      }
    };
    set(true);
    synth.speak(utterance);
  }
  return (
    <button
      type="button"
      className="voice"
      aria-label={playing ? "Stop reading" : "Read response aloud"}
      onClick={read}
    >
      {playing ? <Square size={14} /> : <Volume2 size={17} />}
    </button>
  );
}
