const PATHS = {
  k: "M32 8c3 0 5 2 5 5s-2 5-5 5-5-2-5-5 2-5 5-5zm-3 12h6v6h8v6h-8v6h14l4 18H11l4-18h14v-6h-8v-6h8v-6z",
  q: "M14 22l6 8 6-12 6 12 6-12 6 12 6-8-4 28H18L14 22zm6 32h24v6H20v-6z",
  r: "M16 14h6v6h6v-6h8v6h6v-6h6v12l-4 4v16l4 8H16l4-8V30l-4-4V14zm4 40h24v6H20v-6z",
  b: "M32 8c6 6 10 12 10 18 0 5-3 8-6 10l6 8H22l6-8c-3-2-6-5-6-10 0-6 4-12 10-18zm-12 40h24v6H20v-6z",
  n: "M20 50c2-10 4-16 10-20-6-2-10-6-10-12 4 1 8 1 12-2 2-6 8-10 16-8-2 4-2 8 0 12 6 2 10 8 10 16v8H28l-2 6h-8l2-6z",
  p: "M32 12c5 0 9 4 9 9s-4 9-9 9-9-4-9-9 4-9 9-9zm-8 22h16l4 16H20l4-16zm-4 20h24v6H20v-6z",
};

export function Piece({ type, color, setName }) {
  const fill = color === "w" ? "#f7f1e6" : "#2a241c";
  const stroke = color === "w" ? "#2a241c" : "#f7f1e6";
  if (setName === "letters") {
    return (
      <span className={`letter ${color}`} aria-hidden="true">
        {type.toUpperCase()}
      </span>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="piece" aria-hidden="true">
      <path d={PATHS[type]} fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
