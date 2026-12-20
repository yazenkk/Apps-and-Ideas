import { useEffect, useState } from 'preact/hooks';
import { api, ApiError, idFromPath, messageOf, ownerToken, type Result } from '../lib/client';
import { HumanCheck } from './HumanCheck';
import { ResultCard } from './ResultCard';

/** Off until the site has its own domain to send from (see deploy.env). */
const EMAIL_ON = import.meta.env.PUBLIC_EMAIL !== 'off';

export default function SoloResult() {
  const [id, setId] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const resultId = idFromPath();
    setId(resultId);
    api<Result>('GET', `solo/${resultId}`).then(setResult, (e) =>
      setProblem(e instanceof ApiError && e.code === 'not_found' ? 'There are no results at this link. They may have been deleted.' : messageOf(e)));
  }, []);

  const remove = async () => {
    if (!confirm('Delete these results? This cannot be undone.')) return;
    try {
      await api('DELETE', `solo/${id}`, { headers: { 'X-Owner': ownerToken.get(id) ?? '' } });
      ownerToken.remove(id);
      setResult(null);
      setProblem('Your results are deleted.');
    } catch (e) {
      alert(messageOf(e));
    }
  };

  if (problem) return <section class="card form"><h1>Nothing to show</h1><p>{problem}</p><a class="button" href="/me/">Rate yourself</a></section>;
  if (!result) return <p class="loading" role="status">Pulling your file…</p>;

  return (
    <>
      <h1 class="page-title">Your results</h1>
      <ResultCard tab="Rated by you" result={result} />
      <section class="invite">
        <h2>Now find out if your friends agree</h2>
        <p>Start a group with your own name in it, then send the link around. Choose “This is me” to see your answer next to theirs.</p>
        <a class="button" href="/rate/">Ask my friends</a>
      </section>
      {EMAIL_ON && <EmailForm id={id} />}
      {ownerToken.get(id) && <div class="page-tools"><button type="button" class="text-button" onClick={remove}>Delete these results</button></div>}
    </>
  );
}

function EmailForm({ id }: { id: string }) {
  const [email, setEmail] = useState('');
  const [newsletter, setNewsletter] = useState(false);
  const [open, setOpen] = useState(false);
  const [humanToken, setHumanToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: Event) => {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      const sent = await api<{ newsletter: boolean }>('POST', `solo/${id}/email`, { body: { email, newsletter, humanToken } });
      setDone(`Sent to ${email}.${!newsletter ? '' : sent.newsletter ? ' A second email asks you to confirm the newsletter.' : ' The newsletter sign-up did not work, so try that again later.'}`);
    } catch (e) {
      setError(messageOf(e));
      setAttempt((n) => n + 1);
    }
    setSending(false);
  };

  if (done) return <p class="notice" role="status">{done}</p>;
  if (!open) return <p class="next"><button type="button" class="button quiet" onClick={() => setOpen(true)}>Email this to me</button></p>;
  return (
    <form class="card form" onSubmit={submit} noValidate>
      <h2>Email this to me</h2>
      <label for="email">Your email address</label>
      <input id="email" type="email" autoComplete="email" value={email} aria-describedby="email-hint" onInput={(e) => setEmail(e.currentTarget.value)} />
      <p class="hint" id="email-hint">We use it for this one email and don't store it.</p>
      <label class="check"><input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.currentTarget.checked)} /> Also send me the newsletter, including the big report when 1,000 people have been rated. This keeps my address until I unsubscribe.</label>
      <HumanCheck onToken={setHumanToken} onError={setError} attempt={attempt} />
      <p class="error" role="alert">{error}</p>
      <button class="button" disabled={sending || !humanToken}>{sending ? 'Sending…' : 'Send my results'}</button>
    </form>
  );
}
