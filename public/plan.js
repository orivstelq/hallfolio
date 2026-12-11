export const limits = Object.freeze({ floors: 16, places: 400, connections: 1200, bytes: 1_000_000 });
export const placeKinds = Object.freeze({ entrance: 'Entrance', room: 'Room', junction: 'Junction' });
export const connectionKinds = Object.freeze({
  corridor: 'Corridor', doorway: 'Doorway', ramp: 'Ramp', elevator: 'Elevator', stairs: 'Stairs',
});
export const stepFreeOptions = Object.freeze({ unknown: 'Unrecorded', yes: 'Step-free', no: 'Has steps' });
export const grid = Object.freeze({ width: 100, height: 64 });

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}
function record(value, label) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value), label + ' must be an object.');
  return value;
}
function text(value, max, label, optional = false) {
  requireValue(typeof value === 'string' && value.length <= max && !/[\x00-\x1f\x7f]/.test(value) &&
    (optional || value.trim()), label + ' must be ' + (optional ? 'at most ' : '1 to ') + max + ' characters.');
  return value.trim();
}
function integer(value, min, max, label) {
  requireValue(Number.isInteger(value) && value >= min && value <= max,
    label + ' must be a whole number from ' + min + ' to ' + max + '.');
  return value;
}
function kind(value, kinds, label) {
  requireValue(typeof value === 'string' && Object.hasOwn(kinds, value), 'Unknown ' + label + '.');
  return value;
}
function list(value, max, label) {
  requireValue(Array.isArray(value) && value.length <= max, 'Expected up to ' + max + ' ' + label + '.');
  return value;
}

export function readPlan(value) {
  const input = record(value, 'Plan');
  requireValue(input.version === 1, 'Expected a version 1 Hallfolio plan.');
  const ids = new Set();
  function id(value, label) {
    requireValue(typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value), label + ' has an invalid ID.');
    requireValue(!ids.has(value), 'Duplicate ID ' + value + '.');
    ids.add(value);
    return value;
  }
  const title = text(input.title, 96, 'Plan title');
  const floors = list(input.floors, limits.floors, 'floors').map((entry, index) => {
    const label = 'Floor ' + (index + 1);
    const floor = record(entry, label);
    return { id: id(floor.id, label), name: text(floor.name, 48, label + ' name') };
  });
  requireValue(floors.length > 0, 'Add at least one floor.');
  const floorIds = new Set(floors.map(floor => floor.id));
  const places = list(input.places, limits.places, 'places').map((entry, index) => {
    const label = 'Place ' + (index + 1);
    const place = record(entry, label);
    requireValue(floorIds.has(place.floor), label + ' refers to an unknown floor.');
    return { id: id(place.id, label), floor: place.floor, name: text(place.name, 80, label + ' name'),
      kind: kind(place.kind, placeKinds, 'place type'), x: integer(place.x, 0, grid.width, label + ' X'),
      y: integer(place.y, 0, grid.height, label + ' Y') };
  });
  const byPlace = new Map(places.map(place => [place.id, place]));
  const connections = list(input.connections, limits.connections, 'connections').map((entry, index) => {
    const label = 'Connection ' + (index + 1);
    const edge = record(entry, label);
    const from = byPlace.get(edge.from);
    const to = byPlace.get(edge.to);
    requireValue(from && to && from !== to, label + ' must join two distinct places in this plan.');
    const type = kind(edge.kind, connectionKinds, 'connection type');
    const changesFloor = from.floor !== to.floor;
    if (type === 'stairs' || type === 'elevator') requireValue(changesFloor, label + ' must join different floors.');
    if (type === 'corridor' || type === 'doorway') requireValue(!changesFloor, label + ' must stay on one floor.');
    const stepFree = kind(edge.stepFree ?? 'unknown', stepFreeOptions, 'step-free status');
    requireValue(type !== 'stairs' || stepFree !== 'yes', label + ' cannot record stairs as step-free.');
    return { id: id(edge.id, label), from: from.id, to: to.id, name: text(edge.name, 80, label + ' name'),
      kind: type, metres: integer(edge.metres, 1, 5000, label + ' distance'), stepFree,
      widthCm: edge.widthCm == null ? null : integer(edge.widthCm, 10, 2000, label + ' clear width'),
      closure: text(edge.closure ?? '', 140, label + ' closure', true),
      source: text(edge.source ?? '', 140, label + ' data source', true) };
  });
  const plan = { version: 1, title, floors, places, connections };
  requireValue(byteLength(serializePlan(plan)) <= limits.bytes, 'The saved plan would exceed the 1 MB file limit.');
  return plan;
}

const byteLength = source => new TextEncoder().encode(source).length;
export const serializePlan = plan => JSON.stringify(plan, null, 2) + '\n';

export function parsePlan(source) {
  if (typeof source !== 'string' || source.length > limits.bytes ||
      byteLength(source) > limits.bytes) throw new Error('Plan files can contain up to 1 MB.');
  let value;
  try { value = JSON.parse(source.replace(/^\uFEFF/, '')); }
  catch { throw new Error('The file is not valid JSON.'); }
  return readPlan(value);
}

export function emptyPlan() {
  return readPlan({ version: 1, title: 'Untitled plan', floors: [{ id: 'ground', name: 'Ground floor' }],
    places: [], connections: [] });
}
