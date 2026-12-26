/* Page templates */
const CATS = ["Kids", "Adults", "Seniors", "Age not set"];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const initial = (m, size) => `<span class="photo ${size}">${esc((m.name.trim()[0] || "?").toUpperCase())}</span>`;

/* Photo uploaded in the site, else photos/<number>.jpg/.jpeg/.png/.webp, else first letter */
function photo(m, size = "") {
  return `<img class="photo ${size}" data-id="${m.id}" data-size="${size}" alt="${esc(m.name)}"
    src="${m.photo ? esc(m.photo) : "photos/" + m.id + ".jpg"}" onerror="nextPhoto(this)">`;
}
function nextPhoto(img) {
  const exts = ["jpeg", "png", "webp"], i = +(img.dataset.try || 0), id = +img.dataset.id;
  if (i < exts.length) { img.dataset.try = i + 1; img.src = "photos/" + id + "." + exts[i]; }
  else img.outerHTML = initial(member(id), img.dataset.size);
}

function memberCard(m, extra = "") {
  const t = soldTo(m.id);
  return `<div class="card member">${photo(m)}
    <div class="name">${esc(m.name)}</div>
    <div class="muted">${m.age === "" ? "Age not set" : "Age " + esc(m.age)}</div>
    <span class="tag">${category(m)}</span>
    ${isCaptain(m.id) ? '<span class="tag captain">Captain</span>' : ""}
    ${t ? `<span class="tag">${esc(t.name)}</span>` : ""}${extra}</div>`;
}

function teamCard(t, editable) {
  const c = member(t.captainId);
  return `<div class="card team team${state.teams.indexOf(t)}">
    <div class="row">${photo(c, "sm")}<div class="grow">
      ${editable ? `<input data-field="teamName" data-id="${t.captainId}" value="${esc(t.name)}" aria-label="Team name">` : `<h3>${esc(t.name)}</h3>`}
      <div class="muted">Captain: ${esc(c.name)}</div></div></div>
    <div class="muted">💰 ${money(left(t))} left · ${t.players.length} players</div>
    ${t.players.map(p => `<div class="row">${photo(member(p.id), "sm")}<span class="grow">${esc(member(p.id).name)}</span><b>${money(p.price)}</b>
      ${editable ? `<button class="small danger" data-action="unsell" data-id="${p.id}">Undo</button>` : ""}</div>`).join("")}
  </div>`;
}

function pointsTable() {
  const rows = standings();
  if (!rows.length) return `<div class="card muted">Choose captains on the Auction page to create teams.</div>`;
  return `<div class="table-wrap"><table><tr><th>Rank</th><th class="left">Team</th><th>Played</th><th>1st</th><th>2nd</th><th>3rd</th><th>4th</th><th>Bonus</th><th>Points</th></tr>
    ${rows.map((r, i) => `<tr class="${i === 0 && r.total > 0 ? "lead" : ""}"><td>${i + 1}</td><td class="left">${esc(r.team.name)}</td><td>${r.played}</td>
      ${r.pos.map(n => `<td>${n}</td>`).join("")}<td>${r.team.bonus || 0}</td><td><b>${r.total}</b></td></tr>`).join("")}</table></div>`;
}

const views = {
  dashboard() {
    const done = state.games.filter(g => g.places.some(Boolean)).length;
    const top = standings()[0];
    const sold = state.teams.reduce((s, t) => s + t.players.length, 0);
    return `<section class="hero">
      <div class="intro"><div class="ball">🪩</div><div class="t1">Welcome to</div><div class="t2">${esc(state.settings.title)}</div>
        <div class="t3">🔨 Auction · 🎲 Games · 🏆 Glory</div></div>
      </section>
    <div class="stats">
      <div class="card stat"><b>${MEMBERS.length}</b>Members</div>
      <div class="card stat"><b>${state.teams.length}/4</b>Captains chosen</div>
      <div class="card stat"><b>${sold}/${MEMBERS.length - 4}</b>Players sold</div>
      <div class="card stat"><b>${done}/${state.games.length}</b>Games played</div>
      <div class="card stat"><b>${top && top.total > 0 ? esc(top.team.name) : "–"}</b>Leading team</div></div>
        <h2>Auction teams</h2>${state.teams.length ? `<div class="grid wide">${state.teams.map(t => teamCard(t)).join("")}</div>` : `<div class="card muted">No teams yet. <a href="#auction" style="color:#ffc53d">Start the auction</a>.</div>`}
    <h2>Games</h2><div class="grid wide">${state.games.map(g => `<div class="card"><h3>${esc(g.name)}</h3>
      <div class="muted">${g.places[0] && team(g.places[0]) ? "🏆 Winner: " + esc(team(g.places[0]).name) : "Not played yet"}</div></div>`).join("")}</div>
    <h2>Points table</h2>${pointsTable()}`;
  },

  members() {
    return `<h2>Members: add name, age and photo</h2>
    <p class="muted">Kids: ${state.settings.kidMax} and below · Seniors: ${state.settings.seniorMin} and above · Adults: in between.</p><br>
    <div class="grid wide">${allMembers().map(m => `<div class="card member">${photo(m)}
      <label>Name<input data-field="name" data-id="${m.id}" value="${esc(m.name)}"></label>
      <label>Age<input data-field="age" data-id="${m.id}" type="number" min="1" max="120" value="${esc(m.age)}"></label>
      <div class="btns" style="justify-content:center"><label class="file">📷 Upload photo<input type="file" accept="image/*" data-field="photo" data-id="${m.id}"></label></div></div>`).join("")}</div>`;
  },

  auction() {
    const need = 4 - state.teams.length;
    if (need > 0) {
      return `<h2>Step 1: choose 4 captains (${need} more)</h2><div class="grid">${allMembers().map(m =>
        memberCard(m, `<div class="btns" style="justify-content:center">${isCaptain(m.id)
          ? `<button class="small danger" data-action="removeCaptain" data-id="${m.id}">Remove</button>`
          : `<button class="small primary" data-action="captain" data-id="${m.id}">Make captain</button>`}</div>`)).join("")}</div>`;
    }
    const lot = state.lot, waiting = pool();
    let stage = `<div class="card muted">${waiting.length ? "Press Random pick to bring the next player on stage." : "🎊 Auction complete! All players are in teams."}</div>`;
    if (lot) {
      const m = member(lot.id), lead = lot.team !== null && team(lot.team), next = nextBid(lot);
      stage = `<div class="card lot"><div id="showcase" data-id="${m.id}"></div><div>
        <h3 class="lotname">${esc(m.name)} <span class="tag">${category(m)}</span></h3>
        <div class="muted">Base price ${money(basePrice(m))}</div>
        <div class="big">${money(lot.bid)}</div>
        <div>${lead ? "Highest bid: <b>" + esc(lead.name) + "</b> · next bid " + money(next) : "No bids yet. Tap a team to open at " + money(next)}</div>
        <label>Tap the team that is bidding (price goes up by itself)</label>
        <div class="paddles">${state.teams.map((t, i) => `<button class="paddle team${i} ${lot.team === t.captainId ? "leading" : ""}" data-action="bidder" data-id="${t.captainId}"
          ${lot.team === t.captainId || maxBid(t, lot.id) < next ? "disabled" : ""}>${esc(t.name)}<small>max ${money(Math.max(0, maxBid(t, lot.id)))}</small></button>`).join("")}</div>
        <div class="btns"><button class="primary" data-action="sold" ${lead ? "" : "disabled"}>🔨 SOLD</button>
          <button data-action="undoBid" ${lot.history.length ? "" : "disabled"}>↩ Undo bid</button>
          <button data-action="unsold">Unsold</button><button data-action="cancelLot">Cancel</button></div></div></div>`;
    }
    return `<h2>Live auction</h2>
    ${!lot && waiting.length ? '<div class="btns pickbar"><button class="primary pick" data-action="random">🎲 Random pick</button></div>' : ""}${stage}
    <h2>Auction pool (${waiting.length} left)</h2><div class="grid wide">${CATS.map(cat => {
      const list = waiting.filter(m => category(m) === cat);
      if (cat === "Age not set" && !list.length) return "";
      return `<div class="card"><h3>${{ Kids: "🧒", Adults: "🧑", Seniors: "🧓" }[cat] || "❔"} ${cat} (${list.length}) <span class="tag">base ${money(state.settings.base[cat] ?? state.settings.base.Adults)}</span></h3>${list.map(m => `<div class="row">${photo(m, "sm")}
        <span class="grow">${esc(m.name)} <span class="muted">${esc(m.age)}</span>${state.unsold.includes(m.id) ? ' <span class="tag">unsold</span>' : ""}</span>
        <button class="small" data-action="lot" data-id="${m.id}">Auction</button></div>`).join("") || '<div class="muted">Empty</div>'}</div>`;
    }).join("")}</div>
    <h2>Teams</h2><div class="grid wide">${state.teams.map(t => `<div>${teamCard(t, true)}
      <div class="btns"><button class="small danger" data-action="removeCaptain" data-id="${t.captainId}">Change captain</button></div></div>`).join("")}</div>`;
  },

  games() {
    const places = ["1st", "2nd", "3rd", "4th"];
    return `<h2>Games and results</h2>
    ${state.teams.length < 4 ? '<div class="card muted">Choose all 4 captains on the Auction page before entering results.</div><br>' : ""}
    <div class="grid wide">${state.games.map(g => `<div class="card">
      <label>Game name<input data-field="gameName" data-id="${g.id}" value="${esc(g.name)}"></label>
      ${places.map((p, i) => `<label>${p} place (${state.settings.points[i]} pts)<select data-field="place" data-id="${g.id}" data-place="${i}">
        <option value="">– choose team –</option>${state.teams.map(t => `<option value="${t.captainId}" ${g.places[i] === t.captainId ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>`).join("")}
      <div class="btns"><button class="small danger" data-action="deleteGame" data-id="${g.id}">Delete game</button></div></div>`).join("")}</div>
    <div class="btns"><button class="primary" data-action="addGame">+ Add game</button></div>`;
  },

  points() {
    return `<h2>Points table</h2>${pointsTable()}
    <h2>Bonus or penalty points</h2><div class="grid wide">${state.teams.map(t => `<div class="card"><label>${esc(t.name)} (use a minus sign for penalty)
      <input type="number" data-field="bonus" data-id="${t.captainId}" value="${t.bonus || 0}"></label></div>`).join("")}</div>`;
  },

  settings() {
    const s = state.settings;
    const num = (label, key, value) => `<label>${label}<input type="number" step="0.5" data-field="setting" data-id="${key}" value="${value}"></label>`;
    return `<h2>Settings</h2><div class="grid wide">
      <div class="card"><label>Party title<input data-field="setting" data-id="title" value="${esc(s.title)}"></label>
        ${num("Wallet per team (lakhs)", "budget", s.budget)}${["Kids", "Adults", "Seniors"].map(c => num(c + " base price (lakhs)", "b" + c, s.base[c])).join("")}</div>
      <div class="card">${num("Kids: maximum age", "kidMax", s.kidMax)}${num("Seniors: minimum age", "seniorMin", s.seniorMin)}
        ${["1st", "2nd", "3rd", "4th"].map((p, i) => num("Points for " + p + " place", "p" + i, s.points[i])).join("")}</div>
      <div class="card"><h3>Backup</h3><p class="muted">Download a backup after adding photos and after the auction.</p>
        <div class="btns"><button class="primary" data-action="export">Download backup</button>
          <label class="file">Restore backup<input type="file" accept=".json" data-field="import"></label></div>
        <h3 style="margin-top:20px">Reset</h3><div class="btns"><button data-action="resetAuction">Reset auction and results</button>
          <button class="danger" data-action="resetAll">Delete everything</button></div></div></div>`;
  }
};
