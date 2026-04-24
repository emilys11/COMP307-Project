/*let currentUser = {
    role: "owner", // change to "user" to test
    name: "Sabrina Carpenter",
    email: "SC@example.com",
    id: "260000000"
};*/

/*let currentUser = {
    role: "user", // change to "user" to test
    name: "Alex Johnson",
    email: "alex@example.com",
    id: "260000001"
};*/

let currentUser = null;

async function loadCurrentUser() {
    const userId = localStorage.getItem("userId");
    console.log("userId from localStorage:", userId);

    if (!userId) {
        window.location.href = "index.html"; // redirect to login if not logged in
        return;
    }

    try {
        const response = await fetch(`/me/${userId}`);
        console.log("response status:", response.status);
        const data = await response.json();
        console.log("user data:", data);
        
        currentUser = {
            id: data.id,
            email: data.email,
            role: data.type  // "owner" or "user" from your database
        };
    } catch (err) {
        console.error("Failed to load user:", err);
        window.location.href = "index.html";
    }
}

let currentDate = new Date();
let events = [];

// MOCK EVENTS
/*const events = [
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
];*/


// INIT 
async function init() {
    await loadCurrentUser();
    if (!currentUser) return;

    loadAvatar();
    updateWeekLabel();
    loadEvents();

    if (currentUser.role === "owner") {
        renderRequests();
        document.getElementById("create-slot-btn").style.display = "inline-block";
    } else {
        const req = document.querySelector(".requests");
        if (req) req.remove();
    }
}

/*function init() {
    loadAvatar();
    updateWeekLabel();
    loadEvents();
    

if (currentUser.role === "owner") {
    renderRequests();
    document.getElementById("create-slot-btn").style.display = "inline-block";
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
    d.setHours(0, 0, 0, 0);
    return d;
}*/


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

// LOAD EVENTS FROM BACKEND
async function loadEvents() {
    try {
        const endpoint = currentUser.role === "owner"
            ? `/api/bookings/owner/${currentUser.id}`
            : `/api/bookings/user/${currentUser.id}`;

        const response = await fetch(endpoint);
        const data = await response.json();

        events = data.map(b => ({
            title: b.title,
            date: b.date.split("T")[0],
            start: b.start_time.substring(0, 5),
            end: b.end_time.substring(0, 5),
            isAvailable: b.is_available, // only relevant for owner slots
            owner: { name: b.owner_name || "", email: b.owner_email || "" },
            members: b.members || []
        }));

    } catch (err) {
        console.error("Failed to load events, using mock data:", err);
        // fallback mock data while backend is not done
        events = [
            {
                title: "Team Meeting",
                date: "2026-04-20",
                start: "9:00",
                end: "9:30",
                type: 2,
                owner: { name: "Sabrina Carpenter", email: "SC@example.com" },
                members: [
                    { name: "Alex Johnson", email: "alex@example.com" },
                    { name: "Emily Smelyansky", email: "emily.smelyansky@mail.mcgill.ca" }
                ]
            }
        ];
    } finally {
        renderCalendar(); // always render 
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
    const visibleEvents = currentUser.role === "owner"
        ? events
        : events.filter(e =>
            e.members && e.members.some(m => m.email === currentUser.email)
        );

    visibleEvents.forEach(e => {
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

        el.onclick = () => openBookingPopup(e);

        cell.appendChild(el);
    });
}


let currentEvent = null;


// POPUP
function openBookingPopup(e) {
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


function deleteBooking() {
    const e = currentEvent;
    if (!e) return;

    const isOwner = currentUser.role === "owner";

    const index = events.findIndex(ev =>
        ev.title === e.title &&
        ev.date === e.date &&
        ev.start === e.start
    );
    console.log("index found:", index, "events array:", events, "current event:", e);

    if (isOwner) {
        if (!confirm(`Delete "${e.title}"? Any users who reserved this slot will be notified.`)) return;

        if (e.members && e.members.length > 0) {
            e.members.forEach(m => {
                const subject = encodeURIComponent(`Booking Cancelled: ${e.title}`);
                const body = encodeURIComponent(
                    `Hi ${m.name},\n\nYour booking "${e.title}" on ${e.date} from ${e.start} to ${e.end} has been cancelled by the owner.\n\nPlease visit MeetMe McGill to book a new slot.\n\nMeetMe McGill`
                );
                window.open(`mailto:${m.email}?subject=${subject}&body=${body}`);
            });
        }

        if (index > -1) events.splice(index, 1);

    } else {
        if (!confirm(`Cancel your booking "${e.title}"? The owner will be notified.`)) return;

        if (index > -1) {
            if (e.type === 1) {
                events.splice(index, 1);
            } else if (e.type === 2) {
                events[index].members = events[index].members.filter(m => m.email !== currentUser.email);
                if (events[index].members.length === 0) events.splice(index, 1);
            } else if (e.type === 3) {
                events[index].members = events[index].members.filter(m => m.email !== currentUser.email);
                if (events[index].members.length === 0) events.splice(index, 1);
            }
        }

        const subject = encodeURIComponent(`Booking Cancelled: ${e.title}`);
        const bodyText = e.type === 1
            ? `Hi ${e.owner.name},\n\n${currentUser.name} has cancelled their request-based booking "${e.title}" on ${e.date} from ${e.start} to ${e.end}.\n\nMeetMe McGill`
            : `Hi ${e.owner.name},\n\n${currentUser.name} has cancelled their booking "${e.title}" on ${e.date} from ${e.start} to ${e.end}.\n\nThe slot is now available again.\n\nMeetMe McGill`;
        const body = encodeURIComponent(bodyText);
        window.open(`mailto:${e.owner.email}?subject=${subject}&body=${body}`);
    }

    closePopup();
    renderCalendar();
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
        name: "Emily Smelyansky",
        email: "emily.smelyansky@mail.mcgill.ca",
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
    // "Tue, Apr 14" > ["Tue", "Apr 14"]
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

    if (!isValidTimeRange(start, end)) {
        alert("This booking is outside the allowed 8:00 - 20:00 time range.");
        return;
    }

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

function isValidTimeRange(start, end) {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;

    if (startMin < 8 * 60) return false;   // before 8:00
    if (endMin > 20 * 60) return false;    // after 20:00
    if (startMin >= endMin) return false;  // end before start

    return true;
}

function rejectRequest(index) {
    if (!confirm(`Reject "${requests[index].title}" from ${requests[index].name}?`)) return;
    requests.splice(index, 1);
    renderRequests();
}

function openCreateSlot() {
    // clear previous values
    document.getElementById("slot-title").value = "";
    document.getElementById("slot-date").value = "";
    document.getElementById("slot-start").value = "";
    document.getElementById("slot-end").value = "";
    document.getElementById("create-slot-error").style.display = "none";
    document.querySelector('input[name="slot-type"][value="2"]').checked = true;

    // center + show popup
    const calContainer = document.querySelector(".calendar-container");
    const rect = calContainer.getBoundingClientRect();
    const popup = document.getElementById("create-slot-popup");
    popup.style.left = (rect.left + rect.width / 2) + "px";
    popup.style.top = (rect.top + rect.height / 2) + "px";
    popup.style.transform = "translate(-50%, -50%)";

    document.querySelector(".calendar-container").style.overflowY = "hidden";
    popup.classList.remove("hidden");
}

function closeCreateSlot() {
    document.querySelector(".calendar-container").style.overflowY = "scroll";
    document.getElementById("create-slot-popup").classList.add("hidden");
}

function submitCreateSlot() {
    const title = document.getElementById("slot-title").value.trim();
    const date = document.getElementById("slot-date").value;
    const start = document.getElementById("slot-start").value;
    const end = document.getElementById("slot-end").value;
    const type = document.querySelector('input[name="slot-type"]:checked').value;
    const errorDiv = document.getElementById("create-slot-error");

    // VALIDATE
    if (!title || !date || !start || !end) {
        errorDiv.innerText = "Please fill in all fields.";
        errorDiv.style.display = "block";
        return;
    }

    if (!isValidTimeRange(start, end)) {
        errorDiv.innerText = "Time must be within 8:00 - 20:00 and end must be after start.";
        errorDiv.style.display = "block";
        return;
    }

    // ADD TO CALENDAR
    events.push({
        title: title,
        date: date,
        start: start,
        end: end,
        type: parseInt(type),
        isAvailable: true,
        owner: { name: currentUser.name, email: currentUser.email },
        members: []
    });

    closeCreateSlot();
    renderCalendar();
}

// DROPDOWN
function toggleDropdown() {
    document.getElementById("dropdown").classList.toggle("hidden");
}

function logout() {
    alert("Logging out...");
}
