import { $, button, node, option } from './dom.js';
import { connectionKinds, grid, limits, placeKinds, stepFreeOptions } from './plan.js';

function field(label, name, value, attributes = {}) {
  return node('label', { class: 'field' }, label,
    node('input', { name, value, ...attributes }));
}

function select(label, name, value, choices) {
  const control = node('select', { name, required: '' }, choices.map(([key, text]) => option(key, text)));
  control.value = value;
  return node('label', { class: 'field' }, label, control);
}

const list = entries => Object.entries(entries);
const required = maxlength => ({ maxlength, required: '' });
const number = (min, max, mandatory = true) => ({ type: 'number', step: 1, min, max, required: mandatory ? '' : null });
const names = { floors: 'floor', places: 'place', connections: 'connection', title: 'plan' };

export function planEditor(currentPlan, currentFloor, commit) {
  const dialog = $('editor');
  const form = $('editor-form');
  const fields = $('editor-fields');
  const error = $('editor-error');
  const remove = $('delete');
  let editing;
  let returnFocus;

  function open(kind, id) {
    const plan = currentPlan();
    const floor = currentFloor();
    const entry = plan[kind]?.find?.(item => item.id === id);
    if (id && !entry) return;
    editing = { kind, id };
    returnFocus = document.activeElement;
    error.textContent = '';
    remove.hidden = !id;
    $('editor-heading').textContent = (kind === 'title' ? 'Rename ' : id ? 'Edit ' : 'Add ') + names[kind];
    if (kind === 'title' || kind === 'floors') {
      fields.replaceChildren(field(kind === 'title' ? 'Plan name' : 'Floor name', 'name',
        kind === 'title' ? plan.title : entry?.name ?? '', required(kind === 'title' ? 96 : 48)));
    } else if (kind === 'places') {
      fields.replaceChildren(field('Place name', 'name', entry?.name ?? '', required(80)),
        select('Place type', 'kind', entry?.kind ?? 'room', list(placeKinds)),
        select('Floor', 'floor', entry?.floor ?? floor, plan.floors.map(row => [row.id, row.name])),
        node('div', { class: 'field-pair' },
          field('X coordinate', 'x', entry?.x ?? 50, number(0, grid.width)),
          field('Y coordinate', 'y', entry?.y ?? 32, number(0, grid.height))),
        node('p', { class: 'field-hint' }, 'The schematic starts at 0, 0 in the top-left.'));
    } else {
      const locations = plan.places.map(place => [place.id, place.name + ' · ' +
        plan.floors.find(row => row.id === place.floor).name]);
      const from = entry?.from ?? plan.places.find(place => place.floor === floor)?.id ?? locations[0]?.[0];
      const to = entry?.to ?? locations.find(([key]) => key !== from)?.[0];
      fields.replaceChildren(field('Connection name', 'name', entry?.name ?? '', required(80)),
        select('Connection type', 'kind', entry?.kind ?? 'corridor', list(connectionKinds)),
        node('div', { class: 'field-pair' }, select('First place', 'from', from, locations),
          select('Second place', 'to', to, locations)),
        node('div', { class: 'field-pair' }, field('Distance (m)', 'metres', entry?.metres ?? 10, number(1, 5000)),
          field('Clear width (cm)', 'widthCm', entry?.widthCm ?? '', number(10, 2000, false))),
        select('Step-free status', 'stepFree', entry?.stepFree ?? 'unknown', list(stepFreeOptions)),
        field('Data source or survey note', 'source', entry?.source ?? '', { maxlength: 140 }),
        field('Closure reason', 'closure', entry?.closure ?? '', { maxlength: 140, placeholder: 'Leave empty when open' }));
      const kindInput = form.elements.namedItem('kind');
      const access = form.elements.namedItem('stepFree');
      function syncStairs() {
        access.disabled = kindInput.value === 'stairs';
        if (access.disabled) access.value = 'no';
      }
      kindInput.addEventListener('change', syncStairs);
      syncStairs();
    }
    dialog.showModal();
  }

  function finish() {
    dialog.close();
  }

  dialog.addEventListener('close', () => {
    if (returnFocus?.isConnected) returnFocus.focus();
    else $('edit-mode').focus();
  });
  $('cancel').addEventListener('click', finish);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const { kind, id } = editing;
    const values = Object.fromEntries(new FormData(form));
    const plan = structuredClone(currentPlan());
    let nextFloor = currentFloor();
    if (kind === 'title') plan.title = values.name;
    else {
      const row = { id: id ?? kind.slice(0, 1) + '-' + crypto.randomUUID(), ...values };
      if (kind === 'places') {
        row.x = Number(values.x);
        row.y = Number(values.y);
      } else if (kind === 'connections') {
        row.metres = Number(values.metres);
        row.widthCm = values.widthCm === '' ? null : Number(values.widthCm);
        if (row.kind === 'stairs') row.stepFree = 'no';
      } else if (!id) nextFloor = row.id;
      if (id) plan[kind] = plan[kind].map(item => item.id === id ? row : item);
      else plan[kind].push(row);
    }
    try {
      commit(plan, nextFloor, (id || kind === 'title' ? 'Saved ' : 'Added ') + names[kind] + '.');
      finish();
    } catch (problem) { error.textContent = problem.message; }
  });

  remove.addEventListener('click', () => {
    const { kind, id } = editing;
    const next = structuredClone(currentPlan());
    if (kind === 'floors') {
      if (next.floors.length === 1 || next.places.some(place => place.floor === id)) {
        error.textContent = 'Keep at least one floor. Move or remove its places before deleting this floor.';
        return;
      }
    }
    if (kind === 'places') {
      const connected = next.connections.filter(edge => edge.from === id || edge.to === id);
      if (connected.length && !window.confirm('Delete this place and its ' + connected.length + ' connected links?')) return;
      next.connections = next.connections.filter(edge => edge.from !== id && edge.to !== id);
    }
    next[kind] = next[kind].filter(entry => entry.id !== id);
    try {
      commit(next, currentFloor(), 'Removed ' + names[kind] + '.');
      finish();
    } catch (problem) { error.textContent = problem.message; }
  });

  function editList(root, kind, entries, details) {
    root.replaceChildren(entries.length ? node('ul', { class: 'edit-list' }, entries.map(entry => {
      const edit = button(entry.name, { 'aria-label': 'Edit ' + entry.name });
      edit.addEventListener('click', () => open(kind, entry.id));
      return node('li', {}, edit, node('span', {}, details(entry)));
    })) : node('p', { class: 'field-hint' }, 'None on this floor.'));
  }

  function render() {
    const plan = currentPlan();
    const floor = currentFloor();
    const places = plan.places.filter(place => place.floor === floor);
    const here = new Set(places.map(place => place.id));
    editList($('edit-floors'), 'floors', plan.floors, row => row.id === floor ? 'Viewing' : null);
    editList($('edit-places'), 'places', places, row => placeKinds[row.kind]);
    editList($('edit-connections'), 'connections', plan.connections.filter(edge => here.has(edge.from) || here.has(edge.to)),
      row => connectionKinds[row.kind] + (row.closure ? ' · Closed' : ''));
    $('add-floor').disabled = plan.floors.length >= limits.floors;
    $('add-place').disabled = plan.places.length >= limits.places;
    $('add-connection').disabled = plan.places.length < 2 || plan.connections.length >= limits.connections;
  }

  for (const [id, kind] of [['add-floor', 'floors'], ['add-place', 'places'], ['add-connection', 'connections'], ['rename', 'title']]) {
    $(id).addEventListener('click', () => open(kind));
  }
  return { open, render };
}
