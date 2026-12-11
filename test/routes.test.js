import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyPlan, limits, parsePlan, readPlan } from '../public/plan.js';
import { planRoute } from '../public/route.js';
import { sample } from '../public/sample.js';

const stepFree = { stepFree: true, widthCm: null };
const anySteps = { stepFree: false, widthCm: null };

test('an elevator closure disconnects the recorded step-free route while stairs remain open', () => {
  const plan = readPlan(sample);
  const original = planRoute(plan, 'entrance', 'reading', stepFree);
  assert.equal(original.metres, 54);
  assert.deepEqual(original.path.map(leg => leg.edge.id),
    ['lobby-door', 'lift-corridor', 'west-lift', 'gallery-corridor', 'reading-door']);

  const elevator = plan.connections.find(edge => edge.id === 'west-lift');
  elevator.closure = 'Inspection';
  const blocked = planRoute(plan, 'entrance', 'reading', stepFree);
  assert.equal(blocked.status, 'blocked');
  assert.deepEqual(blocked.blockers.map(leg => [leg.edge.id, leg.reasons.map(reason => reason.code)]),
    [['west-lift', ['closed']]]);
  assert.ok(!blocked.reached.includes('reading'));
  const viaStairs = planRoute(plan, 'entrance', 'reading', anySteps);
  assert.equal(viaStairs.metres, 49);
  assert.ok(viaStairs.path.some(leg => leg.edge.id === 'north-stairs'));
  assert.ok(!viaStairs.path.some(leg => leg.edge.closure));
  elevator.closure = '';
  assert.equal(planRoute(plan, 'entrance', 'reading', stepFree).metres, 54);
});

test('step-free and clear width requirements each fail closed when evidence is unknown', () => {
  const plan = readPlan(sample);
  assert.equal(planRoute(plan, 'atrium', 'archive', anySteps).metres, 7);
  const route = planRoute(plan, 'atrium', 'archive', { stepFree: true, widthCm: 95 });
  assert.equal(route.status, 'blocked');
  assert.deepEqual(route.blockers[0].reasons.map(reason => reason.code), ['step-free-unknown', 'width-unknown']);

  const width = planRoute(plan, 'atrium', 'reading', { stepFree: true, widthCm: 101 });
  assert.deepEqual(width.blockers[0].reasons.map(reason => reason.code), ['width']);
  assert.equal(planRoute(plan, 'atrium', 'reading', { stepFree: true, widthCm: 100 }).metres, 15);
  assert.equal(planRoute(plan, 'atrium', 'atrium', stepFree).metres, 0);
  plan.connections = plan.connections.filter(edge => edge.id !== 'archive-door');
  assert.equal(planRoute(plan, 'atrium', 'archive', anySteps).status, 'unmapped');
});

test('plan import validates IDs, topology, limits, and measurement types before returning a document', () => {
  const plan = readPlan(sample);
  assert.deepEqual(parsePlan('\uFEFF' + JSON.stringify(plan)), plan);
  assert.throws(() => parsePlan('{'), /valid JSON/);
  assert.throws(() => parsePlan(' '.repeat(limits.bytes + 1)), /1 MB/);
  assert.throws(() => readPlan({ ...plan, floors: [] }), /at least one floor/);
  assert.throws(() => readPlan({ ...plan, floors: [...plan.floors, plan.floors[0]] }), /Duplicate ID/);
  assert.throws(() => readPlan({ ...plan, places: [{ ...plan.places[0], kind: 'constructor' }] }), /Unknown place type/);
  const edge = plan.connections[0];
  assert.throws(() => readPlan({ ...plan, connections: [{ ...edge, to: 'missing' }] }), /two distinct/);
  assert.throws(() => readPlan({ ...plan, connections: [{ ...edge, to: edge.from }] }), /two distinct/);
  assert.throws(() => readPlan({ ...plan, connections: [{ ...edge, to: 'lift-u' }] }), /stay on one floor/);
  assert.throws(() => readPlan({ ...plan, connections: [{ ...edge, kind: 'elevator' }] }), /join different floors/);
  assert.throws(() => readPlan({ ...plan, connections: [{ ...edge, kind: 'stairs', to: 'lift-u' }] }), /cannot record stairs/);
  assert.throws(() => readPlan({ ...plan, connections: [{ ...edge, metres: 0 }] }), /distance/);
  assert.throws(() => readPlan({ ...plan, connections: [{ ...edge, widthCm: '115' }] }), /clear width/);
  assert.deepEqual(emptyPlan().places, []);
});

test('equal-length alternatives remain deterministic across import ordering', () => {
  const plan = readPlan(sample);
  const circuit = { ...plan.connections[0], id: 'a-other-door' };
  const first = planRoute(readPlan({ ...plan, connections: [...plan.connections, circuit] }), 'entrance', 'lobby', stepFree);
  const second = planRoute(readPlan({ ...plan, places: [...plan.places].reverse(),
    connections: [circuit, ...plan.connections].reverse() }), 'entrance', 'lobby', stepFree);
  assert.equal(first.path[0].edge.id, 'a-other-door');
  assert.deepEqual(first, second);
});

// Separate all-pairs algorithm and checks. The test graphs have at most eight
// nodes and 30 m edges, so each radix is larger than the possible distance or
// blocker count of any simple path.
function oracle(plan, options, explain) {
  const ids = plan.places.map(place => place.id);
  const matrix = ids.map((id, i) => ids.map((other, j) => i === j ? 0 : Infinity));
  for (const edge of plan.connections) {
    const access = (options.stepFree && (edge.kind === 'stairs' || edge.stepFree !== 'yes')) ||
      (options.widthCm !== null && !(edge.widthCm >= options.widthCm));
    const closed = edge.closure !== '';
    if (!explain && (closed || access)) continue;
    const cost = edge.metres + (closed || access ? 1000 : 0) + (access ? 1_000_000 : 0);
    const i = ids.indexOf(edge.from);
    const j = ids.indexOf(edge.to);
    matrix[i][j] = Math.min(matrix[i][j], cost);
    matrix[j][i] = matrix[i][j];
  }
  for (let k = 0; k < ids.length; k++) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = 0; j < ids.length; j++) matrix[i][j] = Math.min(matrix[i][j], matrix[i][k] + matrix[k][j]);
    }
  }
  return matrix;
}

test('minimum distance, closure diagnostics and reachability agree with an independent all-pairs oracle', () => {
  let seed = 16373;
  function draw(max) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  }
  for (let run = 0; run < 70; run++) {
    const plan = { ...emptyPlan(), places: Array.from({ length: 8 }, (_, i) => ({
      id: 'p' + i, kind: 'junction', name: 'Point ' + i, floor: 'ground', x: 5 + i * 8, y: 30,
    })) };
    for (let i = 0; i < plan.places.length; i++) {
      for (let j = i + 1; j < plan.places.length; j++) {
        if (draw(4) > 1) continue;
        plan.connections.push({ id: 'e' + i + '-' + j, kind: ['corridor', 'doorway', 'ramp'][draw(3)],
          from: 'p' + i, to: 'p' + j, name: 'Link ' + i + ' to ' + j, metres: 1 + draw(30),
          stepFree: ['yes', 'no', 'unknown'][draw(3)], widthCm: [null, 70, 95, 120][draw(4)],
          closure: draw(4) === 0 ? 'Temporary closure' : '' });
      }
    }
    const checked = readPlan(plan);
    const options = { stepFree: draw(2) === 0, widthCm: [null, 70, 100][draw(3)] };
    const accepted = oracle(checked, options, false);
    const explained = oracle(checked, options, true);
    for (let i = 0; i < plan.places.length; i++) {
      for (let j = 0; j < plan.places.length; j++) {
        const route = planRoute(checked, 'p' + i, 'p' + j, options);
        if (Number.isFinite(accepted[i][j])) {
          assert.equal(route.status, 'found');
          assert.equal(route.metres, accepted[i][j]);
          let at = 'p' + i;
          for (const leg of route.path) {
            assert.equal(leg.from, at);
            assert.ok([leg.edge.from, leg.edge.to].includes(at) && [leg.edge.from, leg.edge.to].includes(leg.to));
            assert.equal(leg.edge.closure, '');
            if (options.stepFree) assert.equal(leg.edge.stepFree, 'yes');
            if (options.widthCm !== null) assert.ok(leg.edge.widthCm >= options.widthCm);
            at = leg.to;
          }
          assert.equal(at, 'p' + j);
        } else {
          const reachable = plan.places.filter((place, index) => Number.isFinite(accepted[i][index])).map(place => place.id);
          assert.deepEqual(route.reached, reachable);
          const score = explained[i][j];
          if (!Number.isFinite(score)) assert.equal(route.status, 'unmapped');
          else {
            assert.equal(route.status, 'blocked');
            assert.equal(route.blockers.filter(leg => leg.reasons.some(reason => reason.code !== 'closed')).length,
              Math.floor(score / 1_000_000));
            assert.equal(route.blockers.length, Math.floor(score / 1000) % 1000);
          }
        }
      }
    }
  }
});
