const owners = [
  {
    id: 1,
    name: "Joseph Vybihal",
    email: "joseph.vybihal@mcgill.ca",
    slots: ["Monday 10:00", "Tuesday 14:00"]
  },
  {
    id: 2,
    name: "Giulia Alberini",
    email: "giulia.alberini@mcgill.ca",
    slots: ["Wednesday 09:00", "Thursday 13:00"]
  },
  {
    id: 3,
    name: "Mona Elsaadawy",
    email: "mona.elsaadawy@mcgill.ca",
    slots: ["Friday 11:00"]
  }
];

const container = document.getElementById("ownersList");

function renderOwners(list) {
  const container = document.getElementById("ownersList");
  container.innerHTML = "";

  list.forEach(owner => {
    const box = document.createElement("div");
    box.style.background = "white";
    box.style.margin = "15px";
    box.style.padding = "15px";
    box.style.borderRadius = "12px";
    box.style.boxShadow = "0 4px 10px rgba(0,0,0,0.1)";

    const header = document.createElement("div");
    header.style.display = "flex";
    header.style.alignItems = "center";
    header.style.gap = "10px";
    header.style.cursor = "pointer";

    const toggleBtn = document.createElement("button");
    toggleBtn.textContent = "+";
    toggleBtn.style.border = "none";
    toggleBtn.style.background = "#3b82f6";
    toggleBtn.style.color = "white";
    toggleBtn.style.borderRadius = "6px";
    toggleBtn.style.padding = "4px 10px";
    toggleBtn.style.cursor = "pointer";

    const title = document.createElement("span");
    title.textContent = `${owner.name} (${owner.email})`;

    header.appendChild(toggleBtn);
    header.appendChild(title);

    const slotsDiv = document.createElement("div");
    slotsDiv.style.display = "none";
    slotsDiv.style.marginTop = "10px";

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

renderOwners(owners);

const searchInput = document.getElementById("searchInput");

searchInput.addEventListener("input", () => {
  const value = searchInput.value.toLowerCase();

  const filteredOwners = owners.filter(owner =>
    owner.name.toLowerCase().includes(value)
  );

  renderOwners(filteredOwners);
});