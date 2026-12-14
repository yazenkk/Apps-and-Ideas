import { useRef, useState } from 'preact/hooks';
import { api, messageOf, ownerToken } from '../lib/client';
import { HumanCheck } from './HumanCheck';

export default function StartGroup() {
  // Read from the page on submit instead of kept in state. Otherwise a name typed
  // before this script has loaded (slow phones) would be wiped when it starts.
  const input = useRef<HTMLInputElement>(null);
  const [humanToken, setHumanToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: Event) => {
    event.preventDefault();
    const name = input.current?.value ?? '';
    if (!name.trim()) return setError('Enter a first name or nickname.');
    setSending(true);
    setError('');
    try {
      const created = await api<{ id: string; ownerToken: string }>('POST', 'groups', { body: { name, humanToken } });
      ownerToken.set(created.id, created.ownerToken);
      location.href = `/g/${created.id}/`;
    } catch (e) {
      setError(messageOf(e));
      setSending(false);
      setAttempt((n) => n + 1);
    }
  };

  return (
    <form class="card form" onSubmit={submit} noValidate>
      <p class="tab">New file</p>
      <h1>Who are we rating?</h1>
      <label for="name">First name or nickname</label>
      <input id="name" ref={input} maxLength={40} autoComplete="off" aria-describedby="name-hint" aria-invalid={error ? 'true' : undefined} />
      <p class="hint" id="name-hint">Skip the last name. Only people with your link will see this, and we delete it 90 days after the last answer.</p>
      <HumanCheck onToken={setHumanToken} onError={setError} attempt={attempt} />
      <p class="error" role="alert">{error}</p>
      <button class="button" disabled={sending || !humanToken}>{sending ? 'Creating…' : 'Create the link'}</button>
    </form>
  );
}
