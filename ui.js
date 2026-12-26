// ui.js
// Controls all user interaction.
// Connects the button clicks to the analyzer and the reporter.

let currentIssues = [];

// ── Main button: Run Code Review ──────────────────────────
document.getElementById("reviewBtn").addEventListener("click", function() {
  const code = document.getElementById("codeInput").value;

  if (code.trim() === "") {
    alert("Please paste some code into the input area first.");
    return;
  }

  // Run the analyzer (defined in app.js)
  currentIssues = analyzeCode(code);

  // Hide previous results
  hideEl("finalReport");

  // If zero issues found
  if (currentIssues.length === 0) {
    document.getElementById("reportContainer").innerHTML =
      `<div class="no-issues">✅ No issues detected. The code looks clean!</div>`;
    showEl("reportSection");
    hideEl("summaryBar");
    hideEl("finalizeBtn");
    return;
  }

  // Render all issue cards
  let html = "";
  currentIssues.forEach(function(issue) {
    html += renderIssueCard(issue);
  });
  document.getElementById("reportContainer").innerHTML = html;

  // Show sections
  showEl("reportSection");
  showEl("summaryBar");
  showEl("finalizeBtn");

  // Update summary
  updateSummary();
});

// ── Accept ────────────────────────────────────────────────
function handleAccept(issueId) {
  const issue = currentIssues.find(function(i) { return i.id === issueId; });
  if (!issue || issue.humanStatus !== "Pending") return;

  issue.humanStatus = "Accepted";

  // Update badge
  const badge = document.getElementById("status-" + issueId);
  badge.textContent = "✔ Accepted";
  badge.className = "status-badge status-accepted";

  // Disable buttons
  lockButtons(issueId);
  updateSummary();
}

// ── Reject: show the reason input first ───────────────────
function handleReject(issueId) {
  const issue = currentIssues.find(function(i) { return i.id === issueId; });
  if (!issue || issue.humanStatus !== "Pending") return;

  // Show the rejection reason input
  showEl("rejection-input-" + issueId);
  // Focus the input field
  document.getElementById("rejection-reason-" + issueId).focus();
}

// ── Confirm Rejection after typing reason ─────────────────
function confirmReject(issueId) {
  const reasonInput = document.getElementById("rejection-reason-" + issueId);
  const reason = reasonInput.value.trim();

  if (reason === "") {
    alert("Please type a reason explaining why you are rejecting this suggestion.");
    return;
  }

  const issue = currentIssues.find(function(i) { return i.id === issueId; });
  if (!issue) return;

  issue.humanStatus = "Rejected";
  issue.rejectionReason = reason;

  // Update badge
  const badge = document.getElementById("status-" + issueId);
  badge.textContent = "✘ Rejected";
  badge.className = "status-badge status-rejected";

  // Hide input, lock buttons
  hideEl("rejection-input-" + issueId);
  lockButtons(issueId);
  updateSummary();
}

// ── Finalize Report ───────────────────────────────────────
document.getElementById("finalizeBtn").addEventListener("click", function() {
  const html = renderFinalReport(currentIssues);
  document.getElementById("finalReportContent").innerHTML = html;
  showEl("finalReport");

  // Smooth scroll to the final report
  document.getElementById("finalReport").scrollIntoView({ behavior: "smooth", block: "start" });
});

// ── Helpers ───────────────────────────────────────────────

function lockButtons(issueId) {
  const container = document.getElementById("actions-" + issueId);
  const acceptBtn = container.querySelector(".btn-accept");
  const rejectBtn = container.querySelector(".btn-reject");
  acceptBtn.disabled = true;
  rejectBtn.disabled = true;
}

function showEl(id) {
  document.getElementById(id).classList.remove("hidden");
}

function hideEl(id) {
  document.getElementById(id).classList.add("hidden");
}

function updateSummary() {
  const total = currentIssues.length;
  const pending = currentIssues.filter(function(i) { return i.humanStatus === "Pending"; }).length;
  const accepted = currentIssues.filter(function(i) { return i.humanStatus === "Accepted"; }).length;
  const rejected = currentIssues.filter(function(i) { return i.humanStatus === "Rejected"; }).length;

  document.getElementById("totalCount").textContent = "📊 Total Issues: " + total;
  document.getElementById("pendingCount").textContent = "⏳ Pending: " + pending;
  document.getElementById("acceptedCount").textContent = "✔ Accepted: " + accepted;
  document.getElementById("rejectedCount").textContent = "✘ Rejected: " + rejected;
}