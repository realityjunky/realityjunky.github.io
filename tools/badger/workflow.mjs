import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const digest = text => createHash('sha256').update(text).digest('hex');
const sourceFor = {
  'select-phase-entry': 'cq-formulation',
  'prepare-atomization': 'cq-atomization',
  'seal-reviewed-requirements': 'term-refinement',
  'choose-release-assessment': 'cq-audit',
  'seal-release-audit': 'cq-audit',
  'admit-requirements': 'term-refinement',
  'reconcile-requirements': 'term-refinement',
  'review-imported-batch': 'term-refinement',
  'prepare-ontology-input': 'axiom-generation',
  'choose-requirements-destination': 'axiom-generation',
  'prepare-reduced-check-scope': 'onto-correction',
  'approve-offline-check-scope': 'onto-correction',
  'confirm-reasoned-result': 'onto-correction',
  'authorize-correction-return': 'onto-correction'
};

export function workflowMap(manual, kernel) {
  const skills = manual.skills.map(({ name, notes }) => {
    const text = ['---', 'name: ' + name, '---', '', '# ' + name, '', notes.join('\n\n'), ''].join('\n');
    const file = { path: 'SKILL.md', bytes: Buffer.byteLength(text), hash: digest(text) };
    return { name, skillId: name, hash: digest(name + file.hash), notes, text, file };
  });
  const pins = skills.map(({ skillId, name, hash }) => ({ skillId, name, hash }));
  const content = kernel.emptyWorkingDossier();
  content.routes = {};
  const field = (id, value, evidence = []) => {
    content.fields[id] = { state: 'source', value, evidence, answers: [] };
  };
  const scope = 'Which depot handles each parcel? Turn delivery notes into reviewed questions and requirements, then check a release or build a portable ontology.';
  field('workflow/workflow/scope', scope);
  field('workflow/workflow/roles', 'An engineer prepares the questions. A delivery expert reviews the wording. The operator decides how to use the approved batch.');
  field('workflow/workflow/decisions', 'Review wording and terms, decide whether to audit the release, then finish or generate an ontology.');
  field('workflow/workflow/routes', 'Start from documents or import eligible reviewed requirements. Both paths reach the same decision.');
  field('workflow/workflow/recoveryPolicy', 'Resume the original Run with its saved decisions and evidence.');
  field('workflow/workflow/guardrails', 'Only approved questions move forward. A changed workbook needs another review.');
  field('workflow/workflow/boundedCycles', 'Return a rejected draft to its author for a scoped correction.');
  field('workflow/workflow/finalization', 'Keep the reviewed requirements or check the generated ontology offline.');
  const evidence = skill => ({
    skillId: skill.name, hash: skill.hash, path: skill.file.path, fileHash: skill.file.hash,
    startLine: 7, endLine: 11
  });
  const stageFiles = [
    ['Delivery notes', 'Approved questions in batch.json'],
    ['Approved questions', 'Atomic questions with links to the originals'],
    ['Questions and atomic questions', 'Candidate terms in cq_terms.json'],
    ['Candidate terms', 'Reviewed terms in identified_terms.json'],
    ['Identified terms or the approved extraction map', 'Requirements and harmonized names'],
    ['Reviewed requirements and selected release', 'Coverage assessment for the selected release'],
    ['Reviewed terms, questions, requirements and approvals', 'Proposed ontology axioms'],
    ['Questions and proposed axioms', 'Independent tests for each question'],
    ['Approved axioms and tests', 'Portable OWL candidate'],
    ['Ontology candidate, tests and approved checks', 'Offline verdict and correction history']
  ];
  for (const skill of skills) {
    const [input, output] = stageFiles[skills.indexOf(skill)];
    field('skill/' + skill.name + '/inputs', input);
    field('skill/' + skill.name + '/outputSchemas', output);
    ['prerequisites', 'responsibility', 'completionEvidence'].forEach((key, index) =>
      field('skill/' + skill.name + '/' + key, skill.notes[index], [evidence(skill)]));
  }
  const nodes = [];
  const edges = [];
  for (const [order, {id, label, description}] of manual.nodes.entries()) {
    const name = sourceFor[id] ?? skills.find(skill => id.endsWith(skill.name))?.name ?? 'cq-formulation';
    const skill = skills.find(item => item.name === name);
    const call = id === 'prepare-atomization';
    content.nodes[id] = {
      kind: call ? 'required-skill-call' : 'node', label, order, skillId: name, hash: skill.hash,
      ...(call ? { parent: 'publish-cq-batch' } : {})
    };
    field('node/' + id + '/responsibility', description, [evidence(skill)]);
    if (!call) nodes.push({ id, label });
  }
  function route(from, to, kind = 'next', label = 'Continue') {
    assert.ok(content.nodes[from] && content.nodes[to], from + ' → ' + to);
    const id = 'route-' + edges.length;
    content.routes[id] = { from, to, kind, condition: label, ...(kind === 'rework' ? { maxVisits: 3 } : {}) };
    edges.push({ from, to, label });
  }
  function sequence(...ids) {
    ids.slice(1).forEach((id, index) => route(ids[index], id));
  }
  sequence('select-phase-entry', 'cq-formulation', 'permit-candidates', 'formulate-renderings',
    'permit-renderings', 'publish-cq-batch', 'cq-atomization');
  route('publish-cq-batch', 'authorize-rendering-redo', 'optional', 'Revise wording');
  route('authorize-rendering-redo', 'formulate-renderings', 'rework', 'Reword');
  for (const [index, skill] of skills.slice(1, 5).entries()) {
    const stage = skill.name;
    const verdict = 'record-review-' + stage;
    const back = 'authorize-return-' + stage;
    sequence(stage, 'prepare-review-' + stage, 'review-' + stage, verdict);
    route(verdict, index === 3 ? 'seal-reviewed-requirements' : skills[index + 2].name, 'next', 'Approved');
    route(verdict, back, 'optional', 'Send back');
    route(back, stage, 'rework', 'Correct');
  }
  route('term-identification', 'term-refinement', 'optional', 'Skip identification and audit');
  sequence('seal-reviewed-requirements', 'choose-release-assessment');
  route('choose-release-assessment', 'cq-audit', 'optional', 'Audit an eligible release');
  sequence('cq-audit', 'seal-release-audit', 'prepare-ontology-input');
  route('choose-release-assessment', 'prepare-ontology-input', 'next', 'No audit');
  route('select-phase-entry', 'admit-requirements', 'optional', 'Import reviewed requirements');
  sequence('admit-requirements', 'reconcile-requirements', 'review-imported-batch', 'prepare-ontology-input', 'choose-requirements-destination');
  route('choose-requirements-destination', 'axiom-generation', 'optional', 'Portable ontology');
  sequence('axiom-generation', 'test-generation', 'onto-generation', 'approve-offline-check-scope', 'onto-correction', 'confirm-reasoned-result');
  route('onto-generation', 'prepare-reduced-check-scope', 'optional', 'Offline fallback');
  route('prepare-reduced-check-scope', 'approve-offline-check-scope');
  route('onto-correction', 'onto-correction', 'rework', 'Repair candidate');
  route('onto-correction', 'authorize-correction-return', 'optional', 'Request correction');
  route('authorize-correction-return', 'axiom-generation', 'rework', 'Revise axioms');
  route('authorize-correction-return', 'test-generation', 'rework', 'Revise tests');
  content.interfaces.batch = {
    producer: 'publish-cq-batch', consumer: 'prepare-atomization', status: 'documented',
    producerEvidence: [evidence(skills[0])], consumerEvidence: [evidence(skills[1])]
  };
  field('interface/batch/artifact', 'Approved questions and the domain in the original manifest.');
  field('interface/batch/shape', 'Each question keeps its identifier, approved wording and source.');
  field('interface/batch/validation', 'Check that the accepted batch contains at least one question.');
  field('interface/batch/conditions', 'Only approved English renderings enter this handoff.');
  for (const [id, node] of Object.entries(content.nodes)) {
    const step = 'node/' + id + '/';
    const prior = edges.filter(edge => edge.to === id && edge.from !== id && edge.label !== 'Correct');
    const next = edges.filter(edge => edge.from === id);
    const artifact = milestones.find(([stepId]) => stepId === id);
    const entry = node.parent ? 'Called by ' + content.nodes[node.parent].label :
      prior.map(edge => content.nodes[edge.from].label).join(' / ') || 'Confirm the starting point for the Run.';
    field(step + 'trigger', entry);
    field(step + 'inputs', node.parent ? 'The approved batch and its domain' :
      prior.map(edge => milestones.find(([stepId]) => stepId === edge.from)?.[2] ?? content.nodes[edge.from].label).join(' / ') || 'The confirmed entry and delivery notes');
    field(step + 'outputSchemas', artifact?.[2] ?? (node.parent ? 'Prepared questions and receipt' : 'Recorded result for ' + node.label));
    if (artifact) field(step + 'completionEvidence', artifact[3]);
    if (next.length) field(step + 'nextDecision', next.map(edge => edge.label + ' → ' + content.nodes[edge.to].label).join('\n'));
    if (id === 'publish-cq-batch') field(step + 'requiredSkillCalls', 'prepare-atomization');
  }
  for (const [key, value] of Object.entries(content.fields)) {
    if (!key.startsWith('node/') || value.evidence.length) continue;
    const node = content.nodes[key.split('/')[1]];
    value.evidence = [evidence(skills.find(skill => skill.skillId === node.skillId))];
  }
  content.contract = {
    nodeSkillPrefix: 'cqg',
    nodes: Object.fromEntries(nodes.map(node => [node.id, { kind: 'action', outputSchemas: [], guardrails: [] }])),
    outputSchemas: []
  };
  const projection = kernel.projectWorkingDossier(content, pins, []);
  const blocked = projection.fields.filter(item => item.blocker);
  assert.equal(blocked.length, 0, JSON.stringify(blocked.slice(0, 1)));
  const annotations = {
    'interface/batch': [{
      kind: 'artifact', title: 'Approved question batch', details: ['Which depot handles each parcel?'],
      fields: ['interface/batch/artifact', 'interface/batch/validation']
    }]
  };
  for (const [id, route] of Object.entries(content.routes)) {
    const step = route.from;
    const items = [];
    const attach = (kind, title, description, key) => {
      items.push({kind, title, details: [description], fields: ['node/' + step + '/' + key]});
    };
    const milestone = milestones.find(([node]) => node === step);
    if (milestone) attach('artifact', milestone[2], milestone[3], 'completionEvidence');
    if (step.startsWith('permit-') || step.startsWith('review-') || step.startsWith('approve-')) {
      attach('approval', content.nodes[step].label, 'The reviewer checks the selected version before approving it.', 'responsibility');
    }
    if (step.startsWith('choose-')) attach('pause', 'Operator decision', route.condition, 'nextDecision');
    if (route.kind === 'rework') attach('guardrail', 'Scoped correction', route.condition, 'responsibility');
    if (items.length) annotations['route/' + id] = items;
  }
  return { pins, skills, content, annotations, projection, scope, flow: { nodes, edges } };
}

const milestones = [
  ['cq-formulation', 'Candidates', 'formulation/questions.json', 'The delivery notes identify P-104 and its handling depot.'],
  ['publish-cq-batch', 'Approved questions', 'batch.json', 'Which depot handles each parcel?'],
  ['cq-atomization', 'Atomic question', 'atomization.json', 'The question asks for a single relationship.'],
  ['term-extraction', 'Candidate terms', 'cq_terms.json', 'Parcel, depot and the relationship between them.'],
  ['term-identification', 'Reviewed terms', 'identified_terms.json', 'Parcel and Depot are classes. North Depot is an individual.'],
  ['term-refinement', 'Term map', 'term-map.json', 'A parcel is handled by a depot.'],
  ['seal-reviewed-requirements', 'Requirements', 'requirements.json', 'Every parcel record must identify its handling depot.'],
  ['cq-audit', 'Coverage', 'audit/coverage.json', 'Both classes exist. The release needs a relationship to answer the question.'],
  ['seal-release-audit', 'Audit', 'assessed/audit.json', 'The assessment is attached to the reviewed questions.'],
  ['prepare-ontology-input', 'Approval basis', 'ontology-input/approval-basis.json', 'Eight reviewed inputs are ready. Choose a destination.']
];

export function parcelRun(run, flow) {
  const currentNode = 'choose-requirements-destination';
  const pendingAction = {
    id: 'demo-action', stepId: currentNode, type: 'ask_user',
    question: 'The parcel questions and terms are approved. Keep the requirements or build a portable ontology?',
    choices: [
      {id: 'finish', label: 'Keep the reviewed requirements'},
      {id: 'portable-ontology', label: 'Build and check the ontology'}
    ]
  };
  const localRunId = 'parcel-delivery-001';
  const completedNodes = [];
  let cursor = 'select-phase-entry';
  while (cursor !== currentNode) {
    assert.ok(cursor && !completedNodes.includes(cursor));
    completedNodes.push(cursor);
    cursor = flow.edges.find(edge => edge.from === cursor && edge.label !== 'No audit')?.to;
  }
  const stamp = index => Date.parse(run.createdAt) + (index + 1) * 60000;
  const attempts = [...completedNodes, currentNode].map((stepId, index) => {
    const summary = milestones.find(([node]) => node === stepId)?.[3] ??
      flow.nodes.find(node => node.id === stepId).label;
    return {
      stepId, visitOrdinal: 1, cycleId: null, attemptId: 'attempt-' + (index + 1),
      outcomes: stepId === currentNode ? [] : [{actionId: stepId, status: 'succeeded', summary}]
    };
  });
  const events = attempts.map((attempt, index) => ({
    sequence: index + 1, timestamp: new Date(stamp(index)).toISOString(),
    type: attempt.outcomes.length ? 'step.completed' : 'decision.requested',
    data: { node: attempt.stepId, summary: attempt.outcomes[0]?.summary ?? pendingAction.question }
  }));
  const receipts = milestones.map(([nodeId, artifactId, path, summary]) => {
    const index = completedNodes.indexOf(nodeId);
    assert.ok(index >= 0);
    const payload = JSON.stringify({summary});
    return { artifactId, path, size: Buffer.byteLength(payload), sha256: digest(payload), mtimeMs: stamp(index),
      producer: { nodeId, attemptId: attempts[index].attemptId } };
  });
  const lineage = receipts.map((receipt, index) => ({
    id: receipt.artifactId, kind: 'artifact', subject: receipt.path,
    producer: receipt.producer.nodeId, freshness: 'current', reasons: [],
    inputs: index ? [receipts[index-1].sha256] : ['Parcel process notes'],
    outputs: [receipt.sha256], parents: index ? [receipts[index-1].artifactId] : [],
    affected: index + 1 < receipts.length ? [receipts[index+1].artifactId] : []
  }));
  pendingAction.scope = { artifacts: receipts.slice(-2).map(receipt => ({
    id: receipt.artifactId, versionId: 'v1', required: true, contentHash: receipt.sha256, producer: receipt.producer
  })), evidence: [] };
  const projection = {
    ...run.projection, workflow: 'competency-questions-generation', currentNode, pendingAction,
    visits: attempts, artifactReceipts: receipts, revision: attempts.length, attemptId: attempts.at(-1).attemptId,
    statePath: 'example/.badger/runs/' + localRunId + '/state.json', runId: localRunId,
    completedNodes,
    execution: { ...run.projection.execution, nodeToStep: Object.fromEntries(flow.nodes.map(({id}) => [id, id])) }
  };
  return {
    ...run, localRunId, agentHost: 'Codex', hostLabel: 'Parcel demo', projection,
    events, lastSequence: events.length, updatedAt: events.at(-1).timestamp,
    provenance: { schemaRevision: 1, records: lineage, truncated: false },
    continuation: { ...run.continuation, ...projection }
  };
}

export function packagePreview(manual, map) {
  const files = [
    ['SKILL.md', 'auto', '# Competency Questions Generation ' + manual.version + '\n\n' + map.scope],
    ['reference/workflow-protocol.json', 'auto', JSON.stringify(map.flow, null, 2)],
    ...manual.nodes.map(node => ['skills/' + node.id + '/SKILL.md', 'authored', '# ' + node.label + '\n\n' + node.description]),
    ...map.skills.map(skill => ['sources/' + skill.name + '/SKILL.md', 'source', skill.text])
  ];
  return {
    inventory: files.map(([path, owner, text]) => ({ path, owner, bytes: Buffer.byteLength(text), sha256: digest(text) })),
    files: files.map(([path, , text]) => ({ path, content: Buffer.from(text).toString('base64') }))
  };
}
