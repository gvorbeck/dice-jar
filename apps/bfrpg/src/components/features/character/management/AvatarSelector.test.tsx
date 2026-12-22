import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockCharacter, ToastWrapper } from '@/test/helpers';
import AvatarSelector from './AvatarSelector';

// jsdom draws nothing; e2e/sheet.spec.ts shrinks a real picture.
const shrinkImage = vi.hoisted(() => vi.fn(async () => 'data:image/webp;base64,SMALL'));
vi.mock('@/utils/image', () => ({ shrinkImage }));

const setup = (overrides = {}) => {
  const onCharacterChange = vi.fn();
  const character = createMockCharacter({ name: 'Brom', ...overrides });
  const view = (c: typeof character) => <AvatarSelector character={c} onCharacterChange={onCharacterChange} />;
  const { rerender } = render(view(character), { wrapper: ToastWrapper });
  return { onCharacterChange, user: userEvent.setup(), character, listen: (c: typeof character) => rerender(view(c)) };
};
const lastAvatar = (fn: ReturnType<typeof vi.fn>) => fn.mock.lastCall![0].avatar;

describe('AvatarSelector', () => {
  it('offers twenty stock avatars and no current one to start', () => {
    setup();
    expect(screen.getAllByRole('button', { name: /^Select Avatar \d+ avatar$/ })).toHaveLength(20);
    expect(screen.queryByText('Current Avatar')).toBeNull();
  });

  it('picks a stock avatar', async () => {
    const { onCharacterChange, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Select Avatar 1 avatar' }));
    expect(lastAvatar(onCharacterChange)).toBe('/avatars/cleric-man-1.webp');
  });

  it('shows the stock avatar chosen, by number, and removes it', async () => {
    const { onCharacterChange, user } = setup({ avatar: '/avatars/dwarf-man-1.webp' });
    expect(screen.getByText('Current Avatar')).toBeInTheDocument();
    expect(screen.getByText('Avatar 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove Avatar' }));
    expect(onCharacterChange.mock.lastCall![0]).not.toHaveProperty('avatar');
  });

  it('Undo puts the avatar back on the character as it is by then', async () => {
    const { onCharacterChange, user, character, listen } = setup({ avatar: 'data:image/png;base64,AAAA' });
    await user.click(screen.getByRole('button', { name: 'Remove Avatar' }));
    expect(onCharacterChange.mock.lastCall![0]).not.toHaveProperty('avatar');

    const { avatar: _gone, ...without } = character;
    listen({ ...without, name: 'Brom the Bold' }); // a change made since
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onCharacterChange.mock.lastCall![0]).toMatchObject({ name: 'Brom the Bold', avatar: 'data:image/png;base64,AAAA' });
  });

  it('calls an uploaded image a custom upload', () => {
    setup({ avatar: 'data:image/png;base64,AAAA' });
    expect(screen.getByText('Custom Upload')).toBeInTheDocument();
  });

  it('stores an uploaded image shrunk, so that it fits in the character', async () => {
    const { onCharacterChange, user } = setup();
    const file = new File([new Uint8Array(10)], 'me.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/Upload Avatar Image/), file);
    await waitFor(() => expect(onCharacterChange).toHaveBeenCalled());
    expect(lastAvatar(onCharacterChange)).toBe('data:image/webp;base64,SMALL');
  });

  it('refuses an image over 1 MB', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { onCharacterChange, user } = setup();
    const big = new File([new Uint8Array(2 * 1024 * 1024)], 'big.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/Upload Avatar Image/), big);
    expect(onCharacterChange).not.toHaveBeenCalled();
  });

  it('names the file types that work when a picture cannot be read', async () => {
    shrinkImage.mockRejectedValueOnce(new Error('svg'));
    const { user } = setup();
    await user.upload(screen.getByLabelText(/Upload Avatar Image/), new File(['<svg/>'], 'me.svg', { type: 'image/svg+xml' }));
    expect(await screen.findByText(/PNG, JPEG, WebP or GIF/)).toBeInTheDocument();
  });
});
