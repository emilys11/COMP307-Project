let owners = [];
const container = document.getElementById("ownersList");

function loadOwners() {
  fetch("/profs")
    .then(res => res.json())
    .then(data => {
      console.log("Fetched owners:", data);
      owners = data.map(prof => ({
        id: prof.id,
        name: prof.email.split("@")[0],
        email: prof.email,
        slots: []
      }));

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
    const slotsDiv = document.createElement("div");
    slotsDiv.className = "owner-actions";
    slotsDiv.style.display = "none"; 
    // EMAIL BUTTON
    const emailBtn = document.createElement("button");
    emailBtn.textContent = "✉️ Send Email";
    emailBtn.style.display = "block";
    emailBtn.style.marginBottom = "8px";
    emailBtn.style.cursor = "pointer";

    emailBtn.onclick = (e) => {
      e.stopPropagation(); // prevent toggle
      window.location.href = `mailto:${owner.email}`;
    };

    // BOOKING BUTTON
    const bookingBtn = document.createElement("button");
    bookingBtn.textContent = "📅 Create Booking Request";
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

loadOwners();

const searchInput = document.getElementById("searchInput");

searchInput.addEventListener("input", () => {
  const value = searchInput.value.toLowerCase();

  const filteredOwners = owners.filter(owner =>
    owner.name.toLowerCase().includes(value)
  );

  renderOwners(filteredOwners);
});