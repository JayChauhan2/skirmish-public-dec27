import { describe, expect, it } from 'vitest';
import { resolveDealLocation } from '../src/components/DealLocations';
import type { FieldMark } from '../src/components/BattleFieldMap';

const marks: FieldMark[] = [
  { id: 'P-A', name: 'A', kind: 'home', owner: 'player', side: 'player', troops: 4, x: 0, z: 0 },
  { id: 'R-A', name: 'A', kind: 'outpost', owner: 'ruby', side: 'ruby', troops: 4, x: 10, z: 0 },
  { id: 'P-Castle', name: 'Castle', kind: 'castle', owner: 'player', side: 'player', troops: 4, x: 20, z: 0 },
];
describe('deal map references', () => {
  it('highlights the exact ID even when opposing places share a name', () => {
    expect(resolveDealLocation(marks, 'R-A')).toBe(marks[1]);
    expect(resolveDealLocation(marks, 'P-A')).toBe(marks[0]);
    expect(resolveDealLocation(marks, 'A')).toBeUndefined();
  });
  it('keeps the same location after capture and only resolves unique legacy labels', () => {
    const captured = marks.map(mark => mark.id === 'R-A' ? { ...mark, owner: 'player' as const, name: 'B' } : mark);
    expect(resolveDealLocation(captured, 'R-A')?.name).toBe('B');
    expect(resolveDealLocation(marks, 'castle')).toBe(marks[2]);
    expect(resolveDealLocation(marks, 'missing')).toBeUndefined();
  });
});
