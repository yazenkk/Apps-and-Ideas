import { useEffect, useRef } from 'preact/hooks';

declare global {
  interface Window {
    turnstile?: {
      render(el: HTMLElement, options: Record<string, unknown>): string;
      reset(id: string): void;
      remove(id: string): void;
    };
  }
}

// Cloudflare's public test key, used unless a real one is set. `npm run deploy` refuses to ship it.
const SITE_KEY = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || '1x00000000000000000000AA';

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error('blocked'));
    };
    document.head.append(script);
  });
  return loading;
}

interface Props {
  onToken: (token: string | null) => void;
  onError: (message: string) => void;
  /** Tokens work once. Change this number to ask for a fresh one after a failed submit. */
  attempt: number;
}

/** Cloudflare Turnstile. Usually invisible; shows a checkbox only to visitors it is unsure about. */
export function HumanCheck({ onToken, onError, attempt }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const failed = () => onError('The "are you human" check could not load. Turn off any ad blocker for this page and reload.');
    loadScript().then(() => {
      if (cancelled || !box.current || !window.turnstile) return;
      widget.current = window.turnstile.render(box.current, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        callback: (token: string) => onToken(token),
        'expired-callback': () => onToken(null),
        'error-callback': () => { onToken(null); failed(); },
      });
    }, failed);
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
    };
  }, []);

  useEffect(() => {
    if (attempt === 0 || !widget.current) return;
    onToken(null);
    window.turnstile?.reset(widget.current);
  }, [attempt]);

  return <div ref={box} class="human-check" />;
}
