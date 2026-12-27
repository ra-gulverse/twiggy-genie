import type { Food } from "@/lib/contracts";
export function Genie({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M13 37C12 22 23 12 36 12c16 0 27 12 26 27-1 12-8 22-21 24-10 2-19-2-25-1-6 1-10-1-11-4 7-2 9-7 8-21Z"
        fill="#FF6826"
      />
      <path
        d="M20 37c0-8 7-12 17-12s18 4 18 12c0 10-8 16-18 16S20 47 20 37Z"
        fill="#fff8e9"
      />
      <path
        d="M29 35v4m16-4v4"
        stroke="#382410"
        strokeWidth="4.3"
        strokeLinecap="round"
      />
      <path
        d="M34 43q3 4 7 0"
        stroke="#382410"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M59 1Q60 11 69 12Q60 13 59 23Q57 13 49 12Q57 11 59 1M9 13Q10 19 15 20Q10 21 9 27Q8 21 3 20Q8 19 9 13"
        fill="#ff9a13"
      />
    </svg>
  );
}
export function Basket() {
  return (
    <svg
      width="156"
      height="135"
      viewBox="0 0 156 135"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="80" cy="117" rx="53" ry="6" fill="#f2e5d9" />
      <g
        stroke="#df733c"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M42 48l15-11h54l8 13-9 64H51Z" fill="#ffc497" />
        <path d="M68 40c-10-37 22-37 22 0" />
        <path d="M37 48h70l-5 68H44Z" fill="#ffe4c7" />
        <path d="M107 48l6-5 6 7-9 64-8 2Z" fill="#ffa167" />
        <path d="M55 57c-6-40 33-40 32 0" strokeWidth="3" />
        <path d="M64 79v3m16-3v3" stroke="#894118" strokeWidth="4" />
        <path d="M69 87q3 4 7 0" stroke="#894118" />
        <path d="M124 27l4-9m3 16 10-4M24 73l-9 4" />
      </g>
      <path
        d="M29 20q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11M133 74q1 8 7 9-6 1-7 9-1-8-7-9 6-1 7-9"
        fill="#fdb432"
      />
    </svg>
  );
}
export function Photo({ food }: { food: Pick<Food, "name" | "cuisine"> }) {
  const index = [
    /dosa/i,
    /paneer butter/i,
    /biryani/i,
    /pani puri/i,
    /noodles/i,
    /gulab/i,
    /salad/i,
    /prawn/i,
    /thali/i,
  ].findIndex((re) => re.test(food.name));
  const i =
    index >= 0
      ? index
      : Math.max(
          0,
          [
            "South Indian",
            "North Indian",
            "Biryani",
            "Street Food",
            "Chinese",
            "Desserts",
            "Healthy",
            "Seafood",
          ].indexOf(food.cuisine),
        );
  return (
    <div className="photo" title="Illustrative cuisine image">
      <div
        style={{
          backgroundPosition:
            (i % 3) * 50 + "% " + Math.floor(i / 3) * 50 + "%",
        }}
      />
    </div>
  );
}
