export type FieldMark = {
  id: string;
  name: string;
  x: number;
  z: number;
  kind: string;
  owner: "player" | "ruby" | "neutral";
  side: "player" | "ruby" | "neutral";
  troops: number;
  transferableTroops?: number;
};

/**
 * Live overhead of the field. North (+Z) at the top.
 * Her side is west (left), yours is east (right). Gray dots are unclaimed.
 */
export const BattleFieldMap = ({ marks }: { marks: FieldMark[] }) => {
  if (!marks.length) return null;
  const pad = 14;
  const width = 220;
  const height = 168;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const mark of marks) {
    minX = Math.min(minX, mark.x);
    maxX = Math.max(maxX, mark.x);
    minZ = Math.min(minZ, mark.z);
    maxZ = Math.max(maxZ, mark.z);
  }
  const spanX = Math.max(8, maxX - minX);
  const spanZ = Math.max(8, maxZ - minZ);
  const innerW = width - pad * 2;
  const innerH = height - pad * 2 - 12;
  const project = (mark: FieldMark) => {
    const u = (mark.x - minX) / spanX;
    const v = (mark.z - minZ) / spanZ;
    return {
      cx: pad + u * innerW,
      // +Z is north → top of the SVG
      cy: pad + 12 + (1 - v) * innerH,
    };
  };
  const sizeFor = (kind: string) =>
    kind === "castle" ? 7 : kind === "outpost" ? 5 : 4.2;
  const ownerClass = (owner: FieldMark["owner"]) =>
    owner === "player"
      ? "yours"
      : owner === "ruby"
        ? "hers"
        : "neutral";
  const ownerTitle = (owner: FieldMark["owner"]) =>
    owner === "player"
      ? "You hold it."
      : owner === "ruby"
        ? "She holds it."
        : "Unclaimed.";

  return (
    <div className="ruby-field-map" data-field-map="open">
      <div className="ruby-field-map-key">
        <b>MAP</b>
      </div>
      <svg
        className="ruby-field-minimap"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Live field map. Blue is yours. Red is hers. Gray is unclaimed."
      >
        <rect
          x={pad - 4}
          y={pad + 8}
          width={innerW + 8}
          height={innerH + 8}
          rx={10}
          className="ruby-field-minimap-ground"
        />
        <line
          x1={pad + innerW / 2}
          y1={pad + 12}
          x2={pad + innerW / 2}
          y2={pad + 12 + innerH}
          className="ruby-field-minimap-split"
        />
        <text x={pad + 6} y={pad + 4} className="ruby-field-minimap-side">
          HER
        </text>
        <text
          x={pad + innerW - 6}
          y={pad + 4}
          textAnchor="end"
          className="ruby-field-minimap-side you"
        >
          YOU
        </text>
        {marks.map((mark) => {
          const { cx, cy } = project(mark);
          const r = sizeFor(mark.kind);
          const tone = ownerClass(mark.owner);
          return (
            <g key={mark.id}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                className={`ruby-field-minimap-dot ${tone}`}
                data-kind={mark.kind}
              >
                <title>{`${mark.name}. ${ownerTitle(mark.owner)} ${mark.troops} troops.`}</title>
              </circle>
              {mark.kind === "castle" && (
                <rect
                  x={cx - 2.2}
                  y={cy - 2.2}
                  width={4.4}
                  height={4.4}
                  className={`ruby-field-minimap-keep ${tone}`}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
