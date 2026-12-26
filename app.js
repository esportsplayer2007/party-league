/* Navigation and button / input handling */
const app = document.getElementById("app");
const page = () => (location.hash.slice(1) in views ? location.hash.slice(1) : "dashboard");

function render() {
  app.innerHTML = views[page()]();
  setupShowcase();
  document.getElementById("title").textContent = state.settings.title;
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.hash === "#" + page()));
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2500);
}

/* Player on stage: videos/<number>.mp4 (or .webm) in a loop, otherwise an animated clip made from the photo.
   The same element is reused so the video does not restart on every bid. */
let show = null;
function setupShowcase() {
  const slot = document.getElementById("showcase");
  if (!slot) { if (!state.lot) show = null; else if (show) show.node.querySelector("video")?.pause(); return; }
  const id = Number(slot.dataset.id);
  if (!show || show.id !== id) show = buildShowcase(member(id));
  show.node.style.setProperty("--t", -(Date.now() - show.start) / 1000 + "s");
  slot.replaceWith(show.node);
  const v = show.node.querySelector("video");
if (v) v.play().catch(e => { if (e.name === "NotAllowedError") { v.muted = true; v.play(); } });
}

function buildShowcase(m) {
  const node = document.createElement("div");
  node.id = "showcase";
  node.dataset.id = m.id;
  node.innerHTML = `<div class="clip">${photo(m, "back")}${photo(m, "front")}<div class="shine"></div></div>
    <video loop autoplay playsinline></video>
    <div class="caption">⭐ ${esc(m.name)} ⭐</div>
    <button class="small sound" data-action="sound" hidden>🔊 Sound</button>`;
  const v = node.querySelector("video"), files = ["mp4", "webm"].map(x => "videos/" + m.id + "." + x);
  let i = 0;
  v.addEventListener("loadeddata", () => { node.classList.add("has-video"); node.querySelector(".sound").hidden = false; });
  v.addEventListener("error", () => { if (++i < files.length) v.src = files[i]; else v.remove(); });
  v.src = files[0];
  return { id: m.id, node, start: Date.now() };
}

function celebrate() {
  const box = document.getElementById("party"), colors = ["#ff3d8b", "#ffd23f", "#2ee6d6", "#8b5cf6", "#ff8a3d"];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement("i");
    c.style.cssText = `left:${Math.random() * 100}vw;background:${colors[i % 5]};animation-delay:${Math.random() * .6}s;animation-duration:${2 + Math.random() * 2}s`;
    box.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

function clearResults() {
  state.games.forEach(g => g.places = ["", "", "", ""]);
}

const actions = {
  sound() { const v = document.querySelector("#showcase video"); if (v) v.muted = !v.muted; },
  captain(id) {
    if (state.teams.length >= 4) return;
    state.teams.push({ captainId: id, name: "Team " + member(id).name, players: [], bonus: 0 });
    state.unsold = state.unsold.filter(x => x !== id);
    state.lot = null;
  },
  removeCaptain(id) {
    if (!confirm("Remove this captain? Their team's players go back to the pool and their game results are cleared.")) return;
    state.teams = state.teams.filter(t => t.captainId !== id);
    state.games.forEach(g => g.places = g.places.map(c => (c === id ? "" : c)));
    state.lot = null;
  },
  lot(id) {
    // if no team can afford the base price (possible for the last player), open at the most any team has
    const most = Math.max(0, ...state.teams.map(t => maxBid(t, id)));
    state.lot = { id, bid: Math.min(basePrice(member(id)), most), team: null, history: [] };
    window.scrollTo(0, 0);
  },
  random() {
    const waiting = pool(), fresh = waiting.filter(m => !state.unsold.includes(m.id));
    const list = fresh.length ? fresh : waiting;   // unsold players come back after everyone else
    if (list.length) actions.lot(list[Math.floor(Math.random() * list.length)].id);
  },
  bidder(cid) {
    const lot = state.lot, next = nextBid(lot);
    if (lot.team === cid || next > maxBid(team(cid), lot.id)) return;
    lot.history.push({ bid: lot.bid, team: lot.team });
    lot.bid = next;
    lot.team = cid;
  },
  undoBid() { Object.assign(state.lot, state.lot.history.pop()); },
  sold() {
    const { id, bid, team: cid } = state.lot;
    const t = team(cid);
    if (!t || bid > maxBid(t, id)) return toast("This team cannot afford that bid");
    t.players.push({ id, price: bid });
    state.unsold = state.unsold.filter(x => x !== id);
    state.lot = null;
    toast(`SOLD! ${member(id).name} goes to ${t.name} for ${money(bid)}`);
    celebrate();
  },
  unsold() { if (!state.unsold.includes(state.lot.id)) state.unsold.push(state.lot.id); state.lot = null; },
  cancelLot() { state.lot = null; },
  unsell(id) {
    const t = soldTo(id);
    t.players = t.players.filter(p => p.id !== id);
  },
  addGame() {
    const id = Math.max(0, ...state.games.map(g => g.id)) + 1;
    state.games.push({ id, name: "New game", places: ["", "", "", ""] });
  },
  deleteGame(id) { if (confirm("Delete this game?")) state.games = state.games.filter(g => g.id !== id); },
  export() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: "application/json" }));
    a.download = "party-league-backup.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  resetAuction() {
    if (!confirm("Clear captains, teams and all game results? Members and photos stay.")) return;
    state.teams = []; state.unsold = []; state.lot = null; clearResults();
  },
  resetAll() { if (confirm("Delete all members, photos, teams and results?")) state = freshState(); }
};

app.addEventListener("click", e => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const raw = btn.dataset.id;
  if (btn.dataset.action === "sound") return actions.sound();   // no page redraw needed
  actions[btn.dataset.action](raw !== undefined && !isNaN(raw) ? Number(raw) : raw);
  save();
  render();
});

/* Shrink photos so all 16 fit in browser storage */
function loadPhoto(file, id) {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const scale = Math.min(1, 640 / Math.max(img.width, img.height)), canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    edit(id, "photo", canvas.toDataURL("image/jpeg", 0.8));
    URL.revokeObjectURL(url);
    save();
    render();
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast("Could not read this photo. Please use JPG or PNG."); };
  img.src = url;
}

app.addEventListener("change", e => {
  const el = e.target, field = el.dataset.field, id = Number(el.dataset.id);
  if (!field) return;
  if (field === "photo") { if (el.files[0]) loadPhoto(el.files[0], id); return; }
  if (field === "import") {
    if (!el.files[0]) return;
    el.files[0].text().then(text => {
      const data = JSON.parse(text);
      if (!data.edits || !data.teams || !data.games || !data.settings) throw new Error("bad file");
      state = data; save(); render(); toast("Backup restored");
    }).catch(() => toast("That is not a valid backup file"));
    return;
  }
  let redraw = false;
  if (field === "name") edit(id, "name", el.value.trim());
  if (field === "age") edit(id, "age", el.value === "" ? "" : Math.max(1, Math.round(+el.value)));
  if (field === "teamName") team(id).name = el.value.trim() || "Team " + member(id).name;
  if (field === "gameName") state.games.find(g => g.id === id).name = el.value.trim() || "Game";
  if (field === "bonus") { team(id).bonus = Math.round(+el.value || 0); redraw = true; }
  if (field === "place") {
    const g = state.games.find(x => x.id === id), cid = el.value ? Number(el.value) : "";
    g.places = g.places.map(c => (c === cid ? "" : c));   // a team can hold only one place
    g.places[+el.dataset.place] = cid; redraw = true;
  }
  if (field === "setting") {
    const key = el.dataset.id;
    if (key === "title") state.settings.title = el.value.trim() || "Party League";
    else if (/^p\d$/.test(key)) state.settings.points[+key[1]] = Math.round(+el.value || 0);
    else if (/^b[A-Z]/.test(key)) state.settings.base[key.slice(1)] = Math.max(0, +el.value || 0);
    else state.settings[key] = Math.max(0, +el.value || 0);
    document.getElementById("title").textContent = state.settings.title;
  }
  save();
  if (redraw) render();
});

window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
render();
/* Background music */
const bgm = document.getElementById("bgm");
let musicOn = true, clicked = false;
bgm.volume = 0.3;   // 0 to 1
document.addEventListener("click", () => { clicked = true; });
setInterval(() => {
  const v = document.querySelector("#showcase video");
  const videoTalking = v && !v.paused && !v.muted;
  if (!clicked || !musicOn || videoTalking) bgm.pause();
  else if (bgm.paused) bgm.play().catch(() => {});
}, 300);
