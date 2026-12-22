import { clamp } from '@dice-jar/clamp';
import { Button } from '@dice-jar/browser';
import type { ReactNode } from 'react';
import { useStepAnnouncements } from '@/hooks';
import { useValidationAnnouncements } from '@/hooks';
import { memo, useEffect, useCallback, useRef } from 'react';
import { Typography, Card } from '@/components/ui/core/display';
import { Icon } from '@/components/ui/core/display/Icon';
import { TextHeader } from './TextHeader';
import List, { StepListItem } from './List';
import './Stepper.css';

interface StepItem {
  title: string;
  content: string | ReactNode;
}

interface StepperProps {
  step?: number;
  setStep?: (step: number) => void;
  stepItems: StepItem[];
  nextDisabled?: boolean;
  prevDisabled?: boolean;
  onNext?: () => void;
  onPrevious?: () => void;
  validationMessage?: string;
}

function Stepper({
  step = 0,
  setStep = () => {},
  stepItems,
  nextDisabled = false,
  prevDisabled = false,
  onNext,
  onPrevious,
  validationMessage,
}: StepperProps) {
  // Ensure currentStep is within bounds
  const safeCurrentStep = clamp(step, 0, stepItems.length - 1);
  const currentStepItem = stepItems[safeCurrentStep];

  // Announce step changes to screen readers
  useStepAnnouncements(safeCurrentStep, stepItems);

  // Announce validation errors to screen readers
  const { announceValidationErrors } = useValidationAnnouncements();

  // Announce validation messages when they change
  useEffect(() => {
    if (validationMessage) {
      announceValidationErrors([validationMessage], `Step ${safeCurrentStep + 1}`);
    }
  }, [validationMessage, safeCurrentStep, announceValidationErrors]);

  const handleStepChange = useCallback(
    (direction: 'next' | 'previous') => {
      if (direction === 'next') {
        if (onNext) {
          onNext();
        } else {
          setStep(safeCurrentStep + 1);
        }
      } else {
        if (onPrevious) {
          onPrevious();
        } else {
          setStep(safeCurrentStep - 1);
        }
      }
    },
    [onNext, onPrevious, safeCurrentStep, setStep],
  );

  // A move by arrow key can disable the button that has the focus. The page body then gets it, and the keys stop.
  const keyTargetRef = useRef<Element | null>(null);
  useEffect(() => {
    const from = keyTargetRef.current;
    keyTargetRef.current = null;
    if (!from?.matches(':disabled')) return;
    const next = from.closest('.stepper__nav') ? '[aria-current="step"]' : '.stepper__controls button:not(:disabled)';
    from.closest('.stepper')?.querySelector<HTMLElement>(next)?.focus();
  }, [safeCurrentStep]);

  // Add keyboard navigation for step controls
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // A field, a tab or another button keeps its arrow keys, so only the stepper's own controls take them.
      if (!(event.target as Element).closest?.('.stepper__nav, .stepper__controls')) return;
      // Alt+Left is the browser's Back key.
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (safeCurrentStep > 0 && !prevDisabled) {
          keyTargetRef.current = event.target as Element;
          handleStepChange('previous');
        }
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        if (safeCurrentStep < stepItems.length - 1 && !nextDisabled) {
          keyTargetRef.current = event.target as Element;
          handleStepChange('next');
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [safeCurrentStep, stepItems.length, nextDisabled, prevDisabled, handleStepChange]);

  const handleStepClick = (index: number) => {
    if (index <= safeCurrentStep) {
      setStep(index);
    }
  };

  if (!stepItems || stepItems.length === 0) {
    return <div>No steps available</div>;
  }

  return (
    <div className="stepper" role="region" aria-labelledby="stepper-heading" aria-describedby="stepper-instructions">
      {/* Hidden instructions for keyboard navigation */}
      <div id="stepper-instructions" className="sr-only">
        Use arrow keys to navigate between steps when focus is on the step list or the Previous and Next buttons. Tab to navigate between
        interactive elements.
      </div>
      {/* Screen reader announcement */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        Step {safeCurrentStep + 1} of {stepItems.length}: {currentStepItem?.title || 'Unknown step'}
      </div>

      {/* Step Navigation - Hidden on mobile, visible on large screens */}
      <aside className="stepper__aside">
        <nav role="navigation" aria-label="Step navigation" className="stepper__nav">
          <Typography variant="sectionHeading" as="h3">
            Steps
          </Typography>
          <List variant="steps" spacing="loose" aria-label="Progress steps">
            {stepItems.map((item, index) => {
              const isActive = index === safeCurrentStep;
              const isCompleted = index < safeCurrentStep;
              const isAccessible = index <= safeCurrentStep;

              const state = isActive ? 'active' : isCompleted ? 'completed' : 'upcoming';

              return (
                <StepListItem key={index}>
                  <button
                    onClick={() => handleStepClick(index)}
                    disabled={!isAccessible}
                    className="stepper__step"
                    data-state={state}
                    aria-current={isActive ? 'step' : undefined}
                  >
                    <div className="stepper__number">
                      {isCompleted ? <Icon name="check" size="md" aria-hidden={true} /> : <span aria-hidden="true">{index + 1}</span>}
                    </div>
                    <div className="stepper__step-text">
                      <TextHeader variant="h6" as="span" size="sm" underlined={false}>
                        {item.title}
                      </TextHeader>
                      {isActive && <div className="stepper__step-note">Current step</div>}
                      {isCompleted && <div className="stepper__step-note">Completed</div>}
                    </div>
                  </button>
                </StepListItem>
              );
            })}
          </List>
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="stepper__main">
        {/* Mobile Step Indicator */}
        <div className="stepper__mobile">
          <Card variant="standard">
            <div className="stepper__mobile-head">
              <Typography variant="sectionHeading" color="zinc" as="h3">
                Step {safeCurrentStep + 1} of {stepItems.length}
              </Typography>
              <div className="stepper__percent">{Math.round(((safeCurrentStep + 1) / stepItems.length) * 100)}%</div>
            </div>
            <progress
              className="stepper__progress"
              value={safeCurrentStep + 1}
              max={stepItems.length}
              aria-label={`Step ${safeCurrentStep + 1} of ${stepItems.length}`}
            />
          </Card>
        </div>

        {/* Step Controls */}
        <nav role="navigation" aria-label="Step controls" className="stepper__controls">
          <Button
            onPress={() => handleStepChange('previous')}
            disabled={prevDisabled || safeCurrentStep === 0}
            variant="ghost"
            size="lg"
            className="stepper__prev"
            icon={<Icon name="chevron-left" size="md" />}
            aria-label={`Go to previous step: ${safeCurrentStep > 0 ? stepItems[safeCurrentStep - 1]?.title || 'Previous step' : ''}`}
          >
            Previous
          </Button>

          <Button
            onPress={() => handleStepChange('next')}
            disabled={nextDisabled || (safeCurrentStep === stepItems.length - 1 && !onNext)}
            variant="primary"
            size="lg"
            className="stepper__next"
            {...(safeCurrentStep < stepItems.length - 1 && {
              icon: <Icon name="chevron-right" size="md" />,
            })}
            aria-label={`Go to next step: ${
              safeCurrentStep < stepItems.length - 1 ? stepItems[safeCurrentStep + 1]?.title || 'Next step' : 'Complete'
            }`}
          >
            {safeCurrentStep === stepItems.length - 1 ? 'Complete' : 'Next'}
          </Button>
        </nav>

        {/* Validation Message */}
        {validationMessage && (
          <div className="stepper__error">
            <div role="alert" aria-live="polite" className="stepper__error-box">
              <Icon name="exclamation-triangle" size="md" aria-hidden={true} />
              <div>{validationMessage}</div>
            </div>
          </div>
        )}

        {/* Step Content */}
        <section aria-labelledby="step-content-heading" role="tabpanel" aria-live="polite" className="stepper__content">
          <Typography variant="h2" as="h2" id="step-content-heading" weight="bold" color="zinc">
            {currentStepItem?.title || 'Step'}
          </Typography>
          <div>{currentStepItem?.content}</div>
        </section>
      </div>
    </div>
  );
}

export default memo(Stepper);
