import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Tooltip } from '@dice-jar/browser';
import type { SectionProps } from '@dice-jar/app';
import { INSERTS } from '@/lib/insertSharedData';
import { Icon } from './Icon';
import type { Sheet } from '../character';
import { PickDialog, type Pickable } from './Dialog';

/** The "+" at the end of the tabs. An insert that this build does not know stays in the character, and is not in the list. */
export function AddInsert({ record, up }: SectionProps<Sheet>) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const left = INSERTS.filter((id) => !record.data.inserts?.includes(id)).map((id) => ({ id, name: id }));
  if (!left.length) return null;
  const handlePick = ({ id }: Pickable) => {
    up((c) => void (c.data.inserts ??= []).push(id));
    void navigate(`#${id}`);
  };
  return (
    <>
      <Tooltip content="Add an Insert" side="bottom">
        <Button className="add-insert" icon={<Icon name="plus" size="small" />} aria-label="Add an insert" onPress={() => setOpen(true)} />
      </Tooltip>
      {open && <PickDialog title="Add an Insert" noun="inserts" items={left} onPick={handlePick} onClose={() => setOpen(false)} />}
    </>
  );
}
