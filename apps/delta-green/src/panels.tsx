import { lazy, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorNote, Field, useRun } from '@dice-jar/browser';
import { Action, Form, useRecords, type Section, type SectionProps } from '@dice-jar/app';
import { characterUrl } from '@dice-jar/game-id';
import { forgetSavedAgent, hasSavedAgent } from '@/lib/gameId';
import { agentLabel } from '@/model/names';

type Props = SectionProps<null>;
const FAILED = 'Something went wrong. Check your connection and try again.';

/** p. 28, for every Agent of the game. The Agents that could not be saved keep their checks, so a second press is safe. */
function EndSession({ act }: Props) {
  const { gameId = '' } = useParams();
  const { busy, err, run } = useRun(FAILED);
  const agents = (useRecords('c') ?? []).map(({ id, data }) => ({ id, name: agentLabel(data['codename'], data['name']) }));
  const handleEnd = () =>
    run(async () => {
      const [{ advanceAll }, { sessionText }] = await Promise.all([import('@/lib/agents'), import('@/model/session')]);
      const ids = agents.map((a) => a.id);
      act({ label: 'End session (p. 28)', detail: sessionText(agents, await advanceAll(gameId, ids)) });
    });
  return (
    <>
      <Action
        off={busy ? 'Saving…' : !agents.length && 'No agents yet'}
        confirm="Every agent in this game gains 1D4 in each checked skill, and the checks are cleared (p. 28). This cannot be undone."
        onPress={() => void handleEnd()}
      >
        End session: advance all checked skills
      </Action>
      <ErrorNote>{err}</ErrorNote>
    </>
  );
}

/** Two ways in that only this game has: the Agent of the old editor in this browser, and an old sheet link. */
function AddAgent({ act }: Props) {
  const { gameId = '' } = useParams();
  const navigate = useNavigate();
  const [link, setLink] = useState('');
  const [saved, setSaved] = useState(hasSavedAgent);
  const { busy, err, run } = useRun(FAILED);
  const wait = busy && 'Adding…'; // a second press would add a second Agent
  const say = (detail: string) => act({ label: 'Add an agent', detail });
  const handleSaved = () =>
    run(async () => {
      const [{ createAgent }, { loadCharacter }] = await Promise.all([import('@/lib/agents'), import('@/lib/savedAgent')]);
      const id = createAgent(gameId, loadCharacter());
      forgetSavedAgent();
      setSaved(false);
      void navigate(characterUrl(gameId, id));
    });
  const handleLink = () =>
    run(async () => {
      const [{ createAgent }, { decodeSheet }] = await Promise.all([import('@/lib/agents'), import('@/model/live')]);
      const text = link.trim();
      const sheet = decodeSheet(text.slice(Math.max(0, text.indexOf('#sheet='))));
      if (!sheet) return say('That is not a sheet link.');
      createAgent(gameId, sheet.c, sheet.l); // with its live play
      setLink('');
      say('Added the sheet as a new agent.');
    });
  return (
    <>
      {saved && (
        <Action off={wait} onPress={() => void handleSaved()}>
          Add the agent saved in this browser
        </Action>
      )}
      <Form action="Add sheet" off={wait || (!link.trim() && 'Paste a sheet link')} onSubmit={() => void handleLink()}>
        <Field label="Sheet link" inputMode="url" autoComplete="off" spellCheck={false} value={link} onChange={setLink} />
      </Form>
      <ErrorNote>{err}</ErrorNote>
    </>
  );
}

const panels: Section<null>[] = [
  { id: 'session', title: 'End of the session', source: 'p. 28', Body: EndSession },
  { id: 'handler', title: 'Handler', Body: lazy(() => import('./custom/HandlerPanels')) },
  { id: 'screen', title: 'GM screen', Body: lazy(() => import('./custom/GmScreen')) },
  { id: 'discord', title: 'Discord', Body: lazy(() => import('./custom/Discord')) },
  { id: 'add', title: 'Add an agent', Body: AddAgent },
];
export default panels;
