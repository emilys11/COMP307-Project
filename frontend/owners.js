// Gabriella Tartaglia
let owners = [];
const container = document.getElementById("ownersList");


async function requireLogin() {
  const res = await fetch("/currentuser", {
    credentials: "include"
  });

  if (res.status !== 200) {
    window.location.href = "index.html";
    return false;
  }

  const user = await res.json();

  const emaildot = user.email.split("@")[0];
  const splits = emaildot.split(".");
  const initials = splits.length >= 2
    ? (splits[0][0] + splits[1][0]).toUpperCase()
    : emaildot[0].toUpperCase();

  document.getElementById("avatar-initials").innerText = initials;

  return true;
}

function loadOwners() {
  fetch("/profs", {
    credentials: "include"
  })
    .then(res => res.json())
    .then(data => {
      console.log("Fetched owners:", data);
      owners = data.map(prof => {
        const emailName = prof.email.split("@")[0];

        const displayName = emailName
          .split(".")
          .map(part => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ");

        return {
          id: prof.id,
          name: displayName,
          email: prof.email,
          slots: []
        };
      });

      renderOwners(owners);
    })
    .catch(err => {
      console.error("Error fetching profs:", err);
    });
}

function renderOwners(list) {
  container.innerHTML = "";

  list.forEach(owner => {
    const box = document.createElement("div");
    box.className = "owner-card";

    const header = document.createElement("div");
    header.className = "owner-header";

    const toggleBtn = document.createElement("button");
    toggleBtn.textContent = "+";
    toggleBtn.className = "toggle-btn";

    const title = document.createElement("span");
    title.textContent = `${owner.name} (${owner.email})`;

    header.appendChild(toggleBtn);
    header.appendChild(title);

    const slotsDiv = document.createElement("div");
    slotsDiv.className = "owner-actions";
    slotsDiv.style.display = "none";
    // EMAIL BUTTON
    const emailBtn = document.createElement("button");
    emailBtn.innerHTML = `<img src="assets/mail.svg" class="popupImg"> Send Email`;
    emailBtn.style.display = "block";
    emailBtn.style.marginBottom = "8px";
    emailBtn.style.cursor = "pointer";

    emailBtn.onclick = (e) => {
      e.stopPropagation(); // prevent toggle
      window.location.href = `mailto:${owner.email}`;
    };

    // BOOKING BUTTON
    const bookingBtn = document.createElement("button");
    bookingBtn.innerHTML = `<img src="assets/calendar.svg" class="popupImg calendar-icon"> View Slots`;
    bookingBtn.style.display = "block";
    bookingBtn.style.cursor = "pointer";

    bookingBtn.onclick = (e) => {
      e.stopPropagation(); // prevent toggle
      window.location.href = `prof-calendar.html?ownerId=${owner.id}`;
    };

    slotsDiv.appendChild(emailBtn);
    slotsDiv.appendChild(bookingBtn);

    header.onclick = () => {
      const isOpen = slotsDiv.style.display === "block";
      slotsDiv.style.display = isOpen ? "none" : "block";
      toggleBtn.textContent = isOpen ? "+" : "-";
    };

    box.appendChild(header);
    box.appendChild(slotsDiv);
    container.appendChild(box);
  });
}

requireLogin().then(loggedIn => {
  if (loggedIn) loadOwners();
});

const searchInput = document.getElementById("searchInput");

searchInput.addEventListener("input", () => {
  const value = searchInput.value.toLowerCase();

  const filteredOwners = owners.filter(owner =>
    owner.name.toLowerCase().includes(value)
  );

  renderOwners(filteredOwners);
});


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