// reporter.js
// Takes issue objects from Person A and builds HTML cards.
// Does not care HOW the issues were detected.
// Only cares about displaying them correctly.

function renderIssueCard(issue) {
  const severityClass = issue.severity.toLowerCase();

  return `
    <div class="issue-card severity-${severityClass}" id="card-${issue.id}">

      <div class="issue-header">
        <span class="issue-title">Issue ${issue.id}: ${issue.type}</span>
        <span class="severity-badge ${severityClass}">${issue.severity}</span>
      </div>

      <div class="meta">
        📍 Line: ${issue.lineNumber}
        &nbsp;&nbsp;|&nbsp;&nbsp;
        📏 Rule: ${issue.ruleName}
      </div>

      <div class="explanation">
        <strong>Explanation:</strong><br>${issue.explanation}
      </div>

      <div class="suggestion">
        💡 <strong>Suggested Action:</strong> ${issue.suggestedAction}
      </div>

      <div class="review-actions" id="actions-${issue.id}">
        <button class="btn-accept" onclick="handleAccept(${issue.id})">✔ Accept</button>
        <button class="btn-reject" onclick="handleReject(${issue.id})">✘ Reject</button>
        <span class="status-badge status-pending" id="status-${issue.id}">⏳ Pending</span>
      </div>

      <div class="rejection-input hidden" id="rejection-input-${issue.id}">
        <input type="text" id="rejection-reason-${issue.id}" placeholder="Type your reason for rejecting this suggestion...">
        <button class="btn-confirm-reject" onclick="confirmReject(${issue.id})">Confirm Rejection</button>
      </div>

    </div>
  `;
}

function renderFinalReport(issues) {
  let html = `<div class="final-report-header">
    <p>The following report reflects all human review decisions made on the flagged issues.</p>
  </div>`;

  issues.forEach(function(issue) {
    let decisionLabel = "";
    let decisionClass = "";
    let reasonHTML = "";

    if (issue.humanStatus === "Accepted") {
      decisionLabel = "✔ Accepted";
      decisionClass = "decision-accepted";
    } else if (issue.humanStatus === "Rejected") {
      decisionLabel = "✘ Rejected";
      decisionClass = "decision-rejected";
      if (issue.rejectionReason) {
        reasonHTML = `<div class="final-reason">Reviewer's Justification: "${issue.rejectionReason}"</div>`;
      }
    } else {
      decisionLabel = "⏳ Not Reviewed";
      decisionClass = "decision-pending";
    }

    html += `
      <div class="final-report-item">
        <div class="final-item-header">
          <span class="final-issue-label">Issue ${issue.id}: ${issue.type}</span>
          <span class="final-decision ${decisionClass}">${decisionLabel}</span>
        </div>
        <div class="final-meta">Line: ${issue.lineNumber} &nbsp;|&nbsp; Severity: ${issue.severity} &nbsp;|&nbsp; Rule: ${issue.ruleName}</div>
        <div class="final-explanation">${issue.explanation}</div>
        <div class="final-suggestion">💡 Suggestion: ${issue.suggestedAction}</div>
        ${reasonHTML}
      </div>
    `;
  });

  return html;
}