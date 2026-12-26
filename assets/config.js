/* UNFOLD. site, methodology, provenance & optional backend configuration.
   Keep secret keys out of frontend code — Supabase anon key is designed for client use ONLY with RLS enabled. */
window.UNFOLD_CONFIG = {
  brand: 'UNFOLD',
  tagline: 'Think beyond the obvious.',
  author: {
    name: 'Levin K. Antony',
    bio: 'MBA student and aspiring operations professional exploring business problems through first-principles thinking.',
    email: '',
    linkedin: ''
  },
  siteUrl: '', // optional canonical base URL used for share links once deployed
  perspectivesPath: 'content/perspectives.json',
  realCasesPath: 'content/real-cases.json',
  // Leave blank until you create a Supabase project and run supabase/schema.sql (see SUPABASE_SETUP.md).
  supabase: {
    url: '',
    anonKey: ''
  },
  // Single source of truth for the exact 6-stage UNFOLD methodology.
  stages: [
    { key: 'U', label: 'Understand', desc: 'Business context, situation, constraints and objectives.' },
    { key: 'N', label: 'Narrow', desc: 'Problem statement and identification of the central business challenge.' },
    { key: 'F', label: 'Find', desc: 'Data analysis, findings, initial hypotheses and root cause analysis.' },
    { key: 'O', label: 'Options', desc: 'Alternative solutions, evaluation and trade-offs.' },
    { key: 'L', label: 'Lay Out', desc: 'Recommended solution, implementation plan and expected impact.' },
    { key: 'D', label: 'Debrief', desc: 'Key learnings, operational frameworks and reflections.' }
  ],
  sourceTypes: {
    real: { label: 'Real-world case', short: 'Real-world', cls: 'tag-real' },
    research: { label: 'Research-based adapted case', short: 'Research-adapted', cls: 'tag-research' },
    illustrative: { label: 'Illustrative case', short: 'Illustrative', cls: 'tag-illustrative' }
  },
  defaultRubric: [
    { id: 'problem', label: 'Problem identification', max: 20, desc: 'Defines the central business challenge, constraints and objectives clearly.' },
    { id: 'data', label: 'Data analysis & numerical accuracy', max: 25, desc: 'Extracts the right facts, computes accurately and avoids allocation or average traps.' },
    { id: 'rootcause', label: 'Root cause identification', max: 20, desc: 'Isolates the structural driver rather than reacting to surface symptoms.' },
    { id: 'solution', label: 'Solution quality & feasibility', max: 25, desc: 'Proposes sequenced, practical recommendations with trade-offs and risks addressed.' },
    { id: 'clarity', label: 'Clarity of reasoning', max: 10, desc: 'Structured, concise communication tied directly to decision-making.' }
  ]
};
