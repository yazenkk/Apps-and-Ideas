import { useEffect, useState } from 'preact/hooks';
import { api, messageOf } from '../lib/client';

/** A button rather than an instant action, because email scanners open links on their own. */
export default function NewsletterAction() {
  const [link, setLink] = useState<{ token: string; unsubscribe: boolean } | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    setLink({ token: query.get('token') ?? '', unsubscribe: query.get('action') === 'unsubscribe' });
  }, []);
  if (!link) return null;

  const act = async () => {
    setError('');
    try {
      await api('POST', 'newsletter', { body: { token: link.token, action: link.unsubscribe ? 'unsubscribe' : 'confirm' } });
      setDone(true);
    } catch (e) {
      setError(messageOf(e));
    }
  };

  return (
    <section class="card form">
      <h1>{link.unsubscribe ? 'Unsubscribe' : 'Confirm the newsletter'}</h1>
      {done
        ? <p role="status">{link.unsubscribe ? 'You are unsubscribed and your address is deleted.' : 'You are on the list. We write rarely.'}</p>
        : <button type="button" class="button" onClick={act}>{link.unsubscribe ? 'Unsubscribe me' : 'Yes, sign me up'}</button>}
      <p class="error" role="alert">{error}</p>
    </section>
  );
}
