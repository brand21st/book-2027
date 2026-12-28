/** Line icons on a 24px grid, drawn for this site. */
const paths = {
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21",
  menu: "M4 7h16M4 12h16M4 17h16",
  person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5",
  left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", arrow: "M4 12h15M13 6l6 6-6 6",
  heart: "M12 20.5C5 15.5 3 12 3 8.7A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 9 1.9c0 3.3-2 6.8-9 11.8z",
  star: "M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7z",
  share: "M4 14v6h16v-6M12 16V4M7 8l5-5 5 5",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  pin: "M12 21s7-6.5 7-11.5a7 7 0 0 0-14 0C5 14.5 12 21 12 21zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  bed: "M3 19v-8h18v8M3 16h18M5 11V6h14v5M8 11V9h8v2",
  wifi: "M3 9.5c5-5 13-5 18 0M6 13c3.5-3.5 8.5-3.5 12 0M9 16.3c1.7-1.7 4.3-1.7 6 0M12 19.5v.1",
  kitchen: "M6 3v7a2 2 0 0 0 4 0V3M8 3v18M17 21v-7h-2.5V7c0-2.5 1.5-4 2.5-4z",
  car: "M4 16v-4l2-5h12l2 5v4zM4 12h16M6 16v2.5M18 16v2.5M7.5 14v.1M16.5 14v.1",
  cool: "M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5",
  fire: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5.5.5 2 1.5 2.5 2.5 3C11 8.5 11 5.5 12 3z",
  bath: "M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2",
  washer: "M5 3h14v18H5zM12 9a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM8 6v.1M11 6v.1",
  water: "M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0",
  desk: "M4 5h16v10H4zM2 19h20",
  phone: "M7 3h10v18H7zM11 18h2",
  tree: "M12 3 6 11h3l-4 6h14l-4-6h3zM12 17v4",
  bike: "M6 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM18 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 17l4-8h6l2 8M10 9l4 8M8.5 7h3",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  book: "M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14",
  home: "M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6",
  calendar: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  check: "M5 12.5l4.5 4.5L19 7",
} as const;
export type IconName = keyof typeof paths;

export default function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={paths[name]} /></svg>;
}

const matches: [RegExp, IconName][] = [
  [/wi-fi at|wi-fi,/i, "wifi"], [/signal/i, "phone"], [/kitchen|stove|cook|meals|breakfast|dinner|tea /i, "kitchen"],
  [/fire|hearth|heater|heating|heated|hot water bottle|quilt/i, "fire"], [/air.condition|\bAC\b|fan|cooler/i, "cool"],
  [/parking|pick-up/i, "car"], [/bath|shower|hot water|towel/i, "bath"], [/washing/i, "washer"], [/bicycle/i, "bike"],
  [/desk|lamp/i, "desk"], [/librar|record|map|workshop/i, "book"], [/bed|hammock|net/i, "bed"],
  [/river|boat|canoe|kayak|jetty|raft|snorkel|life jacket|pool|fishing|water|crew/i, "water"],
  [/garden|orchard|nursery|estate|safari|walk|trek|binocular|camel/i, "tree"],
  [/terrace|roof|balcony|deck|porch|courtyard|window|view/i, "sun"],
];
export const amenityIcon = (text: string): IconName => matches.find(([r]) => r.test(text))?.[1] ?? "check";
