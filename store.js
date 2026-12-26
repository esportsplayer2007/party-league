/* Data and rules. Everything is saved in this browser (localStorage). */
const KEY = "partyLeague.v2";

function freshState() {
  return {
    settings: { title: "Party League", budget: 20, base: { Kids: 3, Adults: 4, Seniors: 2 }, kidMax: 20, seniorMin: 35, points: [10, 5, 3, 0] },
    edits: {},   // names, ages, photos changed inside the website
    teams: [],   // {captainId, name, players:[{id, price}], bonus}
    lot: null,   // {id, bid, team}
    unsold: [],
    games: ["Musical Chairs", "Lemon and Spoon", "Tug of War", "Dumb Charades"]
      .map((name, i) => ({ id: i + 1, name, places: ["", "", "", ""] }))
  };
}

/* 17 members, even if an older members.js with 16 is copied in */
const TOTAL = 17;
while (MEMBERS.length < TOTAL) MEMBERS.push({ id: MEMBERS.length + 1, name: "Member " + (MEMBERS.length + 1), age: "" });

let state = freshState();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && saved.edits) state = saved;
} catch (e) { /* first run or storage blocked */ }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { alert("Could not save in this browser. Use Settings > Download backup."); }
}

function member(id) {
  const file = MEMBERS.find(m => m.id === id), e = state.edits[id] || {};
  return { id, name: e.name || file.name, age: e.age !== undefined ? e.age : file.age, photo: e.photo || "" };
}
const allMembers = () => MEMBERS.map(m => member(m.id));
const edit = (id, key, value) => { (state.edits[id] = state.edits[id] || {})[key] = value; };
const money = n => "₹" + n + " L";
const team = cid => state.teams.find(t => t.captainId === cid);
const isCaptain = id => !!team(id);
const soldTo = id => state.teams.find(t => t.players.some(p => p.id === id));
const spent = t => t.players.reduce((s, p) => s + p.price, 0);
const left = t => state.settings.budget - spent(t);
/* Every team gets minTeam() players; leftover players go one each to different teams */
const minTeam = () => Math.floor((MEMBERS.length - 4) / 4);
const extras = () => (MEMBERS.length - 4) % 4;
const canTake = t => t.players.length < minTeam() ||
  (t.players.length === minTeam() && state.teams.filter(x => x.players.length > minTeam()).length < extras());

function category(m) {
  if (m.age === "" || m.age === null) return "Age not set";
  if (+m.age <= state.settings.kidMax) return "Kids";
  if (+m.age >= state.settings.seniorMin) return "Seniors";
  return "Adults";
}

/* Members still waiting to be sold */
const pool = () => allMembers().filter(m => !isCaptain(m.id) && !soldTo(m.id));

/* Opening price depends on the age category */
const basePrice = m => state.settings.base[category(m)] ?? state.settings.base.Adults;

/* Bidding steps (lakhs): below 5 +0.5, from 5 +1, from 10 +2 */
const step = bid => (bid < 5 ? 0.5 : bid < 10 ? 1 : 2);
const nextBid = lot => (lot.team === null ? lot.bid : lot.bid + step(lot.bid));

/* Highest bid that still leaves enough for the team's other required players. -1 means the team is full. */
function maxBid(t, lotId) {
  if (!canTake(t)) return -1;
  const need = Math.max(0, minTeam() - t.players.length - 1);
  const cheapest = pool().filter(m => m.id !== lotId).map(basePrice).sort((a, b) => a - b);
  return Math.max(0, left(t) - cheapest.slice(0, need).reduce((x, y) => x + y, 0));
}

function standings() {
  return state.teams.map(t => {
    const row = { team: t, played: 0, pos: [0, 0, 0, 0], total: t.bonus || 0 };
    state.games.forEach(g => {
      const i = g.places.findIndex(c => c === t.captainId);
      if (i >= 0) { row.played++; row.pos[i]++; row.total += state.settings.points[i]; }
    });
    return row;
  }).sort((a, b) => b.total - a.total || b.pos[0] - a.pos[0] || b.pos[1] - a.pos[1]);
}
