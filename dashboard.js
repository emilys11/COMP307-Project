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
        date: "2026-04-07",
        start: 9,
        end: 10,
        owner: { name: "Sabrina Carpenter", email: "SC@example.com" },
        members: [
            { name: "Alex Johnson", email: "alex@example.com" },
            { name: "Emily Davis", email: "emily@example.com" }
        ]
    }
];


// INIT 
function init() {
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

    const diff = d.getDate() - day;
    return new Date(d.setDate(diff));
}

// CALENDAR 
function renderCalendar() {
    const cal = document.getElementById("calendar");
    cal.innerHTML = "";

    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekStart = getStartOfWeek(currentDate);

    // EMPTY TOP LEFT
    const empty = document.createElement("div");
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

        cal.appendChild(day);
    }

    //  TIME LABELS
    for (let i = 0; i < 10; i++) {
        const time = document.createElement("div");
        time.className = "time";
        time.innerText = (8 + i) + ":00";

        time.style.gridColumn = 1;
        time.style.gridRow = i + 2;

        cal.appendChild(time);
    }

    // GRID CELLS
    for (let d = 0; d < 7; d++) {
        for (let i = 0; i < 10; i++) {
            const cell = document.createElement("div");
            cell.style.border = "1px solid #eee";

            cell.style.gridColumn = d + 2;
            cell.style.gridRow = i + 2;

            cal.appendChild(cell);
        }
    }

    // EVENTS
    events.forEach(e => {
        const eventDate = new Date(e.date);

        const diffDays = Math.floor(
            (eventDate - weekStart) / (1000 * 60 * 60 * 24)
        );

        if (diffDays < 0 || diffDays > 6) return;

        const el = document.createElement("div");
        el.className = "event";

        el.innerHTML = `${e.title}<br>${e.start}:00`;

        el.style.gridColumn = diffDays + 2;
        el.style.gridRow = (e.start - 8 + 2) + " / " + (e.end - 8 + 2);

        el.onclick = () => openPopup(e);

        cal.appendChild(el);
    });
}

// POPUP
function openPopup(e) {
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
    <button class="mail-btn" onclick="emailUser('${e.owner.email}')">✉️</button>
    <strong>Owner: </strong>
    <span>${e.owner.name}</span>
    `;

    container.appendChild(ownerDiv);

    // MEMBERS
    e.members.forEach(m => {
        const div = document.createElement("div");
        div.className = "person";

        div.innerHTML = `
    <button class="mail-btn" onclick="emailUser('${m.email}')">✉️</button>
    <span>${m.name}</span>
    `;

        container.appendChild(div);
    });

    document.getElementById("popup").classList.remove("hidden");
}

function closePopup() {
    document.getElementById("popup").classList.add("hidden");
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
        date: "Tue, Apr 14",
        time: "10:00 - 11:00",
        requestedAt: "Apr 6 at 14:32"
    },
    {
        title: "Code Review Session",
        name: "Emily Davis",
        email: "emily.d@example.com",
        date: "Wed, Apr 15",
        time: "15:00 - 16:00",
        requestedAt: "Apr 7 at 09:15"
    }
];

function toggleRequests() {
    document.getElementById("requests-list").classList.toggle("hidden");
}

function renderRequests() {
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

function parseRequestTime(timeStr) {
    // "10:00 - 11:00"
    const [startStr, endStr] = timeStr.split(" - ");

    const start = parseInt(startStr.split(":")[0]);
    const end = parseInt(endStr.split(":")[0]);

    return { start, end };
}

function approveRequest(index) {
    const r = requests[index];

    const parsedDate = parseRequestDate(r.date);
    const { start, end } = parseRequestTime(r.time);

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