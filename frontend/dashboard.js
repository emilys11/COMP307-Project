// Emily Smelyansky, Megan D'Angelo, Gabriella Tartaglia
let currentUser = null;

async function loadCurrentUser() {
    const res = await fetch("/currentuser", {
        credentials: "include"
    });
    //something failed
    if (res.status !== 200) {
        window.location.href = "index.html";
        return;
    }

    const user = await res.json();

    //initials for avatar img
    const emaildot = user.email.split("@")[0];
    const splits = emaildot.split(".");
    const initials = (splits[0][0] + splits[1][0]).toUpperCase();

    currentUser = {
        id: user.id,
        email: user.email,
        role: user.type,
        initials: initials.toUpperCase()
    };


}

let currentDate = new Date();
let events = [];
let visibleEvents = [];

// INIT 
async function init() {
    await loadCurrentUser();

    loadAvatar();
    updateWeekLabel();
    await loadEvents();

    if (currentUser.role === "owner") {
        document.getElementById("create-slot-btn").style.display = "inline-block";
        document.getElementById("invite-link-btn").style.display = "inline-block";
        await loadRequests();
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
}


// NAVBAR
function loadAvatar() {
    if (!currentUser) return;

    const saved = localStorage.getItem("avatarPhoto");

    const initialsElement = document.getElementById("avatar-initials");

    //initials instead
    initialsElement.style.display = "none";
    initialsElement.style.display = "block";
    initialsElement.innerText = currentUser.initials;
}

// LOAD EVENTS FROM BACKEND
async function loadEvents() {
    try {
        const endpoint = currentUser.role === "owner" ? `/api/bookings/owner/${currentUser.id}` : `/api/bookings/user/${currentUser.id}`;

        const response = await fetch(endpoint, { credentials: "include" });
        const data = await response.json();

        events = data.map(b => ({
            title: b.title,
            date: b.date.split("T")[0],
            start: b.start_time.substring(0, 5),
            end: b.end_time.substring(0, 5),
            isAvailable: b.is_available,
            isPublic: b.is_public === 1 || b.is_public === true,
            status: b.status,
            type: b.type,
            slot_id: b.slot_id,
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
        renderCalendar();
        renderUpcoming();
    }
}

//UPCOMING BOOKING LIST
function renderUpcoming() {
    const container = document.getElementById("upcoming-list");
    if (!container) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);

    // filter to only booked/approved events in the next 7 days
    const upcoming = visibleEvents.filter(e => {
        const eventDate = new Date(e.date + "T00:00:00");
        if (eventDate < today || eventDate > nextWeek) return false;
        return true; // both owners and users are already filtered correctly by visibleEvents
    });

    // sort by date then start time
    upcoming.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.start.localeCompare(b.start);
    });

    container.innerHTML = "";

    if (upcoming.length === 0) {
        container.innerHTML = `<p class="upcoming-empty">No upcoming appointments</p>`;
        return;
    }

    upcoming.forEach(e => {
        const card = document.createElement("div");
        card.className = "upcoming-card";
        card.innerHTML = `
        <div class="upcoming-card-title">${e.title}</div>
        <div class="upcoming-card-time">${new Date(e.date + "T00:00:00").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" })}</div>
        <div class="upcoming-card-time">${e.start} - ${e.end}</div>
        `;
        card.onclick = () => openBookingPopup(e);
        container.appendChild(card);
    });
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
    visibleEvents = events;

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

        const privacyBtn = document.querySelector("#owner-actions button[title='Edit Privacy']");
        if (privacyBtn) {
            privacyBtn.title = e.isPublic ? "Make Private" : "Make Public";
            privacyBtn.querySelector("img").src = e.isPublic ? "assets/visible.svg" : "assets/visibile_off.svg";
        }

        const finalizeDiv = document.getElementById("finalize-section");
        if (currentUser.role === "owner" && e.type === 2 && e.status === "pending") {
            finalizeDiv.style.display = "block";
        } else {
            finalizeDiv.style.display = "none";
        }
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
    <span>${e.owner.name || e.owner.email}</span>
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
    <span>${m.name || m.email}</span>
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


async function togglePrivacy() {
    const e = currentEvent;
    if (!e) return;

    const res = await fetch(`/api/slots/${e.slot_id}/toggleprivacy`, {
        method: "POST",
        credentials: "include"
    });

    if (!res.ok) {
        alert("Failed to update privacy");
        return;
    }

    const data = await res.json();

    e.isPublic = data.is_public;

    // update button icon immediately
    const privacyBtn = document.querySelector("#owner-actions button[title='Edit Privacy'], #owner-actions button[title='Make Private'], #owner-actions button[title='Make Public']");
    if (privacyBtn) {
        privacyBtn.title = e.isPublic ? "Make Private" : "Make Public";
        privacyBtn.querySelector("img").src = e.isPublic ? "assets/visible.svg" : "assets/visibile_off.svg";
    }

    await loadEvents();
}


async function deleteBooking() {
    const e = currentEvent;
    if (!e) return;

    const isOwner = currentUser.role === "owner";

    if (isOwner) {
        if (!confirm(`Delete "${e.title}"? Any users who reserved this slot will be notified.`)) return;

        if (e.members && e.members.length > 0) {
            e.members.forEach(m => {
                const subject = encodeURIComponent(`Booking Cancelled: ${e.title}`);
                const body = encodeURIComponent(
                    `Hi ${m.name || m.email},\n\nYour booking "${e.title}" on ${e.date} from ${e.start} to ${e.end} has been cancelled by the owner.\n\nPlease visit MeetMe McGill to book a new slot.\n\nMeetMe McGill`
                );
                window.open(`mailto:${m.email}?subject=${subject}&body=${body}`);
            });
        }

        const res = await fetch(`/api/slots/${e.slot_id}`, { method: "DELETE", credentials: "include" });

        if (!res.ok) {
            const data = await res.json();
            alert(data.error || "Delete failed");
            return;
        }

    } else {
        if (!confirm(`Cancel your booking "${e.title}"? The owner will be notified.`)) return;

        // notify owner
        const subject = encodeURIComponent(`Booking Cancelled: ${e.title}`);
        const body = encodeURIComponent(
            `Hi ${e.owner.name || e.owner.email},\n\n${currentUser.email} has cancelled their booking "${e.title}" on ${e.date} from ${e.start} to ${e.end}.\n\nMeetMe McGill`
        );
        window.open(`mailto:${e.owner.email}?subject=${subject}&body=${body}`);

        const res = await fetch(`/slots/${e.slot_id}/cancel`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: e.type })  // pass type to backend
        });

        if (!res.ok) {
            const data = await res.json();
            alert(data.error || "Cancel failed");
            return;
        }
    }

    closePopup();
    await loadEvents();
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

let requests = [];

async function loadRequests() {
    try {
        const res = await fetch(`/owner/${currentUser.id}/requests`,
            { credentials: "include" });

        requests = await res.json();
        renderRequests();
    } catch (err) {
        console.error("Failed to load requests:", err);
    }
}

function toggleRequests() {
    document.getElementById("requests-list").classList.toggle("hidden");
}

function renderRequests() {
    if (currentUser.role !== "owner") return;
    const requestsBar = document.querySelector(".requests");
    if (requests.length === 0) {
        requestsBar.style.display = "none";
        return;
    }
    requestsBar.style.display = "block";

    const container = document.getElementById("requests-list");
    container.innerHTML = "";

    requests.forEach((r, index) => {
        const date = r.date ? new Date(r.date).toDateString() : "Custom request";
        const start = r.start_time ? r.start_time.substring(0, 5) : "";
        const end = r.end_time ? r.end_time.substring(0, 5) : "";

        const div = document.createElement("div");
        div.className = "request-card";

        div.innerHTML = `
      <div class="request-left">
        <h4>${r.title}</h4>
        <p class="email">${r.user_email}</p>
        <p>${date} • ${start} - ${end}</p>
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

async function approveRequest(index) {
    const r = requests[index];

    const id = r.slot_id;

    const res = await fetch(`/slots/${id}/approve`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: r.request_id })
    });

    if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Approval failed");
        return;
    }

    await loadRequests();
    await loadEvents();
}

async function rejectRequest(index) {
    const r = requests[index];

    if (!confirm(`Reject "${requests[index].title}" from ${requests[index].user_email}?`)) return;

    const id = r.slot_id;

    const res = await fetch(`/slots/${id}/reject`, {
        method: "POST",
        credentials: "include"
    });

    if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Rejection failed");
        return;
    }

    await loadRequests();
    await loadEvents();
}

let pendingGroupSlots = [];

function addGroupSlot() {
    const date = document.getElementById("group-slot-date").value;
    const start = document.getElementById("group-slot-start").value;
    const end = document.getElementById("group-slot-end").value;

    if (!date || !start || !end) {
        alert("Please fill in date and time");
        return;
    }

    if (!isValidTimeRange(start, end)) {
        alert("Time must be within 8:00 - 20:00");
        return;
    }

    pendingGroupSlots.push({ date, start, end });

    const list = document.getElementById("added-slots-list");
    const item = document.createElement("div");
    item.style.cssText = "background:#f3f4f6; padding:6px; border-radius:6px; margin-bottom:4px; font-size:13px;";
    item.innerText = `${new Date(date + "T00:00:00").toDateString()} ${start} - ${end}`;
    list.appendChild(item);

    document.getElementById("group-slot-date").value = "";
    document.getElementById("group-slot-start").value = "";
    document.getElementById("group-slot-end").value = "";
}

function openCreateSlot() {
    // clear previous values
    pendingGroupSlots = [];
    document.getElementById("added-slots-list").innerHTML = "";
    document.getElementById("slot-title").value = "";
    document.getElementById("slot-date").value = "";
    document.getElementById("slot-start").value = "";
    document.getElementById("slot-end").value = "";
    document.getElementById("create-slot-error").style.display = "none";
    document.querySelectorAll('input[name="slot-type"]').forEach(r => r.checked = false);
    document.getElementById("slot-weeks").value = "";
    document.getElementById("recurring-weeks-div").style.display = "none";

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

function toggleRecurring() {
    const type = document.querySelector('input[name="slot-type"]:checked').value;
    document.getElementById("recurring-weeks-div").style.display = type === "3" ? "block" : "none";
    document.getElementById("group-meeting-slots").style.display = type === "2" ? "block" : "none";
}

async function submitCreateSlot() {
    const title = document.getElementById("slot-title").value.trim();
    const type = parseInt(document.querySelector('input[name="slot-type"]:checked').value);
    const errorDiv = document.getElementById("create-slot-error");

    if (!title) {
        errorDiv.innerText = "Please enter a title.";
        errorDiv.style.display = "block";
        return;
    }

    // type 2 
    if (type === 2) {
        const date = document.getElementById("slot-date").value;
        const start = document.getElementById("slot-start").value;
        const end = document.getElementById("slot-end").value;

        if (!date || !start || !end) {
            errorDiv.innerText = "Please fill in a date and time.";
            errorDiv.style.display = "block";
            return;
        }

        if (!isValidTimeRange(start, end)) {
            errorDiv.innerText = "Time must be within 8:00 - 20:00";
            errorDiv.style.display = "block";
            return;
        }

        const allSlots = [{ date, start, end }, ...pendingGroupSlots];

        const res = await fetch("/api/slots/create", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, type, slots: allSlots })
        });

        if (!res.ok) {
            errorDiv.innerText = "Failed to create slot.";
            errorDiv.style.display = "block";
            return;
        }

        closeCreateSlot();
        await loadEvents();
        return;
    }

    // type 3 
    const date = document.getElementById("slot-date").value;
    const start = document.getElementById("slot-start").value;
    const end = document.getElementById("slot-end").value;
    const weeks = document.getElementById("slot-weeks").value;

    if (!date || !start || !end) {
        errorDiv.innerText = "Please fill in all fields.";
        errorDiv.style.display = "block";
        return;
    }

    if (!isValidTimeRange(start, end)) {
        errorDiv.innerText = "Time must be within 8:00 - 20:00 and end must be after start.";
        errorDiv.style.display = "block";
        return;
    }

    const res = await fetch("/api/slots/create", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            title,
            type,
            date,
            start,
            end,
            weeks: type === 3 ? parseInt(weeks) : 1
        })
    });

    if (!res.ok) {
        const text = await res.text();
        errorDiv.innerText = "Failed to create slot.";
        errorDiv.style.display = "block";
        return;
    }

    closeCreateSlot();
    await loadEvents();
}

document.getElementById("finalize-recurring").addEventListener("change", function () {
    document.getElementById("finalize-weeks-div").style.display =
        this.checked ? "block" : "none";
});

async function finalizeSlot() {
    const e = currentEvent;
    if (!e) return;

    const recurring = document.getElementById("finalize-recurring").checked;
    const weeks = parseInt(document.getElementById("finalize-weeks").value) || 1;

    if (recurring && weeks < 1) {
        alert("Please enter number of weeks");
        return;
    }

    if (!confirm(`Finalize "${e.title}" as the meeting time? All voters will be notified.`)) return;

    const res = await fetch(`/slots/${e.slot_id}/finalize`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recurring, weeks })
    });

    if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Finalize failed");
        return;
    }

    alert("Meeting finalized! All voters have been notified.");
    closePopup();
    await loadEvents();
}

// DROPDOWN
function toggleDropdown() {
    document.getElementById("dropdown").classList.toggle("hidden");
}

async function logout() {
    try {
        const res = await fetch("/logout", {
            method: "POST",
            credentials: "include"
        });

        const data = await res.json();
        alert(data.message);

        //redirect to login
        window.location.href = "index.html";
    } catch (err) {
        alert("logout failed");
    }
}

function emailUser(email) {
    if (!email) {
        alert("No email available.");
        return;
    }

    window.location.href = `mailto:${email}`;
}

function copyInviteLink() {
    const url = `${window.location.origin}/prof-calendar.html?ownerId=${currentUser.id}`;

    navigator.clipboard.writeText(url)
        .then(() => {
            alert("Invite link copied to clipboard!");
        })
        .catch(() => {
            prompt("Copy this invite link:", url);
        });
}