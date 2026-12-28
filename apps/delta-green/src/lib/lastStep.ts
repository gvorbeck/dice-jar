import { useEffect, useEffectEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { store } from '@dice-jar/browser';

const KEY = 'dg.step';

/** Opens the creator at the step where the player left the last Agent. One key, so a new Agent starts at step 1. */
export function useLastStep() {
  const { id = '' } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const restore = useEffectEvent(() => {
    const [agent, step] = (store.get(KEY) ?? '').split(' ');
    if (!location.hash && agent === id && step?.startsWith('#')) void navigate(step, { replace: true });
  });
  useEffect(() => restore(), []);
  useEffect(() => {
    if (hash) store.set(KEY, `${id} ${hash}`);
  }, [id, hash]);
}
