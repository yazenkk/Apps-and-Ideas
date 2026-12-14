import { COLORS } from '../data/words';
import { COLOR_INFO, describe } from '../data/colors';
import type { Result } from '../lib/client';

interface Props {
  tab: string;
  result: Result;
  /** A second answer to show beside the first, with a name for each. */
  compare?: { result: Result; mainLabel: string; otherLabel: string };
  children?: preact.ComponentChildren;
}

/** Decorative: the number beside it carries the value. */
const Bar = ({ percent }: { percent: number }) => (
  <span class="bar" aria-hidden="true">{percent > 0 && <span class="fill" style={{ width: `${percent}%` }} />}</span>
);

export function ResultCard({ tab, result, compare, children }: Props) {
  return (
    <article class="card result">
      <p class="tab">{tab}</p>
      <h2 class="headline">
        {result.dominant.map((color, i) => (
          <span key={color}>{i > 0 && <i>/ </i>}<b>{result.percents[color]}%</b> {COLOR_INFO[color].name} </span>
        ))}
      </h2>
      <p class="describe">{describe(result.dominant)}</p>

      {compare && (
        <p class="legend"><span class="key solid" /> {compare.mainLabel} <span class="key outline" /> {compare.otherLabel}</p>
      )}
      <dl class="bars">
        {COLORS.map((color) => (
          <div key={color} class={`bar-row ${color}`}>
            <dt>{COLOR_INFO[color].name}</dt>
            <dd>
              <Bar percent={result.percents[color]} />
              <span class="value">{compare && <span class="sr-only">{compare.mainLabel}: </span>}{result.percents[color]}%</span>
            </dd>
            {compare && (
              <dd class="second">
                <Bar percent={compare.result.percents[color]} />
                <span class="value"><span class="sr-only">{compare.otherLabel}: </span>{compare.result.percents[color]}%</span>
              </dd>
            )}
          </div>
        ))}
      </dl>
      {children}
    </article>
  );
}
