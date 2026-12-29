import { PLAYBOOK_MOVE_LOADERS } from '@/rules/moves';

/** Loads each part of the sheet that `lazy` holds back, so that one not opened yet also opens offline. */
export const loadParts = () =>
  Promise.all([
    import('@/character/playbooks/blessed'),
    import('@/character/playbooks/fox'),
    import('@/character/playbooks/heavy'),
    import('@/character/playbooks/judge'),
    import('@/character/playbooks/lightbearer'),
    import('@/character/playbooks/marshal'),
    import('@/character/playbooks/ranger'),
    import('@/character/playbooks/seeker'),
    import('@/character/playbooks/would-be-hero'),
    import('@/character/sections/Arcana/ArcanaTab'),
    import('@/character/sections/Arcana/MinorArcanaPanel'),
    import('@/character/sections/Arcana/MajorArcanaPanel'),
    import('@/playbook/SharedNotes/NotesEditor'),
    import('@/character/playbooks/revenant/RevenantInsert'),
    import('@/character/playbooks/ghost/GhostInsert'),
    import('@/character/playbooks/thrall/ThrallInsert'),
    import('@/character/playbooks/followers/FollowersInsert'),
    ...Object.values(PLAYBOOK_MOVE_LOADERS).map((load) => load()),
  ]);
