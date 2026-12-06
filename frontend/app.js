
"use strict";

// ==========================================
// LAND & PROPERTY REGISTRY
// MAIN APPLICATION
// ==========================================

// ==========================================
// 1. CONFIGURATION
// ==========================================

let CONTRACT_ADDRESS = null;

const CHAIN_ID = "0x539"; // Ganache 1337
const API_BASE_URL = "http://127.0.0.1:5000/api";

let provider = null;
let signer = null;
let contract = null;

const $ = (id) => document.getElementById(id);

// ==========================================
// 2. INPUT HELPERS
// ==========================================

function input(id) {
    return $(id).value.trim();
}

// Normalize Land IDs:
// land003 -> LAND003
// Land003 -> LAND003
// LAND003 -> LAND003

function normalizeLandId(value) {
    return String(value).trim().toUpperCase();
}

function getLandId(inputId) {
    const element = $(inputId);

    const landId = normalizeLandId(
        element.value
    );

    // Display normalized value
    element.value = landId;

    return landId;
}

// ==========================================
// 3. STATUS & ERROR HANDLING
// ==========================================

function showStatus(message, isError = false) {
    const element = $("status");

    if (!element) return;

    element.textContent = message;

    element.style.color = isError
        ? "#b91c1c"
        : "#105765";
}

function handleError(error) {
    console.error(error);

    const message =
        error.reason ||
        error.shortMessage ||
        error.message ||
        "Unknown error";

    showStatus(
        "Error: " + message,
        true
    );
}

function requireContract() {
    if (!contract) {
        throw new Error(
            "Connect MetaMask before continuing."
        );
    }

    return contract;
}

// ==========================================
// 4. FLASK BACKEND API
// ==========================================

async function fetchApi(path) {
    let response;

    try {
        response = await fetch(
            API_BASE_URL + path,
            {
                headers: {
                    Accept: "application/json"
                }
            }
        );

    } catch (error) {
        throw new Error(
            "Cannot connect to Flask API. " +
            "Please start Ganache and Flask server."
        );
    }

    let data;

    try {
        data = await response.json();

    } catch (error) {
        throw new Error(
            "Invalid response from Flask API."
        );
    }

    if (!response.ok) {
        throw new Error(
            data.error ||
            data.message ||
            "Flask API request failed."
        );
    }

    return data;
}

// ==========================================
// 5. PAGE NAVIGATION
// ==========================================

function openPage(pageId) {
    const targetPage = $(pageId);

    if (
        !targetPage ||
        !targetPage.classList.contains("page")
    ) {
        console.warn(
            "Page not found:",
            pageId
        );

        return;
    }

    showStatus("");

    // Update topbar title
    const pageTitles = {
        dashboard: "Dashboard Overview",
        register: "Land Registration",
        search: "Land Search",
        transfer: "Ownership Transfer",
        approval: "Transfer Approval",
        history: "Transaction History"
    };

    const topbarTitle = $("topbarTitle");

    if (topbarTitle) {
        topbarTitle.textContent =
            pageTitles[pageId] || "Land & Property Registry";
    }

// Update breadcrumb according to current page
const breadcrumbNames = {
    dashboard: "Dashboard",
    register: "Land Registration",
    search: "Land Search",
    transfer: "Ownership Transfer",
    approval: "Transfer Approval",
    history: "Transaction History"
};

const breadcrumb =
    document.getElementById("breadcrumbCurrent");

if (breadcrumb) {
    breadcrumb.textContent =
        breadcrumbNames[pageId] || "Dashboard";
}

    // Hide other pages

    // Hide other pages
    document.querySelectorAll(".page").forEach(
        (page) => {
            page.classList.toggle(
                "active",
                page.id === pageId
            );
        }
    );

    // Update sidebar
    document.querySelectorAll(".nav-link").forEach(
        (button) => {
            const isActive =
                button.dataset.page === pageId;

            button.classList.toggle(
                "active",
                isActive
            );

            if (isActive) {
                button.setAttribute(
                    "aria-current",
                    "page"
                );
            } else {
                button.removeAttribute(
                    "aria-current"
                );
            }
        }
    );

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// Sidebar click
document.querySelectorAll(
    ".nav-link[data-page]"
).forEach((button) => {
    button.addEventListener(
        "click",
        () => openPage(button.dataset.page)
    );
});

// Quick Actions click
document.querySelectorAll(
    "[data-go]"
).forEach((button) => {
    button.addEventListener(
        "click",
        () => openPage(button.dataset.go)
    );
});

// ==========================================
// 6. LOAD BLOCKCHAIN CONFIG
// ==========================================

async function loadBlockchainConfig() {
    const config = await fetchApi("/config");

    if (!ethers.isAddress(config.contractAddress)) {
        throw new Error(
            "Invalid contract address."
        );
    }

    if (Number(config.chainId) !== 1337) {
        throw new Error(
            "Incorrect Ganache Chain ID."
        );
    }

    CONTRACT_ADDRESS = config.contractAddress;

    // Display contract address on Dashboard
    const addressElement = $("contractAddress");

    if (addressElement) {
        addressElement.textContent =
            CONTRACT_ADDRESS;
    }

    return config;
}

// ==========================================
// 7. CONNECT METAMASK
// ==========================================

async function connectWallet() {
    try {
        if (!window.ethereum) {
            throw new Error(
                "MetaMask extension was not detected."
            );
        }

        if (!window.ethers) {
            throw new Error(
                "Unable to load ethers.js."
            );
        }

        showStatus(
            "Connecting to MetaMask..."
        );

        await loadBlockchainConfig();

        // Check network
        const currentChain =
            await window.ethereum.request({
                method: "eth_chainId"
            });

        if (BigInt(currentChain) !== 1337n) {
            try {
                await window.ethereum.request({
                    method: "wallet_switchEthereumChain",
                    params: [
                        { chainId: CHAIN_ID }
                    ]
                });

            } catch (error) {
                if (error.code !== 4902) {
                    throw error;
                }

                // Add local Ganache
                await window.ethereum.request({
                    method: "wallet_addEthereumChain",
                    params: [
                        {
                            chainId: CHAIN_ID,
                            chainName: "Ganache Local",
                            rpcUrls: [
                                "http://127.0.0.1:7545"
                            ],
                            nativeCurrency: {
                                name: "Ether",
                                symbol: "ETH",
                                decimals: 18
                            }
                        }
                    ]
                });

                await window.ethereum.request({
                    method: "wallet_switchEthereumChain",
                    params: [
                        { chainId: CHAIN_ID }
                    ]
                });
            }
        }

        // Request wallet access
        await window.ethereum.request({
            method: "eth_requestAccounts"
        });

        provider = new ethers.BrowserProvider(
            window.ethereum
        );

        signer = await provider.getSigner();

        const network = await provider.getNetwork();

        if (network.chainId !== 1337n) {
            throw new Error(
                "Please select Ganache Local."
            );
        }

        // Load ABI
        const response = await fetch(
            "./LandRegistry_ABI.json"
        );

        if (!response.ok) {
            throw new Error(
                "Cannot load LandRegistry_ABI.json"
            );
        }

        const abiFile = await response.json();

        const abi = Array.isArray(abiFile)
            ? abiFile
            : abiFile.abi;

        if (!Array.isArray(abi)) {
            throw new Error(
                "Invalid contract ABI format."
            );
        }

        // Check deployed contract
        const code = await provider.getCode(
            CONTRACT_ADDRESS
        );

        if (code === "0x") {
            throw new Error(
                "LandRegistry contract not found. " +
                "Check Ganache workspace."
            );
        }

        contract = new ethers.Contract(
            CONTRACT_ADDRESS,
            abi,
            signer
        );

        const address = await signer.getAddress();

        $("walletAddress").textContent =
            address.slice(0, 8) +
            "..." +
            address.slice(-6);

        $("connectionStatus").textContent =
            "Connected";

        showStatus(
            "Connected to Ganache Local successfully!"
        );

        await updateDashboard();

    } catch (error) {
        resetConnection(false);
        handleError(error);
    }
}

// ==========================================
// 8. DASHBOARD STATISTICS
// ==========================================

async function updateDashboard() {
    try {
        const c = requireContract();

        // Get current block
        const blockNumber =
            await provider.getBlockNumber();

        $("currentBlock").textContent =
            blockNumber;

        // Read contract logs
        const logs = await provider.getLogs({
            address: CONTRACT_ADDRESS,
            fromBlock: 0,
            toBlock: "latest"
        });

        const events = [];

        for (const log of logs) {
            try {
                const parsed =
                    c.interface.parseLog(log);

                if (parsed) {
                    events.push(parsed);
                }

            } catch {
                // Ignore unknown events
            }
        }

        const eventNames = new Set(
            c.interface.fragments
                .filter(
                    (fragment) =>
                        fragment.type === "event"
                )
                .map(
                    (fragment) => fragment.name
                )
        );

        // Extract Land ID
        function eventLandId(event) {
            const inputs = event.fragment.inputs;

            const index = inputs.findIndex(
                (item) =>
                    item.name === "landId"
            );

            if (index >= 0) {
                return String(
                    event.args[index]
                );
            }

            const stringIndex =
                inputs.findIndex(
                    (item) =>
                        item.type === "string"
                );

            return stringIndex >= 0
                ? String(event.args[stringIndex])
                : null;
        }

        const registered = new Set();
        const pending = new Set();

        let approved = 0;

        for (const event of events) {
            const landId = eventLandId(event);

            if (
                event.name === "LandRegistered" &&
                landId
            ) {
                registered.add(landId);
            }

            if (
                event.name === "TransferRequested" &&
                landId
            ) {
                pending.add(landId);
            }

            if (
                event.name === "TransferApproved"
            ) {
                approved++;

                if (landId) {
                    pending.delete(landId);
                }
            }

            if (
                event.name === "TransferRejected" &&
                landId
            ) {
                pending.delete(landId);
            }
        }

        // Update Dashboard
        $("totalLands").textContent =
            eventNames.has("LandRegistered")
                ? registered.size
                : "—";

        $("totalApproved").textContent =
            eventNames.has("TransferApproved")
                ? approved
                : "—";

        const hasTransferEvents =
            eventNames.has("TransferRequested") &&
            eventNames.has("TransferApproved") &&
            eventNames.has("TransferRejected");

        $("totalPending").textContent =
            hasTransferEvents
                ? pending.size
                : "—";

    } catch (error) {
        console.error(
            "Dashboard error:",
            error
        );

        showStatus(
            "Connected, but dashboard statistics " +
            "could not be loaded.",
            true
        );
    }
}

// ==========================================
// 9. SEND BLOCKCHAIN TRANSACTION
// ==========================================

async function sendTransaction(action) {
    try {
        const c = requireContract();

        showStatus(
            "Confirm the transaction in MetaMask..."
        );

        const tx = await action(c);

        showStatus(
            "Transaction submitted. " +
            "Waiting for confirmation..."
        );

        const receipt = await tx.wait();

        if (
            !receipt ||
            receipt.status !== 1
        ) {
            throw new Error(
                "Transaction failed."
            );
        }

        // Refresh dashboard
        await updateDashboard();

        showStatus(
            "Transaction successful! Gas used: " +
            receipt.gasUsed.toString()
        );

    } catch (error) {
        handleError(error);
    }
}

// ==========================================
// 10. REGISTER LAND
// CASE NORMALIZATION
// ==========================================

async function registerLand() {
    const landId = getLandId("landId");
    const location = input("location");
    const area = input("area");
    const owner = input("owner");

    if (
        !landId ||
        !location ||
        !area ||
        !owner
    ) {
        showStatus(
            "Please complete all required fields.",
            true
        );

        return;
    }

    if (!/^[1-9]\d*$/.test(area)) {
        showStatus(
            "Land area must be a positive integer.",
            true
        );

        return;
    }

    if (!ethers.isAddress(owner)) {
        showStatus(
            "Invalid owner wallet address.",
            true
        );

        return;
    }

    await sendTransaction(
        (c) =>
            c.registerLand(
                landId,
                location,
                BigInt(area),
                owner
            )
    );
}

// ==========================================
// 11. LAND SEARCH
// UPPERCASE + ENTER KEY
// ==========================================


// ==========================================
// PROPERTY DETAILS - LAND SEARCH
// ==========================================

// Shorten wallet addresses for display
function shortenAddress(address) {
    if (!address || address.length < 16) {
        return address || "Unknown";
    }

    return (
        address.slice(0, 8) +
        "..." +
        address.slice(-6)
    );
}

// Build Property Details using safe DOM elements
function displayPropertyDetails(land) {
    const container = $("landResult");

    container.replaceChildren();

    // Header
    const header = document.createElement("div");
    header.className = "property-header";

    header.innerHTML = `
        <div class="property-header-left">
            <div class="property-icon">
                <i data-lucide="map-pinned"></i>
            </div>

            <div>
                <h3>Property Details</h3>
                <p class="property-subtitle">
                    Land record retrieved from blockchain
                </p>
            </div>
        </div>

        <span class="property-badge">
            <i data-lucide="check-circle-2"></i>
            Registered
        </span>
    `;

    container.appendChild(header);

    // Information grid
    const grid = document.createElement("div");
    grid.className = "property-grid";

    function addField(label, value, highlight = false) {
        const field = document.createElement("div");
        field.className = "property-field";

        const fieldLabel = document.createElement("span");
        fieldLabel.className = "property-label";
        fieldLabel.textContent = label;

        const fieldValue = document.createElement("p");
        fieldValue.className =
            "property-value" +
            (highlight ? " highlight" : "");

        fieldValue.textContent = String(value);

        field.appendChild(fieldLabel);
        field.appendChild(fieldValue);

        grid.appendChild(field);
    }

    // Land ID
    addField(
        "Land ID",
        land.landId,
        true
    );

    // Location
    addField(
        "Location",
        land.location
    );

    // Area
    addField(
        "Land Area",
        land.area + " m²",
        true
    );

    // Owner field
    const ownerField = document.createElement("div");
    ownerField.className = "property-field";

    const ownerLabel = document.createElement("span");
    ownerLabel.className = "property-label";
    ownerLabel.textContent = "Current Owner";

    const ownerRow = document.createElement("div");
    ownerRow.className = "property-owner-row";

    const walletText = document.createElement("span");
    walletText.className = "property-wallet";
    walletText.textContent = shortenAddress(land.owner);
    walletText.title = land.owner;

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copy-wallet-btn";
    copyButton.setAttribute(
        "aria-label",
        "Copy owner wallet address"
    );

    copyButton.innerHTML = `
        <i data-lucide="copy"></i>
        <span>Copy</span>
    `;

    copyButton.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(
                land.owner
            );

            const buttonLabel =
                copyButton.querySelector("span");

            buttonLabel.textContent = "Copied!";

        } catch (error) {
            showStatus(
                "Unable to copy wallet address.",
                true
            );
        }
    });

    ownerRow.appendChild(walletText);
    ownerRow.appendChild(copyButton);

    ownerField.appendChild(ownerLabel);
    ownerField.appendChild(ownerRow);

    grid.appendChild(ownerField);
    container.appendChild(grid);

    // Render newly added Lucide icons
    if (window.lucide) {
        window.lucide.createIcons({
            root: container
        });
    }
}

// Search land via Flask API
async function searchLand() {
    try {
        // Keep case-insensitive input behavior
        const landId = getLandId("searchId");

        if (!landId) {
            throw new Error(
                "Please enter a Land ID."
            );
        }

        showStatus("Searching land records...");

        const land = await fetchApi(
            "/lands/" +
            encodeURIComponent(landId)
        );

        // Validate API response
        if (
            !land ||
            !land.landId ||
            !land.owner
        ) {
            throw new Error(
                "Invalid land data received."
            );
        }

        // Show professional Property Details UI
        displayPropertyDetails(land);

        showStatus(
            "Land record retrieved successfully!"
        );

    } catch (error) {
        const container = $("landResult");

        container.replaceChildren();

        const errorBox = document.createElement("div");
        errorBox.className = "property-error";

        errorBox.textContent =
            "Unable to retrieve land record. " +
            "Please check the Land ID.";

        container.appendChild(errorBox);

        handleError(error);
    }
}


// ==========================================
// 12. OWNERSHIP TRANSFER
// ==========================================

async function requestTransfer() {
    const landId = getLandId("transferId");
    const newOwner = input("newOwner");

    if (
        !landId ||
        !ethers.isAddress(newOwner)
    ) {
        showStatus(
            "Please enter a valid Land ID " +
            "and new owner address.",
            true
        );

        return;
    }

    await sendTransaction(
        (c) =>
            c.requestTransfer(
                landId,
                newOwner
            )
    );
}

// ==========================================
// 13. APPROVE TRANSFER
// ==========================================

async function approveTransfer() {
    const landId = getLandId("approveId");

    if (!landId) {
        showStatus(
            "Please enter a Land ID.",
            true
        );

        return;
    }

    await sendTransaction(
        (c) =>
            c.approveTransfer(landId)
    );
}

// ==========================================
// 14. REJECT TRANSFER
// ==========================================

async function rejectTransfer() {
    const landId = getLandId("approveId");

    if (!landId) {
        showStatus(
            "Please enter a Land ID.",
            true
        );

        return;
    }

    await sendTransaction(
        (c) =>
            c.rejectTransfer(landId)
    );
}

// ==========================================
// 15. OWNERSHIP HISTORY
// UPPERCASE + ENTER KEY
// ==========================================


/* ==========================================
   15. OWNERSHIP HISTORY - TIMELINE UI
========================================== */

// Create a DOM element with optional class/text
function historyElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = String(text);
    }

    return element;
}

// Format blockchain timestamp
function formatHistoryDate(timestamp) {
    if (
        timestamp === null ||
        timestamp === undefined ||
        timestamp === ""
    ) {
        return "Date unavailable";
    }

    const seconds = Number(timestamp);

    if (!Number.isFinite(seconds) || seconds <= 0) {
        return "Date unavailable";
    }

    const date = new Date(seconds * 1000);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    });
}

// Create an icon placeholder for Lucide
function historyIcon(name) {
    const icon = document.createElement("i");
    icon.setAttribute("data-lucide", name);
    return icon;
}

// Create Copy button for full wallet address
function createHistoryCopyButton(address) {
    const button = historyElement(
        "button",
        "history-copy-btn"
    );

    button.type = "button";
    button.setAttribute(
        "aria-label",
        "Copy wallet address"
    );

    button.appendChild(historyIcon("copy"));

    const buttonText = historyElement(
        "span",
        "",
        "Copy"
    );

    button.appendChild(buttonText);

    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(address);

            buttonText.textContent = "Copied!";
            button.classList.add("copied");

        } catch (error) {
            showStatus(
                "Could not copy wallet address.",
                true
            );
        }
    });

    return button;
}

// Display empty or error state
function showHistoryMessage(message, isError = false) {
    const container = $("historyResult");

    container.replaceChildren();

    const empty = historyElement(
        "div",
        isError
            ? "history-empty history-error"
            : "history-empty"
    );

    empty.appendChild(
        historyIcon(isError ? "alert-circle" : "history")
    );

    empty.appendChild(
        historyElement("p", "", message)
    );

    if (!isError) {
        empty.appendChild(
            historyElement(
                "span",
                "",
                "Enter a Land ID to view ownership records."
            )
        );
    }

    container.appendChild(empty);

    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// Render ownership records as a timeline
function displayOwnershipTimeline(landId, records) {
    const container = $("historyResult");

    container.replaceChildren();

    if (records.length === 0) {
        showHistoryMessage(
            "No ownership history found."
        );
        return;
    }

    // Header
    const header = historyElement(
        "div",
        "history-card-header"
    );

    const heading = historyElement(
        "div",
        "history-heading"
    );

    const headingIcon = historyElement(
        "div",
        "history-heading-icon"
    );

    headingIcon.appendChild(
        historyIcon("history")
    );

    const headingText = historyElement(
        "div",
        "history-heading-text"
    );

    headingText.appendChild(
        historyElement(
            "h3",
            "",
            "Ownership Timeline"
        )
    );

    headingText.appendChild(
        historyElement(
            "p",
            "",
            records.length +
            " ownership record(s) on blockchain"
        )
    );

    heading.appendChild(headingIcon);
    heading.appendChild(headingText);

    const landBadge = historyElement(
        "span",
        "history-land-badge",
        landId
    );

    header.appendChild(heading);
    header.appendChild(landBadge);

    container.appendChild(header);

    // Timeline: newest record first.
    // API history is expected in chronological order.
    const timeline = historyElement(
        "div",
        "ownership-timeline"
    );

    const reversedRecords = [...records].reverse();

    reversedRecords.forEach((record, index) => {
        const isLatest = index === 0;
        const originalIndex =
            records.length - index;

        const item = historyElement(
            "div",
            "timeline-item" +
            (isLatest ? " latest" : "")
        );

        // Timeline marker
        const marker = historyElement(
            "div",
            "timeline-marker"
        );

        marker.appendChild(
            historyIcon(
                isLatest
                    ? "check-circle-2"
                    : "circle"
            )
        );

        // Main content
        const content = historyElement(
            "div",
            "timeline-content"
        );

        const top = historyElement(
            "div",
            "timeline-top"
        );

        top.appendChild(
            historyElement(
                "strong",
                "timeline-title",
                isLatest
                    ? "Current Owner"
                    : "Previous Owner"
            )
        );

        if (isLatest) {
            top.appendChild(
                historyElement(
                    "span",
                    "timeline-latest-badge",
                    "Latest"
                )
            );
        }

        content.appendChild(top);

        content.appendChild(
            historyElement(
                "p",
                "timeline-record-number",
                "Ownership Record #" + originalIndex
            )
        );

        // Wallet address + Copy
        const ownerRow = historyElement(
            "div",
            "timeline-owner-row"
        );

        const ownerAddress =
            typeof record.owner === "string"
                ? record.owner
                : "";

        const wallet = historyElement(
            "span",
            "timeline-wallet",
            ownerAddress
                ? shortenAddress(ownerAddress)
                : "Unknown owner"
        );

        wallet.title = ownerAddress;

        ownerRow.appendChild(wallet);

        if (ownerAddress) {
            ownerRow.appendChild(
                createHistoryCopyButton(ownerAddress)
            );
        }

        content.appendChild(ownerRow);

        // Recorded date
        const dateRow = historyElement(
            "div",
            "timeline-date"
        );

        dateRow.appendChild(
            historyIcon("calendar-clock")
        );

        dateRow.appendChild(
            historyElement(
                "span",
                "",
                formatHistoryDate(record.timestamp)
            )
        );

        content.appendChild(dateRow);

        item.appendChild(marker);
        item.appendChild(content);

        timeline.appendChild(item);
    });

    container.appendChild(timeline);

    // Turn placeholders into Lucide SVG icons
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// Search actual history through existing Flask API
async function viewHistory() {
    try {
        const landId = getLandId("historyId");

        if (!landId) {
            showHistoryMessage(
                "Please enter a Land ID.",
                true
            );

            throw new Error(
                "Please enter a Land ID."
            );
        }

        showStatus(
            "Loading ownership history..."
        );

        const data = await fetchApi(
            "/lands/" +
            encodeURIComponent(landId) +
            "/history"
        );

        if (!Array.isArray(data.history)) {
            throw new Error(
                "Invalid ownership history response " +
                "from Flask API."
            );
        }

        displayOwnershipTimeline(
            landId,
            data.history
        );

        showStatus(
            "Ownership history loaded successfully!"
        );

    } catch (error) {
        // Keep the specific empty-input message;
        // show a generic result error otherwise.
        if (getLandId("historyId")) {
            showHistoryMessage(
                "Unable to load ownership history.",
                true
            );
        }

        handleError(error);
    }
}


// ==========================================
// 16. BUTTON EVENT LISTENERS
// ==========================================

$("connectWallet").addEventListener(
    "click",
    connectWallet
);

$("registerBtn").addEventListener(
    "click",
    registerLand
);

$("searchBtn").addEventListener(
    "click",
    searchLand
);

$("requestBtn").addEventListener(
    "click",
    requestTransfer
);

$("approveBtn").addEventListener(
    "click",
    approveTransfer
);

$("rejectBtn").addEventListener(
    "click",
    rejectTransfer
);

$("historyBtn").addEventListener(
    "click",
    viewHistory
);

// ==========================================
// 17. ENTER KEY SUPPORT
// ==========================================

// Land Search: press Enter to search
$("searchId").addEventListener(
    "keydown",
    (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            searchLand();
        }
    }
);

// Transaction History: press Enter
$("historyId").addEventListener(
    "keydown",
    (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            viewHistory();
        }
    }
);

// ==========================================
// 18. NORMALIZE LAND ID ON BLUR
// ==========================================

// Automatically convert Land ID to uppercase
// when user leaves the field.

[
    "landId",
    "searchId",
    "transferId",
    "approveId",
    "historyId"
].forEach((id) => {
    const element = $(id);

    if (element) {
        element.addEventListener(
            "blur",
            () => {
                element.value =
                    normalizeLandId(
                        element.value
                    );
            }
        );
    }
});

// ==========================================
// 19. RESET WALLET CONNECTION
// ==========================================

function resetConnection(showMessage = true) {
    provider = null;
    signer = null;
    contract = null;

    $("walletAddress").textContent =
        "Wallet not connected";

    $("connectionStatus").textContent =
        "Not connected";

    [
        "totalLands",
        "totalApproved",
        "totalPending",
        "currentBlock"
    ].forEach((id) => {
        $(id).textContent = "—";
    });

   
$("landResult").innerHTML = `
    <div class="property-empty">
        <i data-lucide="search"></i>
        <p>No land selected.</p>
        <span>
            Search by Land ID to view property details.
        </span>
    </div>
`;

if (window.lucide) {
    window.lucide.createIcons();
}


    showHistoryMessage("No history loaded.");

    if (showMessage) {
        showStatus(
            "Wallet or network changed. " +
            "Please reconnect."
        );
    }
}

// ==========================================
// 20. METAMASK ACCOUNT / NETWORK CHANGES
// ==========================================

if (window.ethereum) {
    window.ethereum.on(
        "accountsChanged",
        () => resetConnection()
    );

    window.ethereum.on(
        "chainChanged",
        () => resetConnection()
    );
}

// ==========================================
// 21. START APPLICATION
// ==========================================

openPage("dashboard");
// ==========================================
// INITIALIZE LUCIDE ICONS
// ==========================================

if (window.lucide) {
    window.lucide.createIcons();
}