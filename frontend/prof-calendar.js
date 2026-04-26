// GET ownerId from URL
const params = new URLSearchParams(window.location.search);
const ownerId = params.get("ownerId");

let requests = [];
let slots = [];

function loadSlots() {
  fetch(`/profs/${ownerId}/slots`)
    .then(res => res.json())
    .then(data => {
      console.log("REAL slots:", data);

      slots = data.map(slot => ({
        date: slot.date.split("T")[0],
        start: parseInt(slot.start_time.split(":")[0]),
        end: parseInt(slot.end_time.split(":")[0]),
        status: slot.status,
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
function init() {
  document.getElementById("profName").innerText = "Professor Calendar";
  loadSlots();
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

  for (let i = 0; i < 10; i++) {
    const time = document.createElement("div");
    time.className = "time";
    time.innerText = (8 + i) + ":00";

    time.style.gridColumn = 1;
    time.style.gridRow = i + 2;

    cal.appendChild(time);
  }

  for (let d = 0; d < 7; d++) {
    for (let i = 0; i < 10; i++) {
      const cell = document.createElement("div");
      cell.style.border = "1px solid #eee";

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

    const el = document.createElement("div");
    el.className = "event";

    el.innerText = `${slot.start}:00`;

    el.style.background =
      slot.status === "available" ? "#3b82f6" : "#ef4444";

el.onclick = () => {
  if (slot.status !== "available") return;

  fetch(`/slots/${slot.id}/request`, {
    credentials:"include",
    method: "POST"
  })
  .then(res => res.json())
  .then(() => {
    alert("Request sent!");
    loadSlots(); // refresh
  });
};

    el.style.gridColumn = diffDays + 2;
    el.style.gridRow = (slot.start - 8 + 2) + " / " + (slot.end - 8 + 2);

    cal.appendChild(el);
  });
}
