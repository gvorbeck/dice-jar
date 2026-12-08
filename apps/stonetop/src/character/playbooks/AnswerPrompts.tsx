import { Field } from '@dice-jar/browser';

interface AnswerPrompt {
  key: string;
  label: string;
}

interface AnswerPromptsProps {
  prompts: AnswerPrompt[];
  answers: Record<string, string>;
  onAnswer: (key: string, value: string) => void;
  onFlush?: (() => void) | undefined;
}

export const AnswerPrompts = ({ prompts, answers, onAnswer, onFlush }: AnswerPromptsProps) => (
  <>
    {prompts.map(({ key, label }) => (
      <Field key={key} area label={label} value={answers[key] ?? ''} onChange={(v) => onAnswer(key, v)} onBlur={onFlush} />
    ))}
  </>
);
