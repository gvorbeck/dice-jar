import { useState } from 'react';
import Modal from '@/components/modals/base/Modal';
import { Select } from '@dice-jar/browser';
import { Icon } from '@/components/ui/core/display/Icon';
import Callout from '@/components/ui/core/feedback/Callout';
import { getCharacterById } from '@/services';
import { generateCharacterSheetText, sanitizeFilename, formatDate } from '@/utils/characterExport';
import { downloadJson, downloadText, useRun, useToast, Button } from '@dice-jar/browser';
import { getErrorMessage } from '@/utils';
import type { CharacterListItem } from '@/services';
import './ExportCharacterModal.css';

interface ExportCharacterModalProps {
  isOpen: boolean;
  onClose: () => void;
  characters: CharacterListItem[];
  userId: string;
}

type ExportFormat = 'json' | 'txt';

const formatOptions = [
  { value: 'json', label: 'JSON (Machine-readable)' },
  { value: 'txt', label: 'TXT (Character Sheet)' },
];

export default function ExportCharacterModal({ isOpen, onClose, characters, userId }: ExportCharacterModalProps) {
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('json');
  const { busy: exporting, err: error, run, clear } = useRun((e) => getErrorMessage(e, 'An error occurred while exporting the character'));
  const { addToast } = useToast();

  const handleExport = async () => {
    await run(async () => {
      if (!selectedCharacterId) throw new Error('Please select a character to export');
      const fullCharacter = await getCharacterById(userId, selectedCharacterId);
      if (!fullCharacter) throw new Error('Character not found. Please refresh the page and try again.');

      const baseFilename = `${sanitizeFilename(fullCharacter.name)}_${formatDate()}`;
      if (exportFormat === 'json') downloadJson(`${baseFilename}.json`, fullCharacter);
      else downloadText(`${baseFilename}.txt`, generateCharacterSheetText(fullCharacter));

      addToast(`Exported ${fullCharacter.name} as ${exportFormat.toUpperCase()}`, 'success');
      onClose();
      setSelectedCharacterId(null);
    });
  };

  const handleClose = () => {
    if (exporting) return; // Prevent closing while exporting
    setSelectedCharacterId(null);
    clear();
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Export Character" size="md">
      <div className="modal__stack">
        {/* Character Selection */}
        <div>
          <span id="export-character-label" className="export-label">
            Select Character
          </span>
          <div role="group" aria-labelledby="export-character-label" className="export-list">
            {characters.map((char) => (
              <button
                key={char.id}
                onClick={() => setSelectedCharacterId(char.id)}
                disabled={exporting}
                className="export-pick"
                aria-pressed={selectedCharacterId === char.id}
              >
                <div className="export-pick__name">{char.name}</div>
                <div className="export-pick__meta">
                  Level {char.level} {char.class} • {char.race}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Format Selection */}
        <Select
          visible
          label="Export Format"
          options={formatOptions}
          value={exportFormat}
          onChange={(value) => setExportFormat(value as ExportFormat)}
          disabled={exporting}
        />

        {/* Error Display */}
        {error && <Callout variant="error">{error}</Callout>}

        {/* Action Buttons */}
        <div className="modal__actions">
          <Button variant="secondary" size="md" onPress={handleClose} disabled={exporting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            onPress={handleExport}
            disabled={!selectedCharacterId || exporting}
            loading={exporting}
            loadingText="Exporting..."
            icon={<Icon name="clipboard" size="sm" />}
          >
            Export Character
          </Button>
        </div>
      </div>
    </Modal>
  );
}
