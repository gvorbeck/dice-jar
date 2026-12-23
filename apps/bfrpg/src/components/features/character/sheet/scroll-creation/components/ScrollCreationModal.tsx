import { CLEAR } from '@/components/ui/core/primitives/ClearIcon';
import { Button, Field, NumField } from '@dice-jar/browser';
import { MAX_SPELL_LEVEL } from '@/constants';
import { useFormValidation } from '@/hooks';
import { Modal } from '@/components/modals';
import './../ScrollCreation.css';

interface ScrollCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateProject: (projectData: { spellName: string; spellLevel: number; notes: string }) => void;
  calculateScrollCost: (spellLevel: number) => number;
  calculateScrollTime: (spellLevel: number) => number;
  calculateSuccessRate: (spellLevel: number) => number;
}

export const ScrollCreationModal = ({
  isOpen,
  onClose,
  onCreateProject,
  calculateScrollCost,
  calculateScrollTime,
  calculateSuccessRate,
}: ScrollCreationModalProps) => {
  const initialProjectData = {
    spellName: '',
    spellLevel: 1,
    notes: '',
  };

  const {
    formData: newProject,
    handleFieldChange: handleProjectFieldChange,
    resetForm: resetProjectForm,
    isValid: isProjectValid,
  } = useFormValidation(initialProjectData, (data) => Boolean(data.spellName.trim()));

  const handleCreateProject = () => {
    if (!newProject.spellName.trim()) return;

    onCreateProject(newProject);
    resetProjectForm();
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Scroll" size="md">
      <div className="form-stack">
        <Field
          label="Spell Name"
          value={newProject.spellName}
          onChange={(value) => handleProjectFieldChange('spellName', value)}
          placeholder="Enter spell name..."
          clearable={CLEAR}
        />

        <NumField
          label="Spell Level"
          value={newProject.spellLevel}
          onChange={(value) => handleProjectFieldChange('spellLevel', value)}
          min={1}
          max={MAX_SPELL_LEVEL}
        />

        <div className="scroll-estimate">
          <div>
            <strong>Estimated Cost:</strong>
            <br />
            {calculateScrollCost(newProject.spellLevel)} gp
          </div>
          <div>
            <strong>Estimated Time:</strong>
            <br />
            {calculateScrollTime(newProject.spellLevel)} {calculateScrollTime(newProject.spellLevel) === 1 ? 'day' : 'days'}
          </div>
          <div>
            <strong>Success Rate:</strong>
            <br />
            {calculateSuccessRate(newProject.spellLevel)}%
          </div>
        </div>

        <Field
          label="Notes (Optional)"
          value={newProject.notes}
          onChange={(value) => handleProjectFieldChange('notes', value)}
          placeholder="Add any notes about this project..."
          rows={3}
          area
        />

        <div className="scroll-form-actions">
          <Button variant="primary" size="md" onPress={handleCreateProject} disabled={!isProjectValid}>
            Start Scroll
          </Button>
          <Button size="md" variant="secondary" onPress={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
};
