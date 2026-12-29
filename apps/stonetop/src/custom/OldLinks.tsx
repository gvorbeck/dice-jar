import { useEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { Loading } from '@dice-jar/browser';
import { characterUrl, gameUrl } from '@dice-jar/game-id';
import { askForParty } from '@/lib/gameV2';

// shortcut: forward old links, delete six months after the release that has them (a `planned` issue holds the date).

/** `/game/...` is now `/g/...`. The hash holds the open tab, so it stays. */
export const OldGameLink = () => {
  const { pathname, hash } = useLocation();
  return <Navigate to={{ pathname: pathname.replace('/game/', '/g/'), hash }} replace />;
};

/** An old link names the playbook, and the new address holds the ID of the character. The game page opens when nobody has the playbook, and tells why when the game does not open. */
export const OldSheetLink = () => {
  const { gameId = '', playbook } = useParams();
  const { hash } = useLocation();
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    askForParty(gameId).then(
      (party) => {
        const character = party.find((c) => c.data['playbook'] === playbook);
        setUrl(character ? characterUrl(gameId, character.id) + hash : gameUrl(gameId));
      },
      () => setUrl(gameUrl(gameId)),
    );
  }, [gameId, playbook, hash]);
  return url ? <Navigate to={url} replace /> : <Loading />;
};
