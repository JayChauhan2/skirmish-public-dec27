import type { FieldMark } from './BattleFieldMap';

// Stable IDs win over labels: both banks can have an Outpost A.
export function resolveDealLocation(marks: FieldMark[], value?: string) {
  if (!value) return undefined;
  const exact = marks.find(mark => mark.id === value);
  if (exact) return exact;
  const matches = marks.filter(mark => mark.name.toLowerCase() === value.toLowerCase());
  return matches.length === 1 ? matches[0] : undefined;
}

export function DealLocation({ marks, value, rubyName, onPreview, onLocate }: {
  marks: FieldMark[];
  value?: string;
  rubyName: string;
  onPreview: (id?: string) => void;
  onLocate: (id: string) => void;
}) {
  const mark = resolveDealLocation(marks, value);
  if (!mark) return <>{value || 'that place'}</>;
  const label = `${mark.owner === "player" ? "Your" : mark.owner === "ruby" ? `${rubyName}'s` : "Neutral"} ${mark.kind === "castle" ? mark.name : `${mark.kind} ${mark.name}`}`;
  return <button type="button" className="ruby-deal-place" data-place={mark.id}
    aria-label={`Show ${label} on the map`}
    onMouseEnter={() => onPreview(mark.id)} onMouseLeave={() => onPreview()}
    onFocus={() => onPreview(mark.id)} onBlur={() => onPreview()}
    onClick={() => onLocate(mark.id)}>{label}</button>;
}
