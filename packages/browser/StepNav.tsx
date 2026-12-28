import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';

/**
 * The links of a creator or a sheet: a nav of React Aria buttons, `ol.steps` > `li` > `.steps__step` with `.steps__number`, `.steps__name`
 * and the step's `mark`. The open one has `aria-current="step"`.
 */
export const StepNav = ({
  label,
  steps,
  step,
  onStep,
  mark,
}: {
  label: string;
  steps: readonly string[];
  step: number;
  onStep: (i: number) => void;
  mark?: ((i: number) => ReactNode) | false | undefined;
}) => (
  <nav aria-label={label}>
    {/* list-style: none drops the list role in Safari, so it is set again. */}
    <ol className="steps" role="list">
      {steps.map((s, i) => (
        <li key={s}>
          <Button className="steps__step" {...(i === step && { 'aria-current': 'step' as const })} onPress={() => onStep(i)}>
            <span className="steps__number">{i + 1}</span> <span className="steps__name">{s}</span>
            {mark && mark(i)}
          </Button>
        </li>
      ))}
    </ol>
  </nav>
);
