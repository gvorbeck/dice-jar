import { shrinkImage } from '@/utils/image';
import { useCallback, useState } from 'react';
import { useLatest, useUndoToast, Button } from '@dice-jar/browser';
import FileUpload from '@/components/ui/core/primitives/FileUpload';
import { Icon } from '@/components/ui/core/display/Icon';
import Image from '@/components/ui/core/display/Image';
import Card from '@/components/ui/core/display/Card';
import Typography from '@/components/ui/core/display/Typography';
import type { Character } from '@/types';
import { FILE_UPLOAD } from '@/constants';
import './AvatarSelector.css';

interface AvatarSelectorProps {
  inModal?: boolean;
  character: Character;
  onCharacterChange: (character: Character) => void;
}

// List of stock avatars available in /public/avatars/
const STOCK_AVATARS = [
  'cleric-man-1.webp',
  'dwarf-man-1.webp',
  'elf-man-1.webp',
  'elf-woman-1.webp',
  'elf-woman-2.webp',
  'elf-woman-3.webp',
  'gnome-boy-1.webp',
  'thief-man-1.webp',
  'thief-woman-1.webp',
  'warrior-man-1.webp',
  'warrior-man-2.webp',
  'warrior-man-3.webp',
  'warrior-man-4.webp',
  'warrior-man-5.webp',
  'warrior-woman-1.webp',
  'warrior-woman-2.webp',
  'warrior-woman-3.webp',
  'wizard-man-1.webp',
  'wizard-woman-1.webp',
  'wizard-woman-3.webp',
];

function AvatarSelector({ character, onCharacterChange, inModal }: AvatarSelectorProps) {
  // A popup's title is level 2, so what is in it starts one level higher than on a page.
  const [top, sub] = inModal ? (['h3', 'h4'] as const) : (['h4', 'h5'] as const);
  const [uploadError, setUploadError] = useState<string>('');

  // Determine if current avatar is a stock avatar or custom upload
  const isCustomAvatar = character.avatar && !character.avatar.startsWith('/avatars/');
  const selectedStockAvatar = character.avatar?.startsWith('/avatars/') ? character.avatar : null;

  const handleStockAvatarSelect = useCallback(
    (avatarPath: string) => {
      onCharacterChange({
        ...character,
        avatar: `/avatars/${avatarPath}`,
      });
      setUploadError('');
    },
    [character, onCharacterChange],
  );

  const latest = useLatest(character);

  const handleCustomUpload = useCallback(
    (file: File | null) => {
      setUploadError('');

      if (!file) {
        return;
      }

      // Validate file type
      if (!file.type.startsWith('image/')) {
        setUploadError('Please select an image file');
        return;
      }

      // Validate file size (max 2MB for avatars)
      if (file.size > FILE_UPLOAD.AVATAR_MAX_SIZE_BYTES) {
        setUploadError(`Image must be smaller than ${FILE_UPLOAD.AVATAR_MAX_SIZE_MB}MB`);
        return;
      }

      shrinkImage(file)
        .then((avatar) => onCharacterChange({ ...latest.current, avatar }))
        .catch(() => setUploadError('Failed to read the image file'));
    },
    [latest, onCharacterChange],
  );

  // Undo puts the avatar back on the character as it is when pressed, so changes made since are kept.
  const undoToast = useUndoToast();

  const handleClearAvatar = useCallback(() => {
    const previous = character.avatar;
    const updatedCharacter = { ...character };
    delete updatedCharacter.avatar;
    onCharacterChange(updatedCharacter);
    setUploadError('');
    if (previous) undoToast('Removed avatar', () => onCharacterChange({ ...latest.current, avatar: previous }));
  }, [character, onCharacterChange, undoToast, latest]);

  const getAvatarDisplayName = useCallback((filename: string): string => {
    // Simply return the index position + 1 for a neutral numbering system
    const index = STOCK_AVATARS.indexOf(filename);
    return `Avatar ${index + 1}`;
  }, []);

  return (
    <div className="avatar-picker">
      <header>
        <Typography variant="sectionHeading" as={top} className="icon__heading">
          <Icon name="user" size="md" />
          Avatar
        </Typography>
        <Card variant="info" size="compact">
          <Typography variant="helper" color="amber">
            Choose a stock avatar or upload your own image to represent your character.
          </Typography>
        </Card>
      </header>

      {/* Current Avatar Preview */}
      {character.avatar && (
        <Card variant="success" className="avatar-current">
          <Typography variant="baseSectionHeading" as={sub} className="icon__heading">
            <Icon name="check-circle" size="sm" />
            Current Avatar
          </Typography>
          <div className="avatar-current__row">
            <Image variant="avatar" size="lg" src={character.avatar} alt={`${character.name || 'Character'} avatar`} />
            <div>
              <div className="avatar-current__name">
                {isCustomAvatar ? 'Custom Upload' : getAvatarDisplayName(character.avatar.split('/').pop() || '')}
              </div>
              <Button variant="destructive" size="sm" onPress={handleClearAvatar}>
                Remove Avatar
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Stock Avatars */}
      <Card variant="standard">
        <Typography variant="baseSectionHeading" as={sub} className="icon__heading">
          <Icon name="photo" size="sm" />
          Stock Avatars
        </Typography>
        <div className="avatar-grid">
          {STOCK_AVATARS.map((avatar) => {
            const avatarPath = `/avatars/${avatar}`;
            const isSelected = selectedStockAvatar === avatarPath;

            return (
              <Button
                size="md"
                key={avatar}
                variant="ghost"
                onPress={() => handleStockAvatarSelect(avatar)}
                aria-label={`Select ${getAvatarDisplayName(avatar)} avatar`}
                className="avatar-pick"
                data-selected={isSelected || undefined}
              >
                <Image
                  variant="standard"
                  src={avatarPath}
                  alt={getAvatarDisplayName(avatar)}
                  fallback={
                    <div className="avatar-missing">
                      <span>N/A</span>
                    </div>
                  }
                />
                {isSelected && (
                  <div className="avatar-check">
                    <Icon name="check" size="xs" />
                  </div>
                )}
              </Button>
            );
          })}
        </div>
      </Card>

      {/* Custom Upload */}
      <Card variant="standard">
        <Typography variant="baseSectionHeading" as={sub} className="icon__heading">
          <Icon name="upload" size="sm" />
          Upload Custom Avatar
        </Typography>
        <FileUpload
          label="Upload Avatar Image"
          helperText={`Upload your own avatar image. Accepts JPG, PNG, WebP. Max ${FILE_UPLOAD.AVATAR_MAX_SIZE_MB}MB.`}
          accept="image/jpeg,image/png,image/webp"
          maxSizeBytes={FILE_UPLOAD.AVATAR_MAX_SIZE_BYTES}
          onFileSelect={handleCustomUpload}
          error={uploadError}
          aria-describedby="avatar-upload-info"
        />
        <Card variant="info" size="compact" className="avatar-tip">
          <Typography variant="helper" color="amber">
            For best results, use a square image (1:1 aspect ratio) that's at least 128x128 pixels.
          </Typography>
        </Card>
      </Card>
    </div>
  );
}

export default AvatarSelector;
