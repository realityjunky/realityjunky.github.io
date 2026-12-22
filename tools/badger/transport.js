import records from 'virtual:badger-records';

function filtered(path, query) {
  if (path.endsWith('/working-dossier/evidence')) {
    const view = records[path.slice(0, -'/evidence'.length)];
    if (!view || Number(query.get('revision')) !== view.revision) return;
    const evidence = Object.values(view.content.fields).flatMap(field => field.evidence ?? []).find(source =>
      Object.entries(source).every(([key, value]) => query.get(key) === String(value)));
    if (!evidence) return;
    const file = records['/skills/' + evidence.skillId + '/versions/' + evidence.hash + '/files'];
    const lines = file.content.split('\n').map((text, index) => ({number: index + 1, text}));
    return { evidence, lines: lines.slice(evidence.startLine - 1, evidence.endLine) };
  }
  const record = records[path];
  if (!record) return;
  if (path === '/search') {
    const text = query.get('q')?.toLowerCase().trim();
    const results = record.results.filter(item =>
      text && (item.label + ' ' + item.context).toLowerCase().includes(text));
    return {results};
  }
  if (path === '/me/inbox') {
    const states = query.getAll('state');
    const workflows = query.getAll('workflowId');
    const items = record.items.filter(item =>
      (!states.length || states.includes(item.state)) &&
      (!workflows.length || workflows.includes('demo-workflow')) &&
      (!query.has('createdFrom') || item.createdAt >= query.get('createdFrom')) &&
      (!query.has('createdBefore') || item.createdAt < query.get('createdBefore')));
    return { ...record, items };
  }
  if (path === '/audit-events') {
    const events = record.events.filter(event =>
      ['actorEmail', 'action', 'targetType', 'channel'].every(key =>
        !query.has(key) || query.get(key) === event[key]) &&
      (!query.has('from') || event.occurredAt >= query.get('from')) &&
      (!query.has('to') || event.occurredAt <= query.get('to')));
    return { ...record, events };
  }
  if (path.endsWith('/questionnaire/ledger') && query.has('sinceRound')) {
    return { ...record, sinceRound: query.get('sinceRound'), changes: {added: [], changed: [], resolved: []} };
  }
  if (path.endsWith('/files') && query.get('path') !== record.path) return;
  return record;
}

window.fetch = async (input, options = {}) => {
  const request = input instanceof Request ? input : null;
  const url = new URL(request?.url ?? input, location.href);
  const method = (options.method ?? request?.method ?? 'GET').toUpperCase();
  if (method !== 'GET') return Response.json({message: 'Read-only demo'}, {status: 405});
  const prefix = '/api/v1/';
  if (url.origin === location.origin && url.pathname.startsWith(prefix)) {
    const path = url.pathname.slice(prefix.length - 1);
    const body = filtered(path, url.searchParams);
    if (body) return Response.json(body);
  }
  console.warn('Unavailable demo record', url.pathname);
  return Response.json({message: 'Unknown demo record'}, {status: 404});
};
document.addEventListener('submit', event => event.preventDefault(), true);
