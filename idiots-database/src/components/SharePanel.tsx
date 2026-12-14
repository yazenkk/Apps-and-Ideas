import { useMemo, useState } from 'preact/hooks';
import qrcode from 'qrcode-generator';

export function SharePanel({ name }: { name: string | null }) {
  const [status, setStatus] = useState('');
  const url = `${location.origin}${location.pathname}`;
  const qr = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(url);
    code.make();
    return code.createDataURL(6, 12);
  }, [url]);

  const share = async () => {
    const text = name ? `What color is ${name}? Tap the words that fit.` : 'What color are they? Tap the words that fit.';
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
        return;
      } catch (e) {
        if ((e as DOMException).name === 'AbortError') return;
      }
    }
    await copy();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied');
    } catch {
      setStatus('Copying is blocked here. Press and hold the link to copy it.');
    }
  };

  return (
    <section class="share">
      <img src={qr} alt="QR code for this group's link" width="160" height="160" />
      <div>
        <h2>Get everyone in</h2>
        <p>In the same room? Let them scan the code. Otherwise, drop the link in the group chat. Only people with the link can see this page.</p>
        <p class="link">{url}</p>
        <div class="actions">
          <button type="button" class="button" onClick={share}>Share link</button>
          <button type="button" class="button quiet" onClick={copy}>Copy link</button>
          <span role="status">{status}</span>
        </div>
      </div>
    </section>
  );
}
