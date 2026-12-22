import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parcelRun, packagePreview, workflowMap } from './workflow.mjs';

const workflow = '/workflows/demo-workflow';
const published = workflow + '/versions/demo-version';
const draft = workflow + '/versions/demo-draft-version';
const goal = 'Develop and review questions from delivery notes, check a release or build a portable ontology.';
const question = 'Which depot handles each parcel?';
const answer = 'Keep the relationship from parcel to depot. A parcel record should identify its handling depot, even when several parcels share one depot.';

async function settings(startTestService) {
  const storage = await mkdtemp(join(tmpdir(), 'badger-portfolio-'));
  const service = await startTestService({
    mode: 'local', environment: { BADGER_STORAGE_DIR: storage, BADGER_LOCAL_ADMIN_NAME: 'Alex Chen', BADGER_LOCAL_ADMIN_EMAIL: 'alex@example.com' }
  });
  try {
    assert.equal(new URL(service.baseUrl).hostname, '127.0.0.1');
    const records = {};
    for (const path of [
      '/me/notifications', '/me/tokens', '/me/tokens/workflow-roles', '/me/robots',
      '/me/robot-routes', '/me/robot-deliveries', '/admin/integrations', '/admin/robots', '/admin/prompt-templates'
    ]) {
      const response = await fetch(service.baseUrl + '/api/v1' + path, { redirect: 'error' });
      assert.ok(response.ok, path);
      records[path] = await response.json();
    }
    assert.deepEqual(records['/me/tokens'].tokens, []);
    return records;
  } finally {
    await service.close();
    await rm(storage, { recursive: true, force: true });
  }
}

export async function makeRecords(manual, kernel, demoResponse, startTestService) {
  const map = workflowMap(manual, kernel);
  const preview = packagePreview(manual, map);
  const name = 'Competency Questions Generation';
  const labels = new Map([
    ['Sample review', name],
    ['Review a synthetic example with evidence and a human decision before release.', goal],
    ['Example team', 'Parcel delivery'],
    ['What evidence must a person review before releasing the result?', question],
    ['Release evidence', 'Parcel requirements'],
    ['The release decision must refer to recorded evidence.', 'Check whether the delivery notes identify both the parcel and the depot.'],
    ['Review the synthetic input, the findings, and the validation summary before release.', answer],
    ['Keep the review evidence with the result so the decision can be checked later.', 'Parcel P-104 went through North Depot. The revised question covers every parcel in the batch.'],
    ['Illustrative result: the synthetic review completes after a human decision.', 'The parcel example pauses for the operator to review the approved requirements.'],
    ['Publish the reviewed synthetic example for onboarding.', 'Publish the reviewed parcel workflow for the demo.']
  ]);
  function sample(path, params = {}) {
    const raw = demoResponse(path, new URLSearchParams(params));
    assert.ok(raw, 'Badger demo contract changed at ' + path);
    return JSON.parse(JSON.stringify(raw), (key, value) => labels.get(value) ?? value);
  }
  const records = await settings(startTestService);
  for (const template of records['/admin/prompt-templates'].templates) {
    records['/admin/prompt-templates/' + template.id + '/history'] = { template, history: [] };
  }
  for (const path of [
    '/groups', '/me', '/me/preferences', '/me/inbox', '/workflows', workflow, '/questionnaire',
    '/questionnaire/questions/demo-question', '/skills', '/audit-events',
    workflow + '/notifications/waiting', workflow + '/publications',
    workflow + '/publications/demo-publication/package', published + '/package/authoring'
  ]) records[path] = sample(path);

  const { bindings } = records[workflow];
  records[workflow].versions.find(version => version.id === 'demo-version').semanticVersion = manual.version;
  records['/members'] = {
    members: bindings.map(({ id, displayName, email }, index) => ({
      person: { id, displayName, email }, organizationRoles: [],
      groups: [{id: 'demo-group', name: 'Parcel delivery', role: index === 0 ? 'Group lead' : 'Member'}],
      bindings: [{id: 'group-' + id, role: index === 0 ? 'Group lead' : 'Member',
        scopeId: 'demo-group', scopeType: 'group', scopeName: 'Parcel delivery', revision: 1}]
    }))
  };
  records['/invitations'] = { invitations: [] };
  const publishedPackage = records[workflow + '/publications/demo-publication/package'];
  Object.assign(publishedPackage.snapshot, preview);
  publishedPackage.publication.fileCount = preview.files.length;
  records[workflow + '/publications'].publications = [publishedPackage.publication];
  const template = records['/skills'].skills[0];
  records['/skills'].skills = [];
  const baseline = sample('/skills/demo-skill/versions').versions[0];
  for (const skill of map.skills) {
    const { name, hash, skillId, text, file, notes } = skill;
    records['/skills'].skills.push({ ...template, id: skillId, name });
    const path = '/skills/' + skillId;
    records[path + '/versions'] = { versions: [{
      ...baseline, skillId, description: notes[1], hash, inventory: [file]
    }] };
    records[path + '/backlog'] = { items: [] };
    records[path + '/versions/' + hash + '/files'] = { ...file, content: text, binary: false, tooLarge: false };
  }

  const run = parcelRun(sample('/runs/demo-run').run, map.flow);
  records['/me/runs'] = records[workflow + '/runs'] = { runs: [run] };
  records['/runs/demo-run'] = { run };
  records['/runs/demo-run/flow'] = map.flow;
  const gates = sample('/runs/demo-run/gates');
  gates.gates[0].pendingAction = run.projection.pendingAction;
  records['/runs/demo-run/gates'] = gates;

  const questionnaire = sample(draft + '/questionnaire');
  questionnaire.pins = map.pins.map(({ skillId, name, hash }) => ({ skillId, skillName: name, hash }));
  const originalEvidence = questionnaire.questions[0].evidence[0];
  originalEvidence.skillId = map.pins[0].skillId;
  originalEvidence.versionHash = map.pins[0].hash;
  originalEvidence.startLine = originalEvidence.endLine = 9;
  questionnaire.questions[0].revisions[0].evidence = [originalEvidence];
  for (const prefix of [published, draft]) {
    for (const suffix of ['', '/working-dossier', '/dossier', '/plan', '/proposal', '/package',
      '/evaluations', '/review', '/questionnaire/ledger', '/stage-prompts/questionnaire']) {
      records[prefix + suffix] = sample(prefix + suffix);
    }
    const detail = records[prefix];
    if (prefix === published) detail.version.semanticVersion = manual.version;
    detail.workflowMapping = true;
    detail.sourceGateConfirmations = [];
    records[prefix + '/dossier'].confirmations = [];
    Object.assign(records[prefix + '/plan'], { confirmations: [], openFindings: [], attestationReferences: [] });
    Object.assign(records[prefix + '/proposal'], { confirmations: [], openFindings: [] });
    for (const stage of detail.version.stages) {
      const guidance = records['/admin/prompt-templates'].templates.filter(template =>
        template.stage === stage.id && template.scenario === 'human-review');
      records[prefix + '/stage-prompts/' + stage.id] = {stage, guidance};
    }
    const pin = detail.pins[0];
    detail.pins = questionnaire.pins.map(item => ({ ...pin, ...item }));
    detail.sourceStudy.studies = detail.pins.map(item => ({ ...item, studied: true, confirmation: null }));
    records[prefix + '/questionnaire'] = { ...questionnaire, version: { id: detail.version.id, number: detail.version.number, locale: 'en' } };
    Object.assign(records[prefix + '/working-dossier'], {
      available: true, legacy: false, editable: false, revision: 3, pins: map.pins, annotations: map.annotations,
      content: map.content, projection: map.projection, pinsHash: kernel.canonicalHash(map.pins)
    });
  }
  records[published + '/package'].package.files = preview.inventory;
  records[published + '/review'].publications = [publishedPackage.publication];
  records['/search'] = {results: [
    {kind: 'workflow', id: 'demo-workflow', label: name, context: goal, href: workflow},
    {kind: 'question', id: 'demo-question', label: question, context: name, href: '/questionnaire/questions/demo-question'},
    ...map.pins.map(pin => ({kind: 'skill', id: pin.skillId, label: pin.name, context: name, href: '/skills/' + pin.skillId}))
  ]};
  return records;
}
