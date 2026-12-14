const TOKEN_KEY = "jwt_token";
const ITEMS_PER_PAGE = 6;

let currentPage = 1;
let currentSearch = "";

const loginSection = document.getElementById("login-section");
const appSection = document.getElementById("app-section");
const loginForm = document.getElementById("login-form");
const loginInput = document.getElementById("login-input");
const passwordInput = document.getElementById("password-input");
const loginError = document.getElementById("login-error");
const userNameEl = document.getElementById("user-name");
const logoutBtn = document.getElementById("logout-btn");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const statusMessage = document.getElementById("status-message");
const itemsGrid = document.getElementById("items-grid");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const pageInfo = document.getElementById("page-info");

function decodeTokenPayload(token) {
    try {
        const base64Url = token.split(".")[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(base64));
    } catch (error) {
        return null;
    }
}

function showLogin(errorMessage = "") {
    localStorage.removeItem(TOKEN_KEY);
    loginSection.classList.remove("hidden");
    appSection.classList.add("hidden");

    if (errorMessage) {
        loginError.textContent = errorMessage;
        loginError.classList.remove("hidden");
    } else {
        loginError.classList.add("hidden");
    }
}

function showApp(token) {
    const payload = decodeTokenPayload(token);
    if (!payload || !payload.login) {
        showLogin();
        return;
    }

    userNameEl.textContent = payload.login;
    loginSection.classList.add("hidden");
    appSection.classList.remove("hidden");
    loadItems();
}

async function loadItems() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
        showLogin();
        return;
    }

    statusMessage.textContent = "Loading...";
    statusMessage.classList.remove("hidden");
    itemsGrid.innerHTML = "";

    const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(ITEMS_PER_PAGE),
        search: currentSearch,
    });

    try {
        const response = await fetch(`/api/items?${params.toString()}`, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        if (response.status === 401) {
            showLogin("Session expired. Please log in again.");
            return;
        }

        if (!response.ok) {
            statusMessage.textContent = "Failed to load data from gateway.";
            return;
        }

        const data = await response.json();
        statusMessage.classList.add("hidden");
        renderItems(data.items);
        updatePagination(data.total, data.page, data.limit);
    } catch (error) {
        statusMessage.textContent = "Network error.";
    }
}

function renderItems(items) {
    if (!items || items.length === 0) {
        statusMessage.textContent = "No items found.";
        statusMessage.classList.remove("hidden");
        return;
    }

    itemsGrid.innerHTML = items
        .map(
            (item) => `
            <article class="card item-card">
                <img src="${item.thumbnail}" alt="${item.title}">
                <h3>${item.title}</h3>
                <p>${item.description}</p>
                <div class="item-price">$${item.price}</div>
            </article>
        `
        )
        .join("");
}

function updatePagination(total, page, limit) {
    const totalPages = Math.max(1, Math.ceil(total / limit));
    pageInfo.textContent = `Page ${page} of ${totalPages}`;
    prevBtn.disabled = page <= 1;
    nextBtn.disabled = page >= totalPages;
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.classList.add("hidden");

    const login = loginInput.value.trim();
    const password = passwordInput.value;

    try {
        const response = await fetch("/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ login, password }),
        });

        const data = await response.json();

        if (!response.ok) {
            loginError.textContent = data.message || "Invalid credentials";
            loginError.classList.remove("hidden");
            return;
        }

        localStorage.setItem(TOKEN_KEY, data.token);
        passwordInput.value = "";
        showApp(data.token);
    } catch (error) {
        loginError.textContent = "Server error. Try again.";
        loginError.classList.remove("hidden");
    }
});

logoutBtn.addEventListener("click", () => {
    currentPage = 1;
    currentSearch = "";
    searchInput.value = "";
    showLogin();
});

searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    currentSearch = searchInput.value.trim();
    currentPage = 1;
    loadItems();
});

prevBtn.addEventListener("click", () => {
    if (currentPage > 1) {
        currentPage -= 1;
        loadItems();
    }
});

nextBtn.addEventListener("click", () => {
    currentPage += 1;
    loadItems();
});

const savedToken = localStorage.getItem(TOKEN_KEY);
if (savedToken) {
    showApp(savedToken);
} else {
    showLogin();
}