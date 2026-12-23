import type { HomeTexts } from "@/i18n/home";

/**
 * The moving drawing of each subject, on a dark green board 480 by 320. Movements are in globals.css;
 * people who ask their device for less motion see the finished drawing.
 */
const line = { fill: "none", stroke: "#FFFFFF", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const gold = "#F6C02D";
const leaf = "#2B7A61";

export type SubjectName = keyof HomeTexts["subjects"]["items"];

function Physics() {
  return (
    <>
      <path d="M150 40H330" {...line} strokeWidth={6} />
      <path d="M125 199A196 196 0 0 0 355 199" {...line} strokeWidth={2} strokeDasharray="2 10" />
      <g className="swing" style={{ transformOrigin: "240px 40px" }}>
        <path d="M240 40V230" {...line} />
        <circle cx="240" cy="236" r="26" fill={gold} />
      </g>
      <text x="420" y="292" fontSize="24" textAnchor="end" fill="#FFFFFF" direction="ltr">
        T = 2π√(L/g)
      </text>
    </>
  );
}

function Maths() {
  return (
    <>
      <path d="M60 270H420M240 300V30" {...line} strokeWidth={2} />
      <path d="M120 40Q240 500 360 40" {...line} stroke={gold} strokeWidth={5} pathLength={1} className="draw" />
      {[
        [150, 137],
        [180, 212.5],
        [240, 270],
        [300, 212.5],
        [330, 137],
      ].map(([x, y], index) => (
        <circle key={x} cx={x} cy={y} r="8" fill="#FFFFFF" className="pop" style={{ animationDelay: `${600 + index * 200}ms` }} />
      ))}
      <text x="380" y="70" fontSize="30" fontWeight="700" fill="#FFFFFF" direction="ltr">
        y = x²
      </text>
    </>
  );
}

function Chemistry() {
  return (
    <>
      <path d="M182 190 155 250Q148 278 178 278H302Q332 278 325 250L298 190Z" fill={gold} />
      <path d="M205 60H275M215 60V135L148 250Q138 282 172 282H308Q342 282 332 250L265 135V60" {...line} strokeWidth={5} />
      {[
        [200, 9, 0],
        [232, 6, 700],
        [262, 11, 1300],
        [284, 7, 400],
        [216, 7, 1800],
      ].map(([x, r, delay]) => (
        <circle key={x} cx={x} cy="262" r={r} fill="#FFFFFF" className="bubble" style={{ animationDelay: `${delay}ms` }} />
      ))}
      <g className="float">
        <path d="M372 90 398 116M424 90 398 116" {...line} />
        <circle cx="398" cy="116" r="17" fill={gold} />
        <circle cx="370" cy="88" r="11" fill="#FFFFFF" />
        <circle cx="426" cy="88" r="11" fill="#FFFFFF" />
      </g>
      <text x="398" y="164" fontSize="24" textAnchor="middle" fill="#FFFFFF" direction="ltr">
        H₂O
      </text>
    </>
  );
}

function Biology() {
  return (
    <>
      <circle cx="390" cy="70" r="30" fill={gold} className="sunrise" />
      <path d="M60 220H420" {...line} strokeWidth={2} />
      <path d="M240 220V290M240 240 205 275M240 250 280 285M240 262 222 295" {...line} stroke={gold} pathLength={1} className="draw" />
      <path d="M240 220C240 170 236 120 240 56" {...line} strokeWidth={5} pathLength={1} className="draw" />
      {[
        "M240 180C190 180 160 150 158 118 205 118 238 142 240 180Z",
        "M240 150C290 150 320 122 324 88 276 88 242 112 240 150Z",
        "M240 100C205 98 184 76 184 50 218 52 240 70 240 100Z",
      ].map((leafShape, index) => (
        <path key={leafShape} d={leafShape} fill={leaf} stroke="#FFFFFF" strokeWidth="2" className="pop" style={{ animationDelay: `${700 + index * 350}ms` }} />
      ))}
    </>
  );
}

function Geography({ labels }: { labels: HomeTexts["subjects"]["labels"] }) {
  // The White Nile from the south, the Blue Nile from the south-east, and the great bend north of Khartoum.
  return (
    <g fontSize="20" fill="#FFFFFF">
      <path d="M190 310C205 270 188 240 215 200" {...line} strokeWidth={7} pathLength={1} className="draw" />
      <path d="M350 300C330 262 265 250 215 200" {...line} stroke={gold} strokeWidth={7} pathLength={1} className="draw" />
      <path
        d="M215 200C245 165 300 150 290 112 280 78 225 140 185 120 160 104 205 60 195 14"
        {...line}
        strokeWidth={9}
        pathLength={1}
        className="draw"
        style={{ animationDelay: "1.300s" }}
      />
      <circle cx="215" cy="200" r="11" fill="#0D3B2E" stroke="#FFFFFF" strokeWidth="4" className="pop" style={{ animationDelay: "1.200s" }} />
      <text x="195" y="192" textAnchor="end" fontWeight="700" direction="ltr">
        {labels.khartoum}
      </text>
      <text x="172" y="290" textAnchor="end" direction="ltr">
        {labels.whiteNile}
      </text>
      <text x="352" y="262" direction="ltr">
        {labels.blueNile}
      </text>
    </g>
  );
}

function Arabic({ labels }: { labels: HomeTexts["subjects"]["labels"] }) {
  return (
    <g textAnchor="middle" fill="#FFFFFF">
      <text x="312" y="150" fontSize="64" fontWeight="700" className="pop">
        العلمُ
      </text>
      <text x="158" y="150" fontSize="64" fontWeight="700" fill={gold} className="pop" style={{ animationDelay: "500ms" }}>
        نورٌ
      </text>
      <path d="M250 188H374M312 188V214" {...line} pathLength={1} className="draw" style={{ animationDelay: "900ms" }} />
      <path d="M108 188H208M158 188V214" {...line} stroke={gold} pathLength={1} className="draw" style={{ animationDelay: "1.200s" }} />
      <text x="312" y="244" fontSize="22">
        {labels.subject}
      </text>
      <text x="158" y="244" fontSize="22">
        {labels.predicate}
      </text>
    </g>
  );
}

const drawings = { physics: Physics, maths: Maths, chemistry: Chemistry, biology: Biology, geography: Geography, arabic: Arabic };

export function Drawing({ subject, labels }: { subject: SubjectName; labels: HomeTexts["subjects"]["labels"] }) {
  const Picture = drawings[subject];
  return (
    <svg viewBox="0 0 480 320" aria-hidden="true" className="block w-full">
      <Picture labels={labels} />
    </svg>
  );
}
