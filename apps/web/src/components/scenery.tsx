const shades = { green: ["#1C5A47", "#2B7A61"], gold: ["#F6C02D", "#C98F00"] };

// Centre, half width, top edge. Phones see the middle; wider screens see more of the row.
const pyramids: [x: number, half: number, top: number, look?: keyof typeof shades][] = [
  [90, 80, 60],
  [270, 60, 100],
  [450, 95, 34],
  [610, 50, 118],
  [738, 60, 90],
  [893, 75, 50],
  [1113, 105, 14, "gold"],
  [1313, 55, 110],
  [1628, 70, 75],
  [1790, 95, 40],
  [1960, 50, 115],
  [2110, 80, 62],
  [2290, 65, 96],
];

/** The brand's scenery: the flat-topped pyramids of Meroe, rising from the bottom edge of a dark green area. Never mirrored. */
export function Scenery({ sun = true, className = "" }: { sun?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 2400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={`block w-full ${className}`}>
      {sun && <circle cx="1313" cy="66" r="42" fill="#F6C02D" className="sunrise" />}
      {pyramids.map(([x, half, top, look = "green"], index) => {
        const flat = half * 0.14;
        return (
          <g key={x} className="rise" style={{ animationDelay: `${(index % 5) * 90}ms` }}>
            <path d={`M${x - half} 220L${x - flat} ${top}H${x + flat}L${x + half} 220Z`} fill={shades[look][0]} />
            <path d={`M${x} ${top}H${x + flat}L${x + half} 220H${x + half * 0.32}Z`} fill={shades[look][1]} />
          </g>
        );
      })}
    </svg>
  );
}
