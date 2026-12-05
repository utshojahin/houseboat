/**
 * Synthetic client-brief fixtures. These contain no real company, client or
 * confidential data and exist only to exercise the AI extraction pipeline.
 */

export interface SyntheticBriefFixture {
  sourceName: string;
  briefText: string;
  expected: {
    projectTitleIncludes: string;
    minObjectives: number;
  };
}

export const SYNTHETIC_BRIEFS: SyntheticBriefFixture[] = [
  {
    sourceName: 'synthetic-marina-ferry-brief.txt',
    briefText: [
      'Marina Electric Ferry Launch Campaign',
      'Deliver a 60-second hero film and two 15-second vertical cutdowns for the launch.',
      'Must include harbor safety compliance clearance before principal photography.',
      'Showcase zero-emission harbor transit and dockside charging.',
      'Risk: weather window in late autumn may limit open-water shoot days.',
    ].join('\n'),
    expected: {
      projectTitleIncludes: 'Marina Electric Ferry',
      minObjectives: 1,
    },
  },
  {
    sourceName: 'synthetic-solstice-anthem-brief.txt',
    briefText: [
      'Solstice Audio Brand Anthem',
      'Produce a 45-second audio-led brand anthem with a 30-second radio master export.',
      'Need a single soundstage day and a motion-graphics title package.',
      'Showcase the brand identity across audio and motion.',
      'Concern: talent availability in December is uncertain.',
    ].join('\n'),
    expected: {
      projectTitleIncludes: 'Solstice Audio',
      minObjectives: 1,
    },
  },
];

/** A fully valid structured extraction used to test the happy path. */
export const VALID_EXTRACTION_FIXTURE = {
  projectTitle: 'Synthetic Harbor Launch Spot',
  summary:
    'A single-day harbor shoot producing a 60-second film and two social cutdowns.',
  clientRequirements: ['Harbor safety compliance clearance'],
  objectives: ['Showcase zero-emission harbor transit'],
  deliverables: ['60-second hero film', 'Two 15-second vertical cutdowns'],
  proposedMilestones: [
    { title: 'Pre-production alignment' },
    { title: 'Principal production' },
  ],
  draftTasks: [
    { title: 'Secure harbor safety clearance', priority: 'HIGH', estimatedDays: 3 },
  ],
  assumptions: ['Synthetic brief with no confidential data'],
  risks: ['Autumn weather window'],
  priority: 'HIGH',
} as const;

/** A malformed extraction that must be rejected by strict validation. */
export const MALFORMED_EXTRACTION_FIXTURE = {
  projectTitle: 'x',
  summary: 'too short',
  objectives: 'not-an-array',
  unexpectedExtraField: true,
};
