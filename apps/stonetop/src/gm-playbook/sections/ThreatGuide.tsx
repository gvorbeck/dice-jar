import { memo } from 'react';
import { Heading, Text, List } from '@/ui';
import { THREAT_TYPES } from '@/rules/threats';

export const ThreatGuide = memo(() => (
  <div>
    <Text size="xs">Threats are the lingering problems that cause trouble for the PCs, the steading, the region, or even the world.</Text>
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Text size="xs">
        Write up threats after the first session, based on what the players told you as they introduced their characters. Write new threats
        between sessions when…
      </Text>
      <List
        variant="bullet"
        items={[
          'the Seasons Change move results in a threat, and you choose to create one instead of make an existing one worse.',
          'you introduced a monster, NPC, or thing and you think it might cause trouble later.',
          'you expect the PCs to encounter the threat in an upcoming session.',
        ]}
      />
    </div>
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Heading as="h3" size="sm">
        Write up a threat
      </Heading>
      <List
        variant="numbered"
        items={[
          <Text size="xs">Give it a name and pick its type.</Text>,
          <Text size="xs">Add it (and its type) to a threat tracker (Homefront, Nearby, or Distant).</Text>,
          <Text size="xs">
            Give it an instinct (if it doesn't already have one). How does it cause problems for others? Write it as "to __" (e.g., "to
            enrich himself").
          </Text>,
          <Text size="xs">Write a quick description, including related threats or NPCs.</Text>,
          <Text size="xs">If it has momentum: write its impending doom and 2–4 grim portents.</Text>,
          <Text size="xs">Optional: write some stakes questions.</Text>,
          <Text size="xs">Optional: pick or write 2–4 GM moves.</Text>,
          <Text size="xs">Optional: write custom player moves.</Text>,
        ]}
      />
    </div>
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Heading as="h3" size="sm">
        Update threats
      </Heading>
      <Text size="xs">Between sessions, review each threat. If…</Text>
      <List
        variant="bullet"
        items={[
          'it is no longer a threat, then cross it off.',
          'grim portents occurred, then mark them.',
          'the PCs foiled it or changed its course, then update its grim portents and impending doom appropriately.',
          "it is moving toward something (but wasn't before), then write an impending doom and grim portents.",
          'its instinct or threat type no longer ring true, then revise them.',
          'any new stakes questions occur to you, then write them down.',
          'it got closer or further away, then move it from one threat tracker to the next.',
        ]}
      />
    </div>
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Heading as="h3" size="sm">
        Threat moves
      </Heading>
      <div className="mt-2 playbook-shared-grid2">
        {THREAT_TYPES.map((type) => (
          <div key={type.id}>
            <Heading as="h4" size="sm" className="gm-playbook-threat-type">
              {type.label}
            </Heading>
            <List variant="bullet" items={type.moves} />
          </div>
        ))}
      </div>
    </div>
  </div>
));
