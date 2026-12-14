import { useEffect, useRef, useState } from 'preact/hooks';
import { api, ApiError, idFromPath, messageOf, ownerToken, store, voterToken, type Answers, type GroupState } from '../lib/client';
import { COLOR_INFO } from '../data/colors';
import { Quiz } from './Quiz';
import { ResultCard } from './ResultCard';
import { SharePanel } from './SharePanel';

const POLL_MS = 4000;
const POLL_FOR_MS = 10 * 60 * 1000;

const RELATIONS = [
  ['friend', 'Friend'],
  ['partner', 'Partner'],
  ['family', 'Family'],
  ['coworker', 'Coworker'],
  ['other', 'Something else'],
  ['self', 'This is me'],
] as const;

export default function GroupApp() {
  const [id, setId] = useState('');
  const [group, setGroup] = useState<GroupState | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [relation, setRelation] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gone, setGone] = useState(false);
  const [notice, setNotice] = useState('');
  const latest = useRef<GroupState | null>(null);

  const load = async (groupId: string) => {
    const known = latest.current;
    const fresh = await api<GroupState>('GET', `groups/${groupId}${known?.results ? `?rev=${known.rev}` : ''}`, { headers: { 'X-Voter': voterToken(groupId) } });
    const next = fresh.unchanged && known ? { ...fresh, results: known.results } : fresh;
    latest.current = next;
    setGroup(next);
    setProblem(null);
  };

  useEffect(() => {
    const groupId = idFromPath();
    setId(groupId);
    const saved = store.get(`idb:relation:${groupId}`);
    if (saved !== null) {
      setRelation(saved || null);
      setStarted(true);
    }
    load(groupId).catch((e) => setProblem(e));
  }, []);

  // Live results: check every few seconds, only while the tab is visible, for 10 minutes.
  const answered = group?.answered ?? false;
  useEffect(() => {
    if (!answered || paused || gone) return;
    const stopAt = Date.now() + POLL_FOR_MS;
    const timer = setInterval(() => {
      if (Date.now() > stopAt) return setPaused(true);
      if (document.visibilityState !== 'visible') return;
      load(id).catch((e) => { if (e instanceof ApiError && e.code === 'not_found') { setGroup(null); setProblem(e); } });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [answered, paused, gone]);

  if (gone) return <Message title="Deleted" text="This group and all its answers are gone." />;
  if (!group && problem) {
    return problem.code === 'not_found'
      ? <Message title="No file under that link" text="It may have been deleted, or part of the link may be missing. Ask for it again, or start your own." />
      : <Message title="This did not load" text={problem.message} retry />;
  }
  if (!group) return <p class="loading" role="status">Pulling the file…</p>;

  const who = group.name ?? 'this person';
  const isOwner = ownerToken.get(id) !== null;

  const start = () => {
    store.set(`idb:relation:${id}`, relation ?? '');
    setNotice('');
    setStarted(true);
    window.scrollTo({ top: 0 });
  };

  const submit = async (answers: Answers) => {
    try {
      await api('POST', `groups/${id}/responses`, { body: { ...answers, relation }, headers: { 'X-Voter': voterToken(id) } });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'self_taken') {
        // Their answers are kept. They only need to choose a different option.
        store.remove(`idb:relation:${id}`);
        setRelation(null);
        setStarted(false);
        setNotice(e.message);
        return Promise.reject(e);
      }
      if (!(e instanceof ApiError && e.code === 'already_answered')) throw e;
    }
    await load(id);
    window.scrollTo({ top: 0 });
  };

  const requestRemoval = async () => {
    if (!confirm('Hide the name on this page for everyone, and ask us to delete the group?')) return;
    try {
      await api('POST', `groups/${id}/remove`);
      setNotice('The name is hidden. We will review the request and delete the group.');
      await load(id);
    } catch (e) {
      setNotice(messageOf(e));
    }
  };
  const deleteGroup = async () => {
    if (!confirm('Delete this group and everyone\'s answers? This cannot be undone.')) return;
    try {
      await api('DELETE', `groups/${id}`, { headers: { 'X-Owner': ownerToken.get(id) ?? '' } });
      ownerToken.remove(id);
      setGone(true);
    } catch (e) {
      setNotice(messageOf(e));
    }
  };

  const footer = (
    <div class="page-tools">
      {group.name && <button type="button" class="text-button" onClick={requestRemoval}>This is about me, remove it</button>}
      {isOwner && <button type="button" class="text-button" onClick={deleteGroup}>Delete this group</button>}
    </div>
  );

  if (!answered && started) {
    return (
      <>
        <Quiz storageKey={`idb:quiz:${id}`} question={relation === 'self' ? 'Which words describe you?' : `Which words describe ${who}?`} submitLabel="See results" onSubmit={submit} />
        {footer}
      </>
    );
  }

  if (!answered) {
    return (
      <>
        {notice && <p class="notice" role="status">{notice}</p>}
        {isOwner && <SharePanel name={group.name} />}
        <section class="card form">
          <p class="tab">{group.name ?? 'Name removed'}</p>
          <h1>What color is {who}?</h1>
          <p>Tap the words that fit. It takes about two minutes. You see the results once you have answered, and nobody is told who picked what.</p>
          <fieldset>
            <legend>How do you know {who}? <span>Optional</span></legend>
            <div class="choices">
              {RELATIONS.map(([value, label]) => (
                <button key={value} type="button" class="word" aria-pressed={relation === value} onClick={() => setRelation(relation === value ? null : value)}>{label}</button>
              ))}
            </div>
            {relation === 'self' && <p class="hint">Your answer will be shown to the group, next to what everyone else said.</p>}
          </fieldset>
          <button type="button" class="button" onClick={start}>Start</button>
        </section>
        {footer}
      </>
    );
  }

  const { others, self, topWords } = group.results ?? { others: null, self: null, topWords: null };
  const people = `${group.raters} ${group.raters === 1 ? 'person' : 'people'}`;
  return (
    <>
      <h1 class="page-title">{group.name ?? 'Name removed'}</h1>
      {notice && <p class="notice" role="status">{notice}</p>}

      {others ? (
        <ResultCard tab={`Rated by ${people}`} result={others} compare={self ? { result: self, mainLabel: 'Everyone else', otherLabel: group.name ? `${group.name}'s own answer` : 'Their own answer' } : undefined}>
          {topWords
            ? (
              <div class="top-words">
                <h3>Words people agree on</h3>
                {topWords.length > 0
                  ? <ul>{topWords.map((w) => <li key={w.text} class={w.color}><span class="dot" aria-hidden="true" />{w.text} <small>{COLOR_INFO[w.color].name}, {w.count} of {group.raters}</small></li>)}</ul>
                  : <p>None yet. You all see {who} differently.</p>}
              </div>
            )
            : <p class="unlock">{3 - group.raters} more {3 - group.raters === 1 ? 'person' : 'people'} to unlock the words you agree on.</p>}
          {group.raters === 1 && <p class="hint">Only one person has answered, so this is their answer alone.</p>}
          {group.raters === 2 && <p class="hint">With only two answers, each of you can work out what the other said.</p>}
        </ResultCard>
      ) : self && (
        <ResultCard tab="Their own answer" result={self}><p class="unlock">Nobody else has answered yet. Share the link to compare.</p></ResultCard>
      )}

      <p class="live" role="status">
        {paused
          ? <>Live updates are paused. <button type="button" class="text-button" onClick={() => { setPaused(false); load(id).catch((e) => setNotice(messageOf(e))); }}>Resume</button></>
          : 'Updates by itself as people answer.'}
      </p>

      <SharePanel name={group.name} />
      <p class="next"><a class="button quiet" href="/rate/">Rate someone else</a></p>
      {footer}
    </>
  );
}

function Message({ title, text, retry = false }: { title: string; text: string; retry?: boolean }) {
  return (
    <section class="card form">
      <h1>{title}</h1>
      <p>{text}</p>
      {retry ? <button type="button" class="button" onClick={() => location.reload()}>Try again</button> : <a class="button" href="/rate/">Rate a friend</a>}
    </section>
  );
}
