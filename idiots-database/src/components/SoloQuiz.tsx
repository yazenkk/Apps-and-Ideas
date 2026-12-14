import { useState } from 'preact/hooks';
import { api, ownerToken, type Answers } from '../lib/client';
import { HumanCheck } from './HumanCheck';
import { Quiz } from './Quiz';

export default function SoloQuiz() {
  const [humanToken, setHumanToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState('');

  const submit = async (answers: Answers) => {
    try {
      const created = await api<{ id: string; ownerToken: string }>('POST', 'solo', { body: { ...answers, humanToken } });
      ownerToken.set(created.id, created.ownerToken);
      location.href = `/r/${created.id}/`;
    } catch (e) {
      setAttempt((n) => n + 1);
      throw e;
    }
  };

  return (
    <>
      <Quiz storageKey="idb:quiz:solo" question="Which words describe you?" submitLabel="See my results" waiting={!humanToken} onSubmit={submit} />
      <HumanCheck onToken={setHumanToken} onError={setProblem} attempt={attempt} />
      <p class="error" role="alert">{problem}</p>
    </>
  );
}
