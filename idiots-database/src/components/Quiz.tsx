import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { MIN_WORDS } from '../data/words';
import { screensFor } from '../lib/shuffle';
import { messageOf, store, type Answers } from '../lib/client';

interface Progress {
  seed: number;
  screen: number;
  picked: number[];
  startedAt: number;
}

interface Props {
  /** Where this browser keeps unfinished answers. */
  storageKey: string;
  question: string;
  submitLabel: string;
  /** Extra reason the last button must wait, for example the human check. */
  waiting?: boolean;
  onSubmit: (answers: Answers) => Promise<void>;
}

function loadProgress(key: string): Progress {
  try {
    const saved = JSON.parse(store.get(key) ?? 'null') as Progress | null;
    if (saved && Number.isInteger(saved.seed) && Array.isArray(saved.picked) && saved.screen >= 0 && saved.screen < screensFor(saved.seed).length) return saved;
  } catch {
    // Unreadable progress: start over.
  }
  return { seed: crypto.getRandomValues(new Uint32Array(1))[0], screen: 0, picked: [], startedAt: Date.now() };
}

export function Quiz({ storageKey, question, submitLabel, waiting = false, onSubmit }: Props) {
  const [progress, setProgress] = useState(() => loadProgress(storageKey));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const screens = useMemo(() => screensFor(progress.seed), [progress.seed]);
  const { screen, picked } = progress;
  const last = screen === screens.length - 1;
  const missing = MIN_WORDS - picked.length;

  // Saved before the next paint, so closing the tab right after a tap loses nothing.
  useLayoutEffect(() => store.set(storageKey, JSON.stringify(progress)), [progress]);
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [screen]);

  const toggle = (id: number) => {
    setError('');
    setProgress((p) => ({ ...p, picked: p.picked.includes(id) ? p.picked.filter((x) => x !== id) : [...p.picked, id] }));
  };
  const go = (step: number) => {
    moved.current = true;
    setError('');
    setProgress((p) => ({ ...p, screen: p.screen + step }));
  };
  const submit = async () => {
    if (missing > 0) {
      setError(`Pick at least ${missing} more ${missing === 1 ? 'word' : 'words'}. You can go back to any screen.`);
      return;
    }
    setSending(true);
    setError('');
    try {
      await onSubmit({ words: picked, seed: progress.seed, durationMs: Date.now() - progress.startedAt });
      store.remove(storageKey);
    } catch (e) {
      setError(messageOf(e));
      setSending(false);
    }
  };

  return (
    <section class="card quiz">
      <div class="quiz-progress">
        <div class="track" role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={screens.length} aria-valuenow={screen + 1} aria-valuetext={`Screen ${screen + 1} of ${screens.length}`}>
          {screens.map((_, i) => <span key={i} class={i <= screen ? 'done' : ''} />)}
        </div>
        <p>{screen + 1} of {screens.length}</p>
      </div>

      <h1 ref={heading} tabIndex={-1}>{question}</h1>
      <p class="hint">Tap every word that fits. If none do, go to the next screen.</p>

      <ul class="words">
        {screens[screen].map((word) => (
          <li key={word.id}>
            <button type="button" class="word" aria-pressed={picked.includes(word.id)} onClick={() => toggle(word.id)}>{word.text}</button>
          </li>
        ))}
      </ul>

      <p class="error" role="alert">{error}</p>
      <div class="quiz-nav">
        <button type="button" class="button quiet" onClick={() => go(-1)} disabled={screen === 0 || sending}>Back</button>
        <span class="count" aria-live="polite">{picked.length} picked</span>
        {last
          ? <button type="button" class="button" onClick={submit} disabled={sending || waiting}>{sending ? 'Adding it up…' : submitLabel}</button>
          : <button type="button" class="button" onClick={() => go(1)}>Next</button>}
      </div>
    </section>
  );
}
