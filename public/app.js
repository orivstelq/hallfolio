import { $, button, node, option } from './dom.js';
import { planEditor } from './editor.js';
import { drawMap } from './map.js';
import { connectionKinds, emptyPlan, limits, parsePlan, readPlan, serializePlan } from './plan.js';
import { planRoute } from './route.js';
import { sample } from './sample.js';

const storageKey = 'hallfolio-plan-v1';
let stored = null;
let plan = readPlan(sample);
let protectStoredPlan = false;
try {
  stored = localStorage.getItem(storageKey);
  if (stored !== null) plan = parsePlan(stored);
} catch {
  protectStoredPlan = true;
}
let floor = plan.floors[0].id;
let editing = false;
const origin = $('origin');
const destination = $('destination');
const width = $('width');
const stepFree = $('step-free');
const diagram = $('diagram');
const result = $('route-result');
const editor = planEditor(() => plan, () => floor, commit);

function announce(message, problem = false) {
  const status = $('status');
  status.textContent = message;
  status.classList.toggle('problem', problem);
}

function persist(message) {
  if (protectStoredPlan) {
    announce('The unreadable saved plan is unchanged. Export JSON to keep these edits.', true);
    return;
  }
  try {
    if (localStorage.getItem(storageKey) !== stored) {
      announce('Another tab saved a plan. Export JSON to keep your changes here.', true);
      return;
    }
    const next = JSON.stringify(plan);
    localStorage.setItem(storageKey, next);
    stored = next;
    announce(message);
  } catch {
    announce('Browser storage is unavailable. Export JSON to keep this plan.', true);
  }
}

function commit(input, preferredFloor, message) {
  const next = readPlan(input);
  plan = next;
  floor = next.floors.some(row => row.id === preferredFloor) ? preferredFloor : next.floors[0].id;
  persist(message);
  render();
}

function mode(value) {
  editing = value;
  $('routing').hidden = value;
  $('editing').hidden = !value;
  $('plan-mode').setAttribute('aria-pressed', String(!value));
  $('edit-mode').setAttribute('aria-pressed', String(value));
  if (editing) editor.render();
  renderRoute();
}

function floorName(id) {
  return plan.floors.find(row => row.id === id).name;
}

function switchFloor(id, focus = false) {
  floor = id;
  renderFloor();
  if (editing) editor.render();
  renderRoute();
  if (focus) $('floors').querySelector('[aria-pressed="true"]')?.focus();
}

function renderFloor() {
  $('floor-heading').textContent = floorName(floor);
  $('floors').replaceChildren(...plan.floors.map(row => {
    const control = button(row.name, { 'aria-pressed': String(row.id === floor) });
    control.addEventListener('click', () => switchFloor(row.id, true));
    return control;
  }));
  const count = plan.places.filter(place => place.floor === floor).length;
  $('map-summary').textContent = count + (count === 1 ? ' place' : ' places') + ' on this floor';
}

function renderChoices() {
  const valid = new Set(plan.places.map(place => place.id));
  const options = plan.floors.map(row => node('optgroup', { label: row.name },
    plan.places.filter(place => place.floor === row.id).map(place => option(place.id, place.name))));
  for (const [control, defaults] of [[origin, ['entrance', plan.places[0]?.id]],
    [destination, ['reading', plan.places[1]?.id]]]) {
    const current = control.value;
    control.replaceChildren(option('', 'Choose a place'), ...options.map(group => group.cloneNode(true)));
    control.value = valid.has(current) ? current : defaults.find(id => valid.has(id)) ?? '';
  }
}

function calculate() {
  if (!width.validity.valid) return { status: 'invalid' };
  if (!origin.value || !destination.value) return { status: 'waiting' };
  return planRoute(plan, origin.value, destination.value,
    { stepFree: stepFree.checked, widthCm: width.value ? Number(width.value) : null });
}

function found(route, places) {
  const list = route.path.map(leg => {
    const from = places.get(leg.from);
    const to = places.get(leg.to);
    const floorButton = button(floorName(to.floor), { class: 'floor-link' });
    floorButton.addEventListener('click', () => switchFloor(to.floor, true));
    return node('li', {}, node('div', { class: 'leg' }, node('strong', {}, leg.edge.name),
      node('span', {}, leg.edge.metres + ' m')), node('div', { class: 'leg-target' }, to.name,
      from.floor !== to.floor ? floorButton : null));
  });
  return node('section', { class: 'route-box', 'aria-label': 'Route result' },
    node('div', { class: 'route-heading' },
      node('h3', {}, stepFree.checked ? 'Step-free route' : 'Shortest open route'),
      node('span', { class: 'distance' }, route.metres + ' m')),
    list.length ? node('ol', { class: 'instructions' }, list) : node('p', {}, 'You are already at the destination.'));
}

function unavailable(route, places) {
  const list = route.blockers?.map(leg => {
    const inspect = button('Inspect ' + leg.edge.name, { class: 'inspect' });
    inspect.addEventListener('click', () => {
      mode(true);
      switchFloor(places.get(leg.from).floor);
      editor.open('connections', leg.edge.id);
    });
    return node('li', {}, node('strong', {}, leg.edge.name), node('span', {}, connectionKinds[leg.edge.kind]),
      leg.reasons.map(reason => node('p', {}, reason.text)), inspect);
  });
  const onlyClosures = route.blockers?.every(leg => leg.reasons.every(reason => reason.code === 'closed'));
  const summary = route.status === 'unmapped' ? 'The two places are disconnected in the mapped plan.' :
    onlyClosures ? 'An otherwise eligible path is blocked by the closures below.' :
      'These connections block a mapped path between the chosen places.';
  return node('section', { class: 'route-box blocked', 'aria-label': 'Route result' },
    node('h3', {}, stepFree.checked ? 'No step-free route' : 'No route with these settings'),
    node('p', {}, summary), list ? node('ul', { class: 'blockers' }, list) : null);
}

function renderRoute() {
  const route = calculate();
  const places = new Map(plan.places.map(place => [place.id, place]));
  diagram.replaceChildren(drawMap(plan, floor, route, new Set([origin.value, destination.value])));
  if (route.status === 'found') result.replaceChildren(found(route, places));
  else if (route.status === 'blocked' || route.status === 'unmapped') result.replaceChildren(unavailable(route, places));
  else result.replaceChildren(node('p', { class: 'route-empty' }, route.status === 'invalid'
    ? 'Enter a whole number from 10 to 2000 cm.' : 'Choose an origin and a destination to plan a route.'));
}

function render() {
  $('title').textContent = plan.title;
  renderChoices();
  renderFloor();
  if (editing) editor.render();
  renderRoute();
}

diagram.addEventListener('click', event => {
  const target = event.target.closest('[data-place], [data-connection]');
  if (!target) return;
  const { place, connection } = target.dataset;
  if (editing) editor.open(place ? 'places' : 'connections', place ?? connection);
  else if (place) {
    if (!origin.value) origin.value = place;
    else destination.value = place;
    renderRoute();
  }
});
for (const control of [origin, destination, stepFree, width]) control.addEventListener('input', renderRoute);
$('route-form').addEventListener('submit', event => event.preventDefault());
$('plan-mode').addEventListener('click', () => mode(false));
$('edit-mode').addEventListener('click', () => mode(true));

function replace(input, message) {
  const prompt = protectStoredPlan
    ? 'Replace the unreadable saved plan and the current plan? This will discard the saved data.'
    : 'Replace the current plan? Export JSON first if you need a copy.';
  if (!window.confirm(prompt)) return;
  protectStoredPlan = false;
  origin.value = '';
  destination.value = '';
  commit(input, input.floors[0].id, message);
}
$('new').addEventListener('click', () => replace(emptyPlan(), 'New plan created.'));
$('sample').addEventListener('click', () => replace(readPlan(sample), 'Alder Branch Library sample loaded.'));
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  if (!file) return;
  try {
    if (file.size > limits.bytes) throw new Error('Plan files can contain up to 1 MB.');
    let source;
    try { source = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); }
    catch { throw new Error('Use a UTF-8 JSON plan file.'); }
    replace(parsePlan(source), 'Plan imported.');
  } catch (error) { announce(error.message, true); }
  finally { input.value = ''; }
});
$('export').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([serializePlan(plan)], { type: 'application/json' }));
  const download = node('a', { href: url, download: 'hallfolio-plan.json' });
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  announce('Plan exported.');
});

render();
if (protectStoredPlan) announce('The saved plan could not be loaded. Sample edits stay in this tab. Export JSON to keep them.', true);
