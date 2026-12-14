import { useEffect, useState } from 'preact/hooks';
import { api } from '../lib/client';

const GOAL = 1000;

/** The static text stands until there is a number worth showing, or if the request fails. */
export default function Counter() {
  const [people, setPeople] = useState(0);
  useEffect(() => {
    api<{ people: number }>('GET', 'stats').then((s) => setPeople(s.people), () => {});
  }, []);

  if (people < 25) return <p class="counter"><b>{GOAL.toLocaleString('en')}</b> people rated, and we publish the first big report. You are early.</p>;
  if (people < GOAL) return <p class="counter"><b>{people.toLocaleString('en')}</b> people rated so far. At {GOAL.toLocaleString('en')}, we publish the first big report.</p>;
  return <p class="counter"><b>{people.toLocaleString('en')}</b> people rated so far.</p>;
}
