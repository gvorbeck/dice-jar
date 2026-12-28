import { recordSuite } from '@dice-jar/e2e-helpers/record';
import { agent } from '../test/stored';

recordSuite({
  project: 'demo-delta-green',
  path: 'c',
  collection: 'agents',
  field: 'live',
  noun: 'agent',
  stored: agent,
  text: { label: 'Notes', name: 'notes' },
  counter: { label: 'Breaking pt', name: 'bp' },
  roll: 'Luck 50%',
  tabs: ['vitals', 'file'],
});
