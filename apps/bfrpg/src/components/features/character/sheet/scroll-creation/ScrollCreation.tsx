import { Button } from '@dice-jar/browser';
import { Icon } from '@/components/ui';
import { useModal } from '@/hooks';
import type { Character } from '@/types';
import { SectionWrapper } from '@/components/ui/core/layout';

import { useScrollCreation } from './hooks/useScrollCreation';
import { useScrollActions } from './hooks/useScrollActions';
import { SpellcrafterBonuses, ActiveScrolls, CompletedScrolls, ScrollCreationModal, EmptyState } from './components';
import './ScrollCreation.css';

interface ScrollCreationProps {
  character: Character;
  onCharacterChange?: (character: Character) => void;
  isOwner?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function ScrollCreation({
  character,
  onCharacterChange,
  isOwner = false,
  className = '',
  size = 'md',
}: ScrollCreationProps) {
  const { isOpen: isCreateModalOpen, open: openCreateModal, close: closeCreateModal } = useModal();

  const {
    canCreateScrolls,
    scrollCreationBonuses,
    projects,
    activeProjects,
    completedProjects,
    calculateScrollCost,
    calculateScrollTime,
    calculateSuccessRate,
  } = useScrollCreation(character);

  const { createProject, updateProject, completeProject, deleteProject } = useScrollActions({
    character,
    onCharacterChange,
    scrollCreationBonuses,
    calculateScrollCost,
    calculateScrollTime,
  });

  if (!canCreateScrolls) {
    return null; // Don't render for non-Spellcrafters
  }

  return (
    <>
      <SectionWrapper
        title={
          <div className="scrolls-title">
            <span>Scroll Creation</span>
            {isOwner && (
              <Button
                variant="primary"
                size="sm"
                onPress={openCreateModal}
                disabled={!canCreateScrolls}
                title={!canCreateScrolls ? 'Must be a Spellcrafter to create scrolls' : 'Start new scroll'}
                icon={<Icon name="plus" size="sm" />}
              >
                New Scroll
              </Button>
            )}
          </div>
        }
        className={className}
        size={size}
      >
        <div className="scrolls-body">
          {/* Spellcrafter Bonuses Info */}
          {scrollCreationBonuses && <SpellcrafterBonuses bonuses={scrollCreationBonuses} />}

          {/* Active Scrolls */}
          <ActiveScrolls
            projects={activeProjects}
            isOwner={isOwner}
            onUpdateProject={updateProject}
            onCompleteProject={completeProject}
            onDeleteProject={deleteProject}
          />

          {/* Completed Scrolls */}
          <CompletedScrolls projects={completedProjects} isOwner={isOwner} onDeleteProject={deleteProject} />
        </div>

        {/* Empty State */}
        {projects.length === 0 && <EmptyState isOwner={isOwner} onCreateScroll={openCreateModal} />}
      </SectionWrapper>

      {/* Create Scroll Modal */}
      <ScrollCreationModal
        isOpen={isCreateModalOpen}
        onClose={closeCreateModal}
        onCreateProject={createProject}
        calculateScrollCost={calculateScrollCost}
        calculateScrollTime={calculateScrollTime}
        calculateSuccessRate={calculateSuccessRate}
      />
    </>
  );
}
