// Emily Smelyansky, Gabriella Tartaglia
// GET ownerId from URL
const params = new URLSearchParams(window.location.search);
const ownerId = params.get("ownerId");

let slots = [];

let currentUser = null;

async function loadCurrentUser() {
  const res = await fetch("/currentuser", {
    credentials: "include"
  });

  if (res.status !== 200) {
    sessionStorage.setItem("redirectToBooking", window.location.href);
    window.location.href = "index.html";
    return false;
  }

  const user = await res.json();

  currentUser = user;

  const emaildot = user.email.split("@")[0];
  const splits = emaildot.split(".");
  const initials = splits.length >= 2
    ? (splits[0][0] + splits[1][0]).toUpperCase()
    : emaildot[0].toUpperCase();

  document.getElementById("avatar-initials").innerText = initials;

  return true;
}

function toMin(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function loadSlots() {
  fetch(`/profs/${ownerId}/slots`, { credentials: "include" })
    .then(res => res.json())
    .then(data => {
      console.log("slots from server:", data);
      console.log("REAL slots:", data);

      slots = data.map(slot => ({
        date: slot.date.split("T")[0],
        title: slot.title,
        startMin: toMin(slot.start_time),
        endMin: toMin(slot.end_time),
        isAvailable: slot.is_available,
        id: slot.id
      }));

      renderCalendar();
    })
    .catch(err => {
      console.error("Error loading slots:", err);
    });
}

let currentDate = new Date();

// INIT
async function init() {
  const loggedIn = await loadCurrentUser();
  if (!loggedIn) return;

  updateWeekLabel();
  loadSlots();

  document.getElementById("profName").innerText = "Available Booking Slots";
}

document.addEventListener("DOMContentLoaded", init);

// HELPER
function getStartOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day;
  const result = new Date(d.setDate(diff));
  result.setHours(0, 0, 0, 0);
  return result;
}

// RENDER CALENDAR
function renderCalendar() {
  const cal = document.getElementById("calendar");
  cal.innerHTML = "";

  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekStart = getStartOfWeek(currentDate);

  const START_HOUR = 8;
  const TOTAL_HOURS = 12;
  const CELL_HEIGHT = 60;

  cal.appendChild(document.createElement("div"));

  for (let d = 0; d < 7; d++) {
    const day = document.createElement("div");
    day.className = "day-header";

    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + d);

    day.innerText = `${days[d]} ${date.getDate()}`;
    day.style.gridColumn = d + 2;
    day.style.gridRow = 1;

    cal.appendChild(day);
  }

  for (let i = 0; i < TOTAL_HOURS; i++) {
    const time = document.createElement("div");
    time.className = "time";
    time.innerText = (START_HOUR + i) + ":00";

    time.style.gridColumn = 1;
    time.style.gridRow = i + 2;

    cal.appendChild(time);
  }

  for (let d = 0; d < 7; d++) {
    for (let i = 0; i < TOTAL_HOURS; i++) {
      const cell = document.createElement("div");
      cell.style.border = "1px solid #eee";
      cell.style.position = "relative";
      cell.dataset.col = d;
      cell.dataset.row = i;

      cell.style.gridColumn = d + 2;
      cell.style.gridRow = i + 2;

      cal.appendChild(cell);
    }
  }

  slots.forEach(slot => {
    const [year, month, day] = slot.date.split("-");
    const eventDate = new Date(year, month - 1, day);

    const diffDays = Math.floor(
      (eventDate - weekStart) / (1000 * 60 * 60 * 24)
    );

    if (diffDays < 0 || diffDays > 6) return;

    const rowIdx = Math.floor(slot.startMin / 60) - START_HOUR;
    if (rowIdx < 0 || rowIdx >= TOTAL_HOURS) return;

    const cell = cal.querySelector(`[data-col="${diffDays}"][data-row="${rowIdx}"]`);
    if (!cell) return;

    const durationMin = slot.endMin - slot.startMin;
    const topPx = ((slot.startMin % 60) / 60) * CELL_HEIGHT;
    const heightPx = (durationMin / 60) * CELL_HEIGHT;

    const startLabel = `${Math.floor(slot.startMin / 60)}:${String(slot.startMin % 60).padStart(2, "0")}`;
    const endLabel = `${Math.floor(slot.endMin / 60)}:${String(slot.endMin % 60).padStart(2, "0")}`;

    const el = document.createElement("div");
    el.className = "event";

    el.innerHTML = `
    <div style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">${slot.title}</div>
    ${slot.type === 2 ? `<span style="font-size:10px">👥 ${slot.voteCount || 0} votes</span>` : ""}
    ${durationMin > 30 ? `<span style="font-size:11px">${startLabel} - ${endLabel}</span>` : ""}
    `;

    el.style.background = slot.isAvailable ? "#3b82f6" : "#ef4444";
    el.style.position = "absolute";
    el.style.top = topPx + "px";
    el.style.height = (heightPx - 2) + "px";
    el.style.left = "0px";
    el.style.right = "0px";
    el.style.zIndex = 2;
    el.style.cursor = slot.isAvailable ? "pointer" : "default";

    el.onclick = () => {
      if (!slot.isAvailable) return;

      if (slot.type === 2) {
        if (!confirm(`Vote for "${slot.title}" on ${slot.date} at ${startLabel}?`)) return;

        fetch(`/slots/${slot.id}/vote`, {
          credentials: "include",
          method: "POST"
        })
          .then(res => res.json())
          .then(data => {
            if (data.error) {
              alert(data.error);
            } else {
              alert("Vote recorded!");
              loadSlots();
            }
          });
        return;
      }

      if (!confirm(`Send request for "${slot.title}"?`)) return;
      fetch(`/slots/${slot.id}/request`, { credentials: "include", method: "POST" })
        .then(res => res.json())
        .then(data => {
          if (data.error) alert(data.error);
          else { alert("Request sent!"); loadSlots(); }
        });
    };

    cell.appendChild(el);
  });
}

function openRequestForm() {
  document.getElementById("request-popup").style.display = "block";
}

function closeRequestForm() {
  document.getElementById("request-popup").style.display = "none";
}

async function submitRequest() {
  const title = document.getElementById("req-title").value;
  const date = document.getElementById("req-date").value;
  const start = document.getElementById("req-start").value;
  const end = document.getElementById("req-end").value;

  if (!title || !date || !start || !end) {
    alert("Please fill all fields");
    return;
  }

  const res = await fetch("/api/requests/create", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title,
      date,
      start,
      end,
      type: 1,
      ownerId
    })
  });

  const data = await res.json();

  if (!res.ok) {
    alert(data.error || "Request failed");
    return;
  }

  alert("Request submitted!");
  closeRequestForm();
}


function nextWeek() {
  currentDate.setDate(currentDate.getDate() + 7);
  updateWeekLabel();
  renderCalendar();
}

function prevWeek() {
  currentDate.setDate(currentDate.getDate() - 7);
  updateWeekLabel();
  renderCalendar();
}

function updateWeekLabel() {
  const start = getStartOfWeek(currentDate);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  document.getElementById("week-label").innerText =
    `${start.toDateString()} - ${end.toDateString()}`;
}

function toggleDropdown() {
  document.getElementById("dropdown").classList.toggle("hidden");
}

async function logout() {
  await fetch("/logout", {
    method: "POST",
    credentials: "include"
  });

  window.location.href = "index.html";
}