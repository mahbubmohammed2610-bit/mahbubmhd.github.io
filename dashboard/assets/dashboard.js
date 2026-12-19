const API_BASE = "http://127.0.0.1:3000/api";

const loginScreen = document.getElementById("login-screen");
const dashboardScreen = document.getElementById("dashboard-screen");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");

let sessionToken = "";
let adminUser = null;

function showLogin(message = "") {
  dashboardScreen.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  loginMessage.textContent = message;
}

function showDashboard() {
  loginScreen.classList.add("hidden");
  dashboardScreen.classList.remove("hidden");
  document.getElementById("admin-email").textContent =
    "Signed in as: " + (adminUser?.email || "Admin");
  loadOverview();
}

async function api(path, options = {}) {
  const response = await fetch(API_BASE + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(sessionToken ? { Authorization: "Bearer " + sessionToken } : {}),
      ...(options.headers || {})
    }
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || "API request failed");
  }

  return result;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const button = document.getElementById("login-button");
  button.disabled = true;
  button.textContent = "Signing in...";
  loginMessage.textContent = "";

  try {
    const result = await api("/admin/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value
      })
    });

    if (!result.success || !result.session?.access_token) {
      throw new Error("Login session was not returned.");
    }

    sessionToken = result.session.access_token;
    adminUser = result.user;
    document.getElementById("password").value = "";
    showDashboard();
  } catch (error) {
    loginMessage.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Sign In";
  }
});

async function loadOverview() {
  const status = document.getElementById("connection-status");

  try {
    const result = await api("/admin/overview");
    document.getElementById("total-count").textContent =
      result.statistics.totalListings;
    document.getElementById("pending-count").textContent =
      result.statistics.pendingListings;
    document.getElementById("approved-count").textContent =
      result.statistics.approvedListings;
    status.textContent = "Connected to MALLAK Backend.";
  } catch (error) {
    status.textContent = "Connection error: " + error.message;
  }
}

async function loadListings() {
  const table = document.getElementById("listing-table");
  const reviews = document.getElementById("review-list");

  table.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
  reviews.textContent = "Loading...";

  try {
    const result = await api("/admin/listings");
    const listings = result.listings || [];

    table.innerHTML = "";
    reviews.innerHTML = "";

    if (!listings.length) {
      table.innerHTML = '<tr><td colspan="5">No listings found.</td></tr>';
      reviews.textContent = "No listings awaiting review.";
      return;
    }

    listings.forEach(item => {
      const tr = document.createElement("tr");
      [item.id, item.title, item.city, item.price, item.status].forEach(value => {
        const td = document.createElement("td");
        td.textContent = value ?? "—";
        tr.appendChild(td);
      });
      table.appendChild(tr);

      if (item.status === "pending") {
        const card = document.createElement("div");
        card.className = "review-card";

        const title = document.createElement("strong");
        title.textContent = item.title || "Untitled listing";

        const info = document.createElement("p");
        info.textContent = "ID: " + item.id + " · " + (item.city || "");

        const approve = document.createElement("button");
        approve.className = "primary-btn";
        approve.textContent = "Approve";
        approve.addEventListener("click", () => updateStatus(item.id, "approved"));

        const reject = document.createElement("button");
        reject.className = "secondary-btn";
        reject.textContent = "Reject";
        reject.addEventListener("click", () => updateStatus(item.id, "rejected"));

        card.append(title, info, approve, reject);
        reviews.appendChild(card);
      }
    });

    if (!reviews.children.length) {
      reviews.textContent = "No listings awaiting review.";
    }
  } catch (error) {
    table.innerHTML = "";
    reviews.textContent = error.message;
    const td = document.createElement("td");
    td.colSpan = 5;
    td.textContent = error.message;
    const tr = document.createElement("tr");
    tr.appendChild(td);
    table.appendChild(tr);
  }
}

async function updateStatus(id, status) {
  try {
    await api("/admin/listings/" + encodeURIComponent(id) + "/status", {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    await loadListings();
    await loadOverview();
  } catch (error) {
    alert(error.message);
  }
}

document.getElementById("refresh-listings").addEventListener("click", loadListings);

document.getElementById("logout-button").addEventListener("click", () => {
  sessionToken = "";
  adminUser = null;
  showLogin("You have logged out.");
});

document.querySelectorAll("[data-section]").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    const name = link.dataset.section;
    document.querySelectorAll(".page-section").forEach(section => {
      section.classList.toggle("hidden", section.id !== name);
    });
    document.querySelectorAll(".nav-link").forEach(nav => {
      nav.classList.toggle("active", nav.dataset.section === name);
    });
    document.getElementById("page-title").textContent =
      name.charAt(0).toUpperCase() + name.slice(1);
    if (name === "properties" || name === "reviews") loadListings();
    history.replaceState(null, "", "#" + name);
  });
});

showLogin();
