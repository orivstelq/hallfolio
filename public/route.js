export function blockers(edge, options) {
  const reasons = [];
  if (edge.closure) reasons.push({ code: 'closed', text: 'Closed · ' + edge.closure });
  if (options.stepFree) {
    if (edge.kind === 'stairs') reasons.push({ code: 'stairs', text: 'Stairs require steps' });
    else if (edge.stepFree === 'no') reasons.push({ code: 'steps', text: 'Recorded as having steps' });
    else if (edge.stepFree !== 'yes') reasons.push({ code: 'step-free-unknown', text: 'Step-free status is unrecorded' });
  }
  if (options.widthCm !== null) {
    if (edge.widthCm === null) reasons.push({ code: 'width-unknown', text: 'Clear width is unrecorded' });
    else if (edge.widthCm < options.widthCm) {
      reasons.push({ code: 'width', text: edge.widthCm + ' cm clear width is below ' + options.widthCm + ' cm' });
    }
  }
  return reasons;
}

const compare = (left, right) => left.access - right.access || left.blocked - right.blocked || left.metres - right.metres;
const firstCost = () => ({ access: 0, blocked: 0, metres: 0 });

function search(ids, graph, start, goal, explain) {
  const unsettled = new Set(ids);
  const costs = new Map([[start, firstCost()]]);
  const previous = new Map();
  while (unsettled.size) {
    let current;
    for (const id of unsettled) {
      if (costs.has(id) && (!current || compare(costs.get(id), costs.get(current)) < 0)) current = id;
    }
    if (!current) break;
    unsettled.delete(current);
    if (current === goal) {
      const path = [];
      for (let at = goal; at !== start;) {
        const leg = previous.get(at);
        path.push(leg);
        at = leg.from;
      }
      return { path: path.reverse(), metres: costs.get(goal).metres };
    }
    const cost = costs.get(current);
    for (const link of graph.get(current)) {
      if (!unsettled.has(link.to) || (!explain && link.reasons.length)) continue;
      const next = {
        access: cost.access + Number(link.reasons.some(reason => reason.code !== 'closed')),
        blocked: cost.blocked + Number(link.reasons.length > 0),
        metres: cost.metres + link.edge.metres,
      };
      if (!costs.has(link.to) || compare(next, costs.get(link.to)) < 0) {
        costs.set(link.to, next);
        previous.set(link.to, link);
      }
    }
  }
  return { reached: ids.filter(id => !unsettled.has(id)) };
}

export function planRoute(plan, start, goal, options) {
  const ids = plan.places.map(place => place.id).sort();
  const graph = new Map(ids.map(id => [id, []]));
  if (!graph.has(start) || !graph.has(goal)) throw new Error('Choose two places in the current plan.');
  if (typeof options?.stepFree !== 'boolean' ||
      (options.widthCm !== null && (!Number.isInteger(options.widthCm) || options.widthCm < 10 || options.widthCm > 2000))) {
    throw new Error('Minimum clear width must be a whole number from 10 to 2000 cm.');
  }
  const ordered = [...plan.connections].sort((a, b) => a.id === b.id ? 0 : a.id < b.id ? -1 : 1);
  for (const edge of ordered) {
    const reasons = blockers(edge, options);
    graph.get(edge.from).push({ from: edge.from, to: edge.to, edge, reasons });
    graph.get(edge.to).push({ from: edge.to, to: edge.from, edge, reasons });
  }
  const accepted = search(ids, graph, start, goal, false);
  if (accepted.path) return { status: 'found', ...accepted };
  const diagnostic = search(ids, graph, start, goal, true);
  if (!diagnostic.path) return { status: 'unmapped', reached: accepted.reached };
  return { status: 'blocked', reached: accepted.reached, blockers: diagnostic.path.filter(leg => leg.reasons.length) };
}
