let currentUser = {
    role: "owner", // change to "user" to test
    name: "Sabrina Carpenter",
    email: "SC@example.com"
};

let currentDate = new Date();


// MOCK EVENTS
const events = [
    {
        title: "Team Meeting",
        date: "2026-04-20",
        start: "9:00",
        end: "9:30",
        owner: {
            name: "Sabrina Carpenter",
            email: "SC@example.com"
        },
        members: [
            { name: "Alex Johnson", email: "alex@example.com" },
            { name: "Emily Davis", email: "emily@example.com" }
        ]
    }
];


// INIT 
function init() {
    loadAvatar();
    updateWeekLabel();
    renderCalendar();

    if (currentUser.role === "owner") {
        renderRequests();
    } else {
        const req = document.querySelector(".requests");
        if (req) req.remove();
    }
}

document.addEventListener("DOMContentLoaded", init);

function getStartOfWeek(date) {
    const d = new Date(date);
    const day = d.getDay(); // 0 = Sunday

    d.setDate(d.getDate() - day);
    d.setHours(0, 0, 0, 0);  // add this
    return d;
}


// NAVBAR
function loadAvatar() {
    const saved = localStorage.getItem("avatarPhoto");
    if (saved) {
        const img = document.getElementById("avatar-img");
        const initials = document.getElementById("avatar-initials");
        img.src = saved;
        img.style.display = "block";
        initials.style.display = "none";
    }
}


// CALENDAR 
function renderCalendar() {
    const cal = document.getElementById("calendar");
    cal.innerHTML = "";

    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekStart = getStartOfWeek(currentDate);

    // EMPTY TOP LEFT
    const empty = document.createElement("div");
    empty.style.position = "sticky";
    empty.style.top = "0";
    empty.style.borderBottom = "1px solid #eee";
    empty.style.background = "white";
    empty.style.gridColumn = "1";
    empty.style.gridRow = "1";
    cal.appendChild(empty);

    // DAY HEADERS
    for (let d = 0; d < 7; d++) {
        const day = document.createElement("div");
        day.className = "day-header";

        const date = new Date(weekStart);
        date.setDate(weekStart.getDate() + d);

        day.innerText = `${days[d]} ${date.getDate()}`;
        day.style.gridColumn = d + 2;
        day.style.gridRow = 1;

        day.style.position = "sticky";
        day.style.top = "0";
        day.style.zIndex = "3";
        day.style.background = "#fafafa"

        cal.appendChild(day);
    }


    //  TIME LABELS
    const START_HOUR = 8;
    const END_HOUR = 20;
    const TOTAL_HOURS = END_HOUR - START_HOUR;

    for (let i = 0; i < TOTAL_HOURS; i++) {
        const time = document.createElement("div");
        time.className = "time";
        time.innerText = (START_HOUR + i) + ":00";

        time.style.gridColumn = 1;
        time.style.gridRow = i + 2;

        cal.appendChild(time);
    }

    // GRID CELLS
    for (let d = 0; d < 7; d++) {
        for (let i = 0; i < TOTAL_HOURS; i++) {
            const cell = document.createElement("div");
            cell.className = "cell";

            cell.dataset.col = d;
            cell.dataset.row = i;

            cell.style.gridColumn = d + 2;
            cell.style.gridRow = i + 2;

            cal.appendChild(cell);
        }
    }


    // MINUTE HELPER
    function getMinutes(timeStr) {
        const [h, m] = timeStr.split(":").map(Number);
        return h * 60 + m;
    }


    // EVENTS
    events.forEach(e => {
        const eventDate = new Date(e.date + "T00:00:00");

        const diffDays = Math.floor(
            (eventDate - weekStart) / (1000 * 60 * 60 * 24)
        );

        if (diffDays < 0 || diffDays > 6) return;

        const startMin = getMinutes(e.start);
        const endMin = getMinutes(e.end);

        const startHourIndex = Math.floor((startMin / 60) - START_HOUR);
        const durationMin = endMin - startMin;
        const isTooShort = durationMin <= 30;

        // Find the correct cell (hour block)
        const cell = document.querySelector(
            `.cell[data-col="${diffDays}"][data-row="${startHourIndex}"]`
        );

        if (!cell) return;

        const el = document.createElement("div");
        el.className = "event";

        el.innerHTML = `<div style="overflow:hidden; white-space:nowrap; text-overflow:ellipsis;">
        ${e.title}</div>${isTooShort ? "" : `<span style="font-size:11px">${e.start} - ${e.end}</span>`}`;

        const CELL_HEIGHT = 60;
        const minutesIntoHour = startMin % 60;
        const topPx = (minutesIntoHour / 60) * CELL_HEIGHT;
        const heightPx = (durationMin / 60) * CELL_HEIGHT;

        el.style.position = "absolute";
        el.style.top = topPx + "px";
        el.style.height = (heightPx - 2) + "px";
        el.style.left = "0px";
        el.style.right = "0px";
        el.style.zIndex = 2;

        el.onclick = () => openPopup(e);

        cell.appendChild(el);
    });
}


let currentEvent = null;


// POPUP
function openPopup(e) {
    currentEvent = e;

    document.querySelector(".calendar-container").style.overflowY = "hidden";

    document.getElementById("popup-title").innerText = e.title;
    document.getElementById("popup-time").innerText = `${e.start}:00 - ${e.end}:00`;

    // OWNER ACTIONS VISIBILITY
    if (currentUser.role !== "owner") {
        document.getElementById("owner-actions").style.display = "none";
    } else {
        document.getElementById("owner-actions").style.display = "flex";
    }

    // RENDER PEOPLE
    const container = document.getElementById("popup-people");
    container.innerHTML = "";

    // OWNER
    const ownerDiv = document.createElement("div");
    ownerDiv.className = "person";

    ownerDiv.innerHTML = `
    <button class="mail-btn" onclick="emailUser('${e.owner.email}')">
        <img src="assets/mail.svg" class="popupImg">
    </button>
    <strong>Owner: </strong>
    <span>${e.owner.name}</span>
    `;

    container.appendChild(ownerDiv);

    // MEMBERS
    e.members.forEach(m => {
        const div = document.createElement("div");
        div.className = "person";

        div.innerHTML = `
    <button class="mail-btn" onclick="emailUser('${m.email}')">
        <img src="assets/mail.svg" class="popupImg">
    </button>
    <span>${m.name}</span>
    `;

        container.appendChild(div);
    });

    const calContainer = document.querySelector(".calendar-container");
    const rect = calContainer.getBoundingClientRect();
    const popup = document.getElementById("popup");
    popup.style.left = (rect.left + rect.width / 2) + "px";
    popup.style.top = (rect.top + rect.height / 2) + "px";
    popup.style.transform = "translate(-50%, -50%)";

    document.getElementById("popup").classList.remove("hidden");
}

function closePopup() {
    document.querySelector(".calendar-container").style.overflowY = "scroll";

    document.getElementById("popup").classList.add("hidden");
}


//CALENDAR EXPORTS
function exportToGoogle() {
    const e = currentEvent;
    if (!e) return;

    const [startH, startM] = e.start.split(":").map(Number);
    const [endH, endM] = e.end.split(":").map(Number);
    const date = e.date.replace(/-/g, "");

    const startTime = `${date}T${String(startH).padStart(2, "0")}${String(startM).padStart(2, "0")}00`;
    const endTime = `${date}T${String(endH).padStart(2, "0")}${String(endM).padStart(2, "0")}00`;

    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE`
        + `&text=${encodeURIComponent(e.title)}`
        + `&dates=${startTime}/${endTime}`
        + `&details=${encodeURIComponent("Exported from MeetMe McGill")}`;

    window.open(url, "_blank");
}

function exportToOutlook() {
    const e = currentEvent;
    if (!e) return;

    const [startH, startM] = e.start.split(":").map(Number);
    const [endH, endM] = e.end.split(":").map(Number);

    const startTime = `${e.date}T${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}:00`;
    const endTime = `${e.date}T${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}:00`;

    const url = `https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(e.title)}`
        + `&startdt=${encodeURIComponent(startTime)}`
        + `&enddt=${encodeURIComponent(endTime)}`
        + `&body=${encodeURIComponent("Exported from MeetMe McGill")}`;

    window.open(url, "_blank");
}


// WEEK NAV 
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


// MOCK REQUESTS 
const requests = [
    {
        title: "Strategy Discussion",
        name: "Alex Johnson",
        email: "alex.j@example.com",
        date: "Tue, Apr 21",
        time: "9:30 - 11:30",
        requestedAt: "Apr 6 at 14:32"
    },
    {
        title: "Code Review Session",
        name: "Emily Davis",
        email: "emily.d@example.com",
        date: "Wed, Apr 22",
        time: "15:00 - 16:00",
        requestedAt: "Apr 7 at 09:15"
    }
];

function toggleRequests() {
    document.getElementById("requests-list").classList.toggle("hidden");
}

function renderRequests() {
    const requestsBar = document.querySelector(".requests");
    if (requests.length === 0) {
        requestsBar.style.display = "none";
        return;
    }
    requestsBar.style.display = "block";

    const container = document.getElementById("requests-list");
    container.innerHTML = "";

    requests.forEach((r, index) => {
        const div = document.createElement("div");
        div.className = "request-card";

        div.innerHTML = `
      <div class="request-left">
        <h4>${r.title}</h4>
        <p class="name">${r.name}</p>
        <p class="email">${r.email}</p>
        <p>${r.date} • ${r.time}</p>
        <p class="requested">Requested ${r.requestedAt}</p>
      </div>

      <div class="request-actions">
        <button class="approve" onclick="approveRequest(${index})">✓ Approve</button>
        <button class="reject" onclick="rejectRequest(${index})">✕ Reject</button>
      </div>
    `;

        container.appendChild(div);
    });

    document.getElementById("req-count").innerText = requests.length;
}

function parseRequestDate(dateStr) {
    // "Tue, Apr 14" → ["Tue", "Apr 14"]
    const parts = dateStr.split(", ")[1]; // "Apr 14"

    const [monthStr, day] = parts.split(" ");

    const months = {
        Jan: 0, Feb: 1, Mar: 2, Apr: 3,
        May: 4, Jun: 5, Jul: 6, Aug: 7,
        Sep: 8, Oct: 9, Nov: 10, Dec: 11
    };

    const year = new Date().getFullYear();

    const date = new Date(year, months[monthStr], parseInt(day));

    // Convert to YYYY-MM-DD
    return date.toISOString().split("T")[0];
}


function approveRequest(index) {
    const r = requests[index];

    const [start, end] = r.time.split(" - ");
    const parsedDate = parseRequestDate(r.date);

    events.push({
        title: r.title,
        date: parsedDate,
        start: start,
        end: end,

        owner: {
            name: currentUser.name,
            email: currentUser.email
        },
        members: [
            {
                name: r.name,
                email: r.email
            }
        ]
    });

    requests.splice(index, 1);

    renderRequests();
    renderCalendar();
}

function rejectRequest(index) {
    alert("Rejected " + requests[index].title);
    requests.splice(index, 1);
    renderRequests();
}


// DROPDOWN
function toggleDropdown() {
    document.getElementById("dropdown").classList.toggle("hidden");
}

function logout() {
    alert("Logging out...");
}