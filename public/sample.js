const fixed = { stepFree: 'yes', widthCm: 115, source: 'Synthetic floor-plan fixture' };

export const sample = {
  version: 1,
  title: 'Alder Branch Library',
  floors: [
    { id: 'ground', name: 'Ground floor' },
    { id: 'upper', name: 'Upper floor' },
  ],
  places: [
    { id: 'entrance', floor: 'ground', name: 'Main entrance', kind: 'entrance', x: 11, y: 36 },
    { id: 'lobby', floor: 'ground', name: 'Lobby junction', kind: 'junction', x: 34, y: 36 },
    { id: 'desk', floor: 'ground', name: 'Information desk', kind: 'room', x: 34, y: 15 },
    { id: 'lift-g', floor: 'ground', name: 'West lift landing', kind: 'junction', x: 69, y: 36 },
    { id: 'stair-g', floor: 'ground', name: 'North stair landing', kind: 'junction', x: 54, y: 15 },
    { id: 'returns', floor: 'ground', name: 'Book returns', kind: 'room', x: 34, y: 51 },
    { id: 'lift-u', floor: 'upper', name: 'West lift landing', kind: 'junction', x: 69, y: 36 },
    { id: 'stair-u', floor: 'upper', name: 'North stair landing', kind: 'junction', x: 54, y: 15 },
    { id: 'atrium', floor: 'upper', name: 'Gallery junction', kind: 'junction', x: 34, y: 36 },
    { id: 'reading', floor: 'upper', name: 'Reading room', kind: 'room', x: 17, y: 48 },
    { id: 'archive', floor: 'upper', name: 'Local history room', kind: 'room', x: 34, y: 14 },
  ],
  connections: [
    { ...fixed, id: 'lobby-door', kind: 'doorway', from: 'entrance', to: 'lobby', name: 'Lobby doors', metres: 9 },
    { ...fixed, id: 'lift-corridor', kind: 'corridor', from: 'lobby', to: 'lift-g', name: 'Main corridor', metres: 12 },
    { ...fixed, id: 'stair-corridor', kind: 'corridor', from: 'lobby', to: 'stair-g', name: 'North corridor', metres: 6 },
    { ...fixed, id: 'desk-corridor', kind: 'corridor', from: 'lobby', to: 'desk', name: 'Service desk corridor', metres: 8 },
    { ...fixed, id: 'returns-ramp', kind: 'ramp', from: 'lobby', to: 'returns', name: 'Returns ramp', metres: 8, widthCm: 105 },
    { ...fixed, id: 'west-lift', kind: 'elevator', from: 'lift-g', to: 'lift-u', name: 'West elevator', metres: 8, widthCm: 110 },
    { ...fixed, id: 'north-stairs', kind: 'stairs', from: 'stair-g', to: 'stair-u', name: 'North stairs', metres: 9, stepFree: 'no' },
    { ...fixed, id: 'gallery-corridor', kind: 'corridor', from: 'lift-u', to: 'atrium', name: 'Gallery corridor', metres: 10 },
    { ...fixed, id: 'upper-north', kind: 'corridor', from: 'stair-u', to: 'atrium', name: 'North gallery', metres: 10 },
    { ...fixed, id: 'reading-door', kind: 'doorway', from: 'atrium', to: 'reading', name: 'Reading room door', metres: 15, widthCm: 100 },
    { id: 'archive-door', kind: 'doorway', from: 'atrium', to: 'archive', name: 'History room door', metres: 7 },
  ],
};
