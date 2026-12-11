import { connectionKinds, placeKinds } from './plan.js';

const ns = 'http://www.w3.org/2000/svg';
function element(tag, attributes = {}, content = '') {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (content) node.textContent = content;
  return node;
}

const point = place => [44 + place.x * 9.12, 54 + place.y * 8.0];
const compact = name => name.length > 22 ? name.slice(0, 20) + '…' : name;
const symbols = { stairs: 'S', elevator: 'E', ramp: 'R' };

export function drawMap(plan, floor, route, chosen) {
  const label = plan.floors.find(row => row.id === floor).name;
  const map = element('svg', { viewBox: '0 0 1000 644', role: 'img', 'aria-labelledby': 'diagram-title diagram-description' });
  map.append(element('title', { id: 'diagram-title' }, label + ' diagram'),
    element('desc', { id: 'diagram-description' },
      'Schematic. The route steps and plan editor provide text access to the map.'));
  const defs = element('defs');
  const pattern = element('pattern', { id: 'grid', width: 20, height: 20, patternUnits: 'userSpaceOnUse' });
  pattern.append(element('path', { d: 'M 20 0 H 0 V 20', class: 'map-grid' }));
  defs.append(pattern);
  map.append(defs, element('rect', { width: 1000, height: 644, fill: 'url(#grid)' }),
    element('rect', { x: 30, y: 38, width: 940, height: 548, rx: 3, class: 'map-boundary' }));

  const nodes = new Map(plan.places.map(place => [place.id, place]));
  const edgesOnRoute = new Set(route.status === 'found' ? route.path.map(leg => leg.edge.id) : []);
  const blocked = new Set(route.status === 'blocked' ? route.blockers.map(leg => leg.edge.id) : []);
  const landmarks = new Map();

  for (const edge of plan.connections) {
    const from = nodes.get(edge.from);
    const to = nodes.get(edge.to);
    if (from.floor !== floor && to.floor !== floor) continue;
    const active = edgesOnRoute.has(edge.id);
    const status = edge.closure ? 'closed' : blocked.has(edge.id) ? 'excluded' : '';
    const classes = ['map-edge', active ? 'routed' : '', status].join(' ');
    if (from.floor !== to.floor) {
      const here = from.floor === floor ? from : to;
      const items = landmarks.get(here.id) ?? [];
      const priority = active ? 0 : blocked.has(edge.id) ? 1 : edge.closure ? 2 : 3;
      items.push({ edge, classes, priority });
      landmarks.set(here.id, items);
    } else {
      const [x1, y1] = point(from);
      const [x2, y2] = point(to);
      const group = element('g', { 'data-connection': edge.id, class: classes });
      const line = { x1, y1, x2, y2 };
      group.append(element('title', {}, edge.name), element('line', { ...line, class: 'edge-base' }),
        element('line', { ...line, class: 'edge-ink' }), element('line', { ...line, class: 'edge-hit' }));
      map.append(group);
    }
  }

  for (const place of plan.places.filter(row => row.floor === floor)) {
    const [x, y] = point(place);
    const group = element('g', { 'data-place': place.id, transform: 'translate(' + x + ' ' + y + ')',
      class: 'map-place ' + place.kind + (chosen.has(place.id) ? ' endpoint' : '') });
    group.append(element('title', {}, placeKinds[place.kind] + ' · ' + place.name));
    if (place.kind === 'room') group.append(element('rect', { x: -26, y: -18, width: 52, height: 36, rx: 3, class: 'place-shape' }));
    else if (place.kind === 'entrance') group.append(element('path', { d: 'M0 -18 L18 0 L0 18 L-18 0 Z', class: 'place-shape' }));
    else group.append(element('circle', { r: 10, class: 'place-shape' }));
    const items = landmarks.get(place.id);
    const dx = Math.max(140, Math.min(860, x)) - x;
    const labelOffset = y > 520 ? -32 : items ? 51 : 38;
    group.append(element('text', { x: dx, y: labelOffset, class: 'place-label' }, compact(place.name)));
    map.append(group);
    const markers = (items ?? []).sort((a, b) => a.priority - b.priority).slice(0, 3);
    const span = 44 * (markers.length - 1);
    const firstMarker = x + 26 + span <= 943 ? x + 26 : x - 26 - span;
    for (const [i, item] of markers.entries()) {
      const marker = element('g', { 'data-connection': item.edge.id, class: item.classes,
        transform: 'translate(' + (firstMarker + 44 * i) + ' ' + (y - 25) + ')' });
      marker.append(element('title', {}, connectionKinds[item.edge.kind] + ' · ' + item.edge.name),
        element('rect', { x: -15, y: -16, width: 30, height: 32, rx: 3, class: 'lift-marker' }),
        element('text', { x: 0, y: 7, class: 'marker-letter' }, symbols[item.edge.kind]));
      map.append(marker);
    }
  }
  if (!plan.places.some(place => place.floor === floor)) {
    map.append(element('text', { x: 500, y: 325, class: 'map-empty' }, 'No places on this floor'));
  }
  map.append(element('text', { x: 34, y: 618, class: 'map-folio' }, 'Schematic · distances entered separately'));
  return map;
}
