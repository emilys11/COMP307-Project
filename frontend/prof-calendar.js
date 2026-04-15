// GET ownerId from URL
const params = new URLSearchParams(window.location.search);
const ownerId = params.get("ownerId");

let requests = [];

// MOCK DATA (later will come from DB)
const slots = [
  { date: "2026-04-13", start: 9, end: 10, status: "available" },
  { date: "2026-04-14", start: 11, end: 12, status: "booked" },
  { date: "2026-04-15", start: 14, end: 15, status: "available" }
];

const owners = [
  { id: "1", name: "Joseph Vybihal" },
  { id: "2", name: "Giulia Alberini" },
  { id: "3", name: "Mona Elsaadawy" }
];

const currentOwner = owners.find(o => o.id === ownerId);

let currentDate = new Date();

// INIT
function init() {
  renderCalendar();
  if (currentOwner) {
    document.getElementById("profName").innerText = currentOwner.name + "'s Calendar";
}
}

document.addEventListener("DOMContentLoaded", init);

// HELPER
function getStartOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day;
  return new Date(d.setDate(diff));
}

// RENDER CALENDAR
function renderCalendar() {
  const cal = document.getElementById("calendar");
  cal.innerHTML = "";

  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekStart = getStartOfWeek(currentDate);

  // empty corner
  cal.appendChild(document.createElement("div"));

  // day headers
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

  // time labels
  for (let i = 0; i < 10; i++) {
    const time = document.createElement("div");
    time.className = "time";
    time.innerText = (8 + i) + ":00";

    time.style.gridColumn = 1;
    time.style.gridRow = i + 2;

    cal.appendChild(time);
  }

  // grid cells
  for (let d = 0; d < 7; d++) {
    for (let i = 0; i < 10; i++) {
      const cell = document.createElement("div");
      cell.style.border = "1px solid #eee";

      cell.style.gridColumn = d + 2;
      cell.style.gridRow = i + 2;

      cal.appendChild(cell);
    }
  }

  // ADD SLOTS
  slots.forEach(slot => {
    const eventDate = new Date(slot.date);

    const diffDays = Math.floor(
      (eventDate - weekStart) / (1000 * 60 * 60 * 24)
    );

    if (diffDays < 0 || diffDays > 6) return;

    const el = document.createElement("div");
    el.className = "event";

    el.innerText = `${slot.start}:00`;

    // COLOR BASED ON STATUS
    const isRequested = requests.some(
        r => r.date === slot.date && r.start === slot.start
        );

        if (isRequested) {
        el.style.background = "#969da0"; // already requested
        el.innerText = `${slot.start}:00 (Requested)`;
        } else if (slot.status === "available") {
        el.style.background = "#3b82f6"; // available
        } else {
        el.style.background = "#ef4444"; // booked (unavailable)
        }

    el.style.gridColumn = diffDays + 2;
    el.style.gridRow = (slot.start - 8 + 2) + " / " + (slot.end - 8 + 2);

el.onclick = () => {
  const isRequested = requests.some(
    r => r.date === slot.date && r.start === slot.start
  );

  if (isRequested) {
    // cancel request
    requests = requests.filter(
      r => !(r.date === slot.date && r.start === slot.start)
    );
  } else if (slot.status === "available") {
    // create request
    requests.push({
      date: slot.date,
      start: slot.start
    });
  }

  renderCalendar();
};

    cal.appendChild(el);
  });
}