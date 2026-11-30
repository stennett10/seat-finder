import { createSeatMap } from "./ranking";

export const LOCATIONS = [
  { id: "manchester-printworks", name: "Manchester Printworks", city: "Manchester", distance: "Home venue" },
  { id: "manchester-quayside", name: "Manchester Quayside", city: "Manchester", distance: "4.8 miles" },
  { id: "london-west-end", name: "London West End", city: "London", distance: "163 miles" },
];

function makeShowing({ id, filmId, locationId, date, weekday, startTime, endTime, format, room, price, seed, href, openAnchors }) {
  return { id, filmId, locationId, date, weekday, startTime, endTime, format, room, price, href: href || "https://www.myvue.com/", seatMap: createSeatMap({ seed, openAnchors }) };
}

const duneManchester = [
  ["28 Dec 2026", "Mon", "07:30", "10:15", 1, "K18", "414149"], ["29 Dec 2026", "Tue", "07:30", "10:15", 2, "K18", "414155"], ["31 Dec 2026", "Thu", "23:15", "02:00", 3, "K18", "414172"], ["2 Jan 2027", "Sat", "23:15", "02:00", 4, "K18", "414188"], ["3 Jan 2027", "Sun", "07:30", "10:15", 5, "K18", "414182"], ["3 Jan 2027", "Sun", "23:15", "02:00", 6, "K18", "414195"], ["4 Jan 2027", "Mon", "07:30", "10:15", 7, "K18", "414194"], ["4 Jan 2027", "Mon", "23:15", "02:00", 8, "K18", "414189"], ["23 Dec 2026", "Wed", "07:30", "10:15", 9, "K17", "414679"], ["30 Dec 2026", "Wed", "07:30", "10:15", 10, "K17", "414161"], ["30 Dec 2026", "Wed", "23:15", "02:00", 11, "K17", "414166"], ["22 Dec 2026", "Tue", "07:30", "10:15", 12, "K16", "414678"], ["26 Dec 2026", "Sat", "07:30", "10:15", 13, "K16", "414137"], ["27 Dec 2026", "Sun", "23:15", "02:00", 14, "K16", "414143"], ["28 Dec 2026", "Mon", "23:15", "02:00", 15, "J17", "414154"], ["21 Dec 2026", "Mon", "20:00", "22:45", 16, "J18", "414045"], ["24 Dec 2026", "Thu", "20:00", "22:45", 17, "J18", "414081"],
].map(([date, weekday, startTime, endTime, seed, anchor, bookingId], index) => makeShowing({ id: `dune-manchester-${index + 1}`, filmId: "dune", locationId: "manchester-printworks", date, weekday, startTime, endTime, format: "70mm IMAX", room: "IMAX 1", price: "£17.99", seed, href: `https://www.myvue.com/book-tickets/summary/10091/HO00021130/${bookingId}`, openAnchors: [anchor, `${anchor[0]}${Number(anchor.slice(1)) + 1}`] }));

const extraShowings = [
  ["dune", "manchester-printworks", "19 Dec 2026", "Sat", "12:25", "15:10", "Laser", "Screen 17", "£7.99", 21, "J10"], ["dune", "manchester-printworks", "22 Dec 2026", "Tue", "10:05", "12:50", "Laser", "Screen 17", "£7.99", 22, "J10"], ["dune", "manchester-printworks", "26 Dec 2026", "Sat", "13:15", "16:00", "Standard", "Screen 14", "£7.99", 23, "G6"], ["dune", "manchester-quayside", "29 Dec 2026", "Tue", "19:10", "21:55", "Laser", "Screen 4", "£8.99", 24, "H14"], ["dune", "manchester-quayside", "30 Dec 2026", "Wed", "20:00", "22:45", "Standard", "Screen 2", "£7.99", 25, "G10"], ["dune", "london-west-end", "2 Jan 2027", "Sat", "18:20", "21:05", "Laser", "Screen 6", "£15.99", 26, "H16"],
].map(([filmId, locationId, date, weekday, startTime, endTime, format, room, price, seed, anchor], index) => makeShowing({ id: `extra-${index + 1}`, filmId, locationId, date, weekday, startTime, endTime, format, room, price, seed, openAnchors: [anchor, `${anchor[0]}${Number(anchor.slice(1)) + 1}`] }));

const odysseyShowings = [["16 Jul 2026", "Thu", "11:30", "14:47", 31, "K23"], ["21 Jul 2026", "Tue", "11:30", "14:47", 32, "D18"], ["23 Jul 2026", "Thu", "11:30", "14:47", 33, "E18"], ["28 Jul 2026", "Tue", "15:15", "18:32", 34, "G15"], ["29 Jul 2026", "Wed", "11:30", "14:47", 35, "K23"], ["30 Jul 2026", "Thu", "11:30", "14:47", 36, "J15"]].map(([date, weekday, startTime, endTime, seed, anchor], index) => makeShowing({ id: `odyssey-${index + 1}`, filmId: "odyssey", locationId: "manchester-printworks", date, weekday, startTime, endTime, format: "70mm IMAX", room: "IMAX 1", price: "£17.99", seed, openAnchors: [anchor, `${anchor[0]}${Number(anchor.slice(1)) + 1}`] }));

export const FILMS = [
  { id: "dune", title: "Dune: Part Three", subtitle: "Sci-fi · 2h 45m · Awaiting official rating", initials: "D3", showings: [...duneManchester, ...extraShowings] },
  { id: "odyssey", title: "The Odyssey | 70MM IMAX", subtitle: "Adventure · IMAX 70mm", initials: "OD", showings: odysseyShowings },
  { id: "hunger-games", title: "The Hunger Games: Sunrise on the Reaping", subtitle: "Drama · 2h 17m", initials: "HG", showings: extraShowings.map((item, index) => ({ ...item, id: `hunger-${index}`, filmId: "hunger-games" })) },
];
