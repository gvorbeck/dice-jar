import { useCallback, useMemo } from 'react';
import { useLatest } from '@dice-jar/browser';
import { useDebouncedSave } from '@dice-jar/browser';
import { useOptimisticField } from '@/lib/useOptimisticField';
import { CheckboxGroup, Input, List, Text } from '@/ui';
import { PlaybookSection } from '@/playbook/PlaybookSection';
import type { CharacterData, IntroductionsConfig } from '@/model';

interface IntroductionsProps {
  config?: IntroductionsConfig | undefined;
  data?: CharacterData | undefined;
  onSave?: (data: Partial<CharacterData>) => Promise<void>;
}

interface StepAnswerProps {
  stepId: string;
  // The step's number in the list, which names its answer box.
  number: number;
  value: string;
  onChange: (stepId: string, value: string) => void;
  onBlur: (stepId: string, value: string) => void;
}

// One answer box per introductions step, so players can write out their
// response right under the prompt.
const StepAnswer = ({ stepId, number, value, onChange, onBlur }: StepAnswerProps) => (
  <Input
    multiline
    rows={2}
    className="mt-1"
    value={value}
    placeholder="Write your answer…"
    aria-label={`Your answer to introduction ${number}`}
    onChange={(e) => onChange(stepId, e.target.value)}
    onBlur={(e) => onBlur(stepId, e.target.value)}
  />
);

export const Introductions = ({ config, data, onSave }: IntroductionsProps = {}) => {
  const onSaveRef = useLatest(onSave);
  const {
    value: questions,
    ref: questionsRef,
    save: saveQuestions,
  } = useOptimisticField(
    data?.introductionQuestions ?? {},
    (next) => onSaveRef.current?.({ introductionQuestions: next }) ?? Promise.resolve(),
    'Failed to save.',
  );

  // answers tracks the same pendingRef as the debounced save below, so a remote
  // snapshot echo can't clobber in-progress typing while a write is in flight.
  const {
    value: answers,
    ref: answersRef,
    setValue: setAnswers,
    pendingRef: answersPendingRef,
  } = useOptimisticField(
    data?.introductionAnswers ?? {},
    (next) => onSaveRef.current?.({ introductionAnswers: next }) ?? Promise.resolve(),
    'Failed to save.',
  );

  const saveAnswers = (next: Record<string, string>) => onSaveRef.current?.({ introductionAnswers: next }) ?? Promise.resolve();
  // onSuccess fires on a real write AND on a deduped no-op flush, so the pending
  // flag always clears — otherwise a redundant flush would leave it stuck true
  // and block every later remote sync of the answers.
  const { onChange: debouncedSaveAnswers, flush: flushAnswers } = useDebouncedSave(saveAnswers, 1000, undefined, () => {
    answersPendingRef.current = false;
  });

  const handleQuestion = useCallback(
    (id: string, checked: boolean) => {
      saveQuestions({ ...questionsRef.current, [id]: checked });
    },
    [saveQuestions, questionsRef],
  );

  const handleAnswerChange = useCallback(
    (stepId: string, value: string) => {
      const next = { ...answersRef.current, [stepId]: value };
      setAnswers(next);
      answersPendingRef.current = true;
      debouncedSaveAnswers(next);
    },
    [setAnswers, debouncedSaveAnswers, answersPendingRef, answersRef],
  );

  const handleAnswerBlur = useCallback(
    (stepId: string, value: string) => {
      const next = { ...answersRef.current, [stepId]: value };
      setAnswers(next);
      answersPendingRef.current = true;
      flushAnswers(next);
    },
    [setAnswers, flushAnswers, answersPendingRef, answersRef],
  );

  const items = useMemo(() => {
    if (!config) return [];
    const { step3, step4Questions, step6Questions } = config;
    const answerFor = (number: number) => {
      const stepId = `step-${number}`;
      return (
        <StepAnswer stepId={stepId} number={number} value={answers[stepId] ?? ''} onChange={handleAnswerChange} onBlur={handleAnswerBlur} />
      );
    };
    return [
      <div key="step-1" className="col gap-2">
        <Text font="serif" color="muted" leading="tight">
          On your first turn, **introduce yourself** by name, pronouns, background, origin, and appearance.
        </Text>
        {answerFor(1)}
      </div>,
      <div key="step-2" className="col gap-2">
        <Text font="serif" color="muted" leading="tight">
          On your second turn, **describe your special possessions** and how you contribute to the village (beyond working the fields).
        </Text>
        {answerFor(2)}
      </div>,
      <div key="step-3" className="col gap-2">
        <Text font="serif" color="muted" leading="tight">
          {step3}
        </Text>
        {answerFor(3)}
      </div>,
      <div key="step-4" className="col gap-2">
        <Text font="serif" color="muted" leading="tight">
          On your next turn, **answer one of the following**, naming one or more NPCs who live in Stonetop.
        </Text>
        <div className="introductions-question-list">
          <CheckboxGroup
            items={step4Questions.map(({ id, text }) => ({ id, label: text }))}
            checked={questions}
            onChange={handleQuestion}
          />
        </div>
        {answerFor(4)}
      </div>,
      <Text key="step-5" font="serif" color="muted" leading="tight">
        Go around again. Answer another question from 4, or pass. When everyone has passed, go on.
      </Text>,
      <div key="step-6" className="col gap-2">
        <Text font="serif" color="muted" leading="tight">
          On your next turn, **ask your fellow PCs one of these**. When others ask you, answer as you like.
        </Text>
        <div className="introductions-question-list">
          <CheckboxGroup
            items={step6Questions.map(({ id, text }) => ({ id, label: text }))}
            checked={questions}
            onChange={handleQuestion}
          />
        </div>
        {answerFor(6)}
      </div>,
      <Text key="step-7" font="serif" color="muted" leading="tight">
        Go around again. Ask another question from 6, or pass. When everyone has passed, go on.
      </Text>,
      <Text key="step-8" font="serif" color="muted" leading="tight">
        Add your home to the steading playbook. When everyone is done, let spring break forth!
      </Text>,
    ];
  }, [config, questions, answers, handleQuestion, handleAnswerChange, handleAnswerBlur]);

  if (!config) return <PlaybookSection title="Introductions" />;

  return (
    <PlaybookSection title="Introductions" collapsible>
      <Text font="serif" color="muted" className="introductions-intro">
        Wait here for everyone else. When everyone's ready, take turns introducing your characters. When **someone reveals something and you
        want to know more**, ask them about it. When **someone asks you a question**, answer it truthfully.
      </Text>
      <List variant="numbered" items={items} />
    </PlaybookSection>
  );
};
