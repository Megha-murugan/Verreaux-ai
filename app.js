// app.js
// ============================================================
// SECTION 1: TOKENIZER
// Breaks raw source code into structured line-by-line tokens.
// Every rule reads from this token array.
// ============================================================

function tokenizeCode(sourceCode) {
  const rawLines = sourceCode.split("\n");
  const tokens = [];

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const trimmed = raw.trim();
    const lineNumber = i + 1;

    // Calculate indent level
    // We detect the indent unit dynamically (could be 2, 4, or tab)
    const leadingWhitespace = raw.match(/^(\s*)/)[1];
    const spaces = leadingWhitespace.replace(/\t/g, "    ").length; // treat tab as 4 spaces

    tokens.push({
      lineNumber: lineNumber,
      raw: raw,
      trimmed: trimmed,
      indentSpaces: spaces,
      isEmpty: trimmed === "",
      isComment: trimmed.startsWith("#"),
      isInlineComment: trimmed.includes("#") && !trimmed.startsWith("#")
    });
  }

  return tokens;
}

// ============================================================
// SECTION 2: DETECT INDENT UNIT
// Figures out whether the code uses 2 spaces, 4 spaces, or tabs.
// This is critical for nesting detection to work on any code.
// ============================================================

function detectIndentUnit(tokens) {
  // Look at all non-empty, non-comment lines
  // Find the smallest non-zero indent
  let smallestIndent = Infinity;

  for (const token of tokens) {
    if (token.isEmpty || token.isComment) continue;
    if (token.indentSpaces > 0 && token.indentSpaces < smallestIndent) {
      smallestIndent = token.indentSpaces;
    }
  }

  // If we never found any indented line, default to 4
  if (smallestIndent === Infinity) return 4;

  return smallestIndent;
}

// ============================================================
// SECTION 3: EXTRACT STRUCTURES
// Walks through tokens and pulls out:
//   - All variable assignments
//   - All function definitions (with start/end lines)
//   - All loops (for/while) with their nesting depth
//   - All if/elif/else blocks
// This is generic. It does not care WHAT the variables or
// functions are named. It just finds the patterns.
// ============================================================

function extractStructures(tokens, indentUnit) {
  const structures = {
    variables: [],      // every assignment found
    functions: [],      // every def block found
    loops: [],          // every for/while found
    conditionals: []    // every if/elif/else found
  };

  // ── Find all function definitions and their line ranges ──
  // A function starts at "def name(..." and ends when
  // indentation returns to the same level or lower,
  // or when another def at the same level appears,
  // or at end of file.

  const funcStarts = [];
  for (const token of tokens) {
    if (token.isComment || token.isEmpty) continue;
    if (token.trimmed.startsWith("def ") && token.trimmed.includes("(")) {
      funcStarts.push(token);
    }
  }

  for (let f = 0; f < funcStarts.length; f++) {
    const funcToken = funcStarts[f];
    const funcIndent = funcToken.indentSpaces;

    // Extract function name: "def my_func(args):" → "my_func"
    let funcName = funcToken.trimmed.replace("def ", "");
    funcName = funcName.split("(")[0].trim();

    let endLine = tokens[tokens.length - 1].lineNumber; // default to end of file

    // Walk forward from the next line to find where this function ends
    let foundEnd = false;
    for (let i = funcToken.lineNumber; i < tokens.length; i++) {
      const t = tokens[i]; // note: tokens are 0-indexed, lineNumber is 1-indexed
      if (t.isEmpty || t.isComment) continue;

      // If we find a non-empty line at the SAME or LESSER indent as the def line,
      // that means the function body has ended
      if (t.indentSpaces <= funcIndent && t.lineNumber > funcToken.lineNumber) {
        endLine = t.lineNumber - 1;
        foundEnd = true;
        break;
      }
    }

    structures.functions.push({
      name: funcName,
      startLine: funcToken.lineNumber,
      endLine: endLine,
      indentLevel: funcIndent
    });
  }

  // ── Find all variable assignments ──
  // Pattern: <identifier> = <something>
  // Exclude: ==, +=, -=, *=, /= (these are not simple assignments for our purposes)
  // Exclude: lines starting with def, class, return, import, from
  // Exclude: comments

  for (const token of tokens) {
    if (token.isEmpty || token.isComment) continue;
    const line = token.trimmed;

    // Skip lines that are not assignments
    if (line.startsWith("def ") || line.startsWith("class ") ||
        line.startsWith("return") || line.startsWith("import ") ||
        line.startsWith("from ") || line.startsWith("if ") ||
        line.startsWith("elif ") || line.startsWith("else") ||
        line.startsWith("for ") || line.startsWith("while ") ||
        line.startsWith("print") || line.startsWith("#") ||
        line.startsWith("pass") || line.startsWith("break") ||
        line.startsWith("continue") || line.startsWith("raise") ||
        line.startsWith("try") || line.startsWith("except") ||
        line.startsWith("finally") || line.startsWith("with ") ||
        line.startsWith("yield") || line.startsWith("assert") ||
        line.startsWith("del ") || line.startsWith("global ") ||
        line.startsWith("nonlocal ") || line.startsWith("lambda")) continue;

    // Check for simple assignment: must have = but not ==, !=, <=, >=, +=, -=, *=, /=
    // We look for a standalone = sign
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;

    // Make sure it's not ==, !=, <=, >=
    const charBefore = eqIndex > 0 ? line[eqIndex - 1] : "";
    const charAfter = eqIndex < line.length - 1 ? line[eqIndex + 1] : "";
    if (charAfter === "=" || charBefore === "!" || charBefore === "<" ||
        charBefore === ">" || charBefore === "+" || charBefore === "-" ||
        charBefore === "*" || charBefore === "/") continue;

    // Extract left side (the variable name)
    const leftSide = line.substring(0, eqIndex).trim();

    // Skip if left side is not a simple identifier
    // Valid: x, my_var, total
    // Invalid: obj.attr, arr[0], (a, b) — tuple unpacking is complex, skip it
    if (leftSide.includes(".") || leftSide.includes("[") ||
        leftSide.includes("(") || leftSide.includes(",") ||
        leftSide.includes(" ") || leftSide === "") continue;

    // Valid identifier check: starts with letter or underscore, rest is alphanumeric or underscore
    const validIdentifier = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
    if (!validIdentifier.test(leftSide)) continue;

    structures.variables.push({
      name: leftSide,
      lineNumber: token.lineNumber,
      trimmed: line
    });
  }

  // ── Find all loops ──
  for (const token of tokens) {
    if (token.isEmpty || token.isComment) continue;
    const line = token.trimmed;

    if (line.startsWith("for ") || line.startsWith("while ")) {
      const nestingDepth = Math.floor(token.indentSpaces / indentUnit);

      structures.loops.push({
        type: line.startsWith("for") ? "for" : "while",
        lineNumber: token.lineNumber,
        trimmed: line,
        indentSpaces: token.indentSpaces,
        nestingDepth: nestingDepth
      });
    }
  }

  // ── Find all conditionals ──
  for (const token of tokens) {
    if (token.isEmpty || token.isComment) continue;
    const line = token.trimmed;

    if (line.startsWith("if ") || line.startsWith("elif ") || line === "else:") {
      structures.conditionals.push({
        type: line.startsWith("if") ? "if" : line.startsWith("elif") ? "elif" : "else",
        lineNumber: token.lineNumber,
        trimmed: line,
        indentSpaces: token.indentSpaces,
        nestingDepth: Math.floor(token.indentSpaces / indentUnit)
      });
    }
  }

  return structures;
}

// ============================================================
// SECTION 4: RULES
// Each rule is a standalone function.
// Input: tokens, structures, indentUnit, raw source code
// Output: an array of issue objects (may be empty)
// ============================================================

// ── RULE 1: Unused Variables ──────────────────────────────
// Detects any variable that is assigned but never referenced
// anywhere else in the code. Works on ANY variable name.

function ruleUnusedVariables(tokens, structures) {
  const issues = [];

  // Python keywords and builtins that should not be flagged
  // even if they look like assignments (e.g. someone does "list = []")
  const pythonKeywords = [
    "self", "cls", "True", "False", "None",
    "_"  // underscore is conventionally used as a throwaway variable
  ];

  for (const variable of structures.variables) {
    // Skip if it's a keyword or conventional throwaway
    if (pythonKeywords.includes(variable.name)) continue;

    // Skip loop variables — they are handled differently
    // (e.g., "for i in range(10)" assigns i, but we detect that in the loop rules)
    let isLoopVar = false;
    for (const loop of structures.loops) {
      if (loop.type === "for") {
        // Extract loop variable: "for x in ..." → "x"
        // "for i, val in enumerate(...):" → "i", "val"
        const afterFor = loop.trimmed.replace("for ", "").split(" in ")[0].trim();
        const loopVars = afterFor.split(",").map(v => v.trim());
        if (loopVars.includes(variable.name) && loop.lineNumber === variable.lineNumber) {
          isLoopVar = true;
          break;
        }
      }
    }
    if (isLoopVar) continue;

    // Now scan ALL lines (except the assignment line) for any use of this variable
    let usageCount = 0;

    for (const token of tokens) {
      if (token.lineNumber === variable.lineNumber) continue; // skip the declaration line
      if (token.isEmpty || token.isComment) continue;

      // Use word boundary regex to match the exact variable name
      // This prevents "temp" from matching "temperature"
      const regex = new RegExp("\\b" + variable.name + "\\b");
      if (regex.test(token.trimmed)) {
        usageCount++;
      }
    }

    if (usageCount === 0) {
      issues.push({
        type: "Unused Variable",
        lineNumber: String(variable.lineNumber),
        severity: "Low",
        ruleName: "Unused Variable Rule",
        explanation:
          "The variable '" + variable.name + "' is assigned on line " + variable.lineNumber +
          " but is never referenced anywhere else in the code. " +
          "Unused variables clutter the code, reduce readability, and may indicate leftover or incomplete logic.",
        suggestedAction:
          "Remove the declaration of '" + variable.name + "' if it serves no purpose. " +
          "If it was meant to be used later, complete that logic or remove the placeholder."
      });
    }
  }

  return issues;
}

// ── RULE 2: Redundant Loop (executes only once) ──────────
// Detects any for loop that iterates over range(1),
// range(0,1), or any single-element literal like [value].
// Works on any code — no hardcoded assumptions.

function ruleRedundantLoop(tokens, structures) {
  const issues = [];

  for (const loop of structures.loops) {
    if (loop.type !== "for") continue;

    const line = loop.trimmed;
    let isRedundant = false;
    let reason = "";

    // Case 1: range(1) — iterates exactly once
    if (line.includes("range(1)")) {
      isRedundant = true;
      reason = "The loop uses range(1), which produces only a single iteration (i = 0). A loop that runs exactly once does not serve the purpose of iteration and adds unnecessary overhead.";
    }

    // Case 2: range(0, 1) — same as range(1)
    if (line.includes("range(0, 1)") || line.includes("range(0,1)")) {
      isRedundant = true;
      reason = "The loop uses range(0, 1), which is equivalent to range(1) and produces only a single iteration. This loop runs exactly once and is unnecessary.";
    }

    // Case 3: iterating over a single-element list literal like [5] or ["hello"]
    // Pattern: "for x in [<single item>]:"
    const singleElementMatch = line.match(/in\s+\[([^\[\],]+)\]\s*:/);
    if (singleElementMatch) {
      isRedundant = true;
      reason = "The loop iterates over a single-element list literal [" + singleElementMatch[1].trim() + "]. A loop over one item is redundant — just use the value directly.";
    }

    if (isRedundant) {
      issues.push({
        type: "Inefficient Loop Usage",
        lineNumber: String(loop.lineNumber),
        severity: "Medium",
        ruleName: "Redundant Loop Rule",
        explanation: reason,
        suggestedAction:
          "Remove this loop and use the single value or computation directly in place of the loop body."
      });
    }
  }

  return issues;
}

// ── RULE 3: Excessive Nesting Depth ──────────────────────
// Detects when code goes deeper than MAX_DEPTH levels.
// Counts nesting from loops AND conditionals combined.
// Works on any code structure — loops inside ifs, ifs inside loops, etc.

function ruleNestingDepth(tokens, structures, indentUnit) {
  const issues = [];
  const MAX_DEPTH = 3; // flag anything deeper than 3 levels

  let currentDeepBlock = null; // tracks a contiguous block of over-nested code

  for (const token of tokens) {
    if (token.isEmpty || token.isComment) continue;

    const depth = Math.floor(token.indentSpaces / indentUnit);

    if (depth > MAX_DEPTH) {
      if (currentDeepBlock === null) {
        // Start a new deep block
        currentDeepBlock = {
          startLine: token.lineNumber,
          endLine: token.lineNumber
        };
      } else {
        // Extend the current deep block
        currentDeepBlock.endLine = token.lineNumber;
      }
    } else {
      // We've exited a deep block — flag it if one was open
      if (currentDeepBlock !== null) {
        issues.push(createNestingIssue(currentDeepBlock, MAX_DEPTH));
        currentDeepBlock = null;
      }
    }
  }

  // If file ends while still inside a deep block
  if (currentDeepBlock !== null) {
    issues.push(createNestingIssue(currentDeepBlock, MAX_DEPTH));
  }

  return issues;
}

function createNestingIssue(block, maxDepth) {
  const lineRef = block.startLine === block.endLine
    ? String(block.startLine)
    : block.startLine + "–" + block.endLine;

  return {
    type: "Deep Nesting",
    lineNumber: lineRef,
    severity: "Medium",
    ruleName: "Maximum Nesting Depth Rule",
    explanation:
      "The code between lines " + block.startLine + " and " + block.endLine +
      " is nested more than " + maxDepth + " levels deep. " +
      "Deeply nested code is harder to read, test, and maintain. " +
      "It often signals that the logic can be restructured or extracted into smaller functions.",
    suggestedAction:
      "Refactor the deeply nested block by extracting the inner logic into a separate helper function, " +
      "or restructure the conditions using early returns or guard clauses to flatten the nesting."
  };
}

// ── RULE 4: Overly Long Functions ────────────────────────
// Detects any function whose body exceeds MAX_LINES.
// Counts only non-empty, non-comment lines inside the function.
// Works on any function name and any length.

function ruleFunctionLength(tokens, structures) {
  const issues = [];
  const MAX_LINES = 30;

  for (const func of structures.functions) {
    // Count meaningful lines (skip blank lines and pure comment lines)
    let meaningfulLines = 0;

    for (const token of tokens) {
      if (token.lineNumber < func.startLine || token.lineNumber > func.endLine) continue;
      if (token.isEmpty || token.isComment) continue;
      meaningfulLines++;
    }

    // Subtract 1 for the "def" line itself — we only care about the body
    meaningfulLines -= 1;

    if (meaningfulLines > MAX_LINES) {
      issues.push({
        type: "Overly Long Function",
        lineNumber: String(func.startLine),
        severity: "Medium",
        ruleName: "Function Length Rule",
        explanation:
          "The function '" + func.name + "' contains " + meaningfulLines +
          " lines of logic (excluding blanks and comments), which exceeds the recommended maximum of " + MAX_LINES + " lines. " +
          "Long functions are difficult to read, test in isolation, and debug.",
        suggestedAction:
          "Break '" + func.name + "' into smaller focused functions. " +
          "Each smaller function should handle one clearly defined task and be independently testable."
      });
    }
  }

  return issues;
}

// ── RULE 5: Using range(len(...)) ─────────────────────────
// Detects the anti-pattern "for i in range(len(x))"
// In Python, iterating directly over the collection is preferred
// unless the index is actually needed elsewhere.
// Works on ANY collection name — not just "data".

function ruleRangeLenUsage(tokens, structures) {
  const issues = [];

  for (const loop of structures.loops) {
    if (loop.type !== "for") continue;

    const line = loop.trimmed;

    // Match pattern: range(len(<anything>))
    const match = line.match(/range\(len\((\w+)\)\)/);
    if (!match) continue;

    const collectionName = match[1]; // the variable being iterated, e.g. "data", "myList", etc.

    // Extract the loop variable: "for i in range(len(data)):" → "i"
    const loopVarMatch = line.match(/^for\s+(\w+)\s+in\s+/);
    if (!loopVarMatch) continue;
    const loopVar = loopVarMatch[1]; // e.g. "i"

    // Now check: is the loop variable ONLY used as an index into the collection?
    // If the loop var is used for something OTHER than collection[loopVar],
    // then range(len()) might actually be intentional. Don't flag it in that case.
    let usedForNonIndexing = false;

    // Find the loop body (lines after the loop line that are more indented)
    const loopIndent = loop.indentSpaces;
    let bodyLines = [];

    let pastLoop = false;
    for (const token of tokens) {
      if (token.lineNumber <= loop.lineNumber) continue;
      if (token.isEmpty || token.isComment) continue;

      if (token.indentSpaces > loopIndent) {
        bodyLines.push(token);
      } else {
        break; // left the loop body
      }
    }

    // Check each body line for usage of the loop variable
    for (const bodyToken of bodyLines) {
      const regex = new RegExp("\\b" + loopVar + "\\b", "g");
      const matches = bodyToken.trimmed.match(regex);
      if (!matches) continue;

      // For each occurrence, check if it's inside collectionName[loopVar]
      // If it appears anywhere else, it's a non-index usage
      const indexPattern = new RegExp(collectionName + "\\s*\\[\\s*" + loopVar + "\\s*\\]");
      const lineHasIndexUsage = indexPattern.test(bodyToken.trimmed);

      // Count total uses vs index uses
      const totalUses = matches.length;
      // Count how many times it appears as an index
      const indexMatches = bodyToken.trimmed.match(new RegExp(collectionName + "\\s*\\[\\s*" + loopVar + "\\s*\\]", "g"));
      const indexUses = indexMatches ? indexMatches.length : 0;

      if (totalUses > indexUses) {
        usedForNonIndexing = true;
        break;
      }
    }

    // Only flag if the loop variable is ONLY used for indexing
    // (meaning direct iteration would work as a drop-in replacement)
    if (!usedForNonIndexing) {
      issues.push({
        type: "Non-Idiomatic Loop",
        lineNumber: String(loop.lineNumber),
        severity: "Low",
        ruleName: "Range Len Rule",
        explanation:
          "The loop uses 'for " + loopVar + " in range(len(" + collectionName + "))' to iterate over '" + collectionName + "'. " +
          "In Python, when you only need the items themselves and not the index for other purposes, " +
          "iterating directly over the collection is cleaner, more readable, and more Pythonic.",
        suggestedAction:
          "Replace 'for " + loopVar + " in range(len(" + collectionName + "))' with 'for item in " + collectionName + "' " +
          "and replace '" + collectionName + "[" + loopVar + "]' with 'item' inside the loop body."
      });
    }
  }

  return issues;
}

// ── RULE 6: Unused Loop Variable ─────────────────────────
// If a for loop declares a variable but never uses it
// inside the loop body, flag it. The convention in Python
// is to use underscore _ for throwaway loop variables.

function ruleUnusedLoopVariable(tokens, structures) {
  const issues = [];

  for (const loop of structures.loops) {
    if (loop.type !== "for") continue;

    // Extract the loop variable(s)
    const afterFor = loop.trimmed.replace("for ", "").split(" in ")[0].trim();
    const loopVars = afterFor.split(",").map(v => v.trim());

    // Find the loop body
    const loopIndent = loop.indentSpaces;
    const bodyLines = [];

    for (const token of tokens) {
      if (token.lineNumber <= loop.lineNumber) continue;
      if (token.isEmpty || token.isComment) continue;

      if (token.indentSpaces > loopIndent) {
        bodyLines.push(token);
      } else {
        break;
      }
    }

    // Check each loop variable
    for (const varName of loopVars) {
      // Skip underscore — it's the conventional throwaway
      if (varName === "_") continue;

      let usedInBody = false;
      const regex = new RegExp("\\b" + varName + "\\b");

      for (const bodyToken of bodyLines) {
        if (regex.test(bodyToken.trimmed)) {
          usedInBody = true;
          break;
        }
      }

      if (!usedInBody) {
        issues.push({
          type: "Unused Loop Variable",
          lineNumber: String(loop.lineNumber),
          severity: "Low",
          ruleName: "Unused Loop Variable Rule",
          explanation:
            "The loop variable '" + varName + "' is declared in the for loop on line " + loop.lineNumber +
            " but is never used inside the loop body. " +
            "This makes the code confusing — readers expect loop variables to be meaningful.",
          suggestedAction:
            "If you do not need this variable, replace '" + varName + "' with an underscore '_' to signal that it is intentionally unused. " +
            "For example: 'for _ in range(...)'. If you do need it, use it inside the loop."
        });
      }
    }
  }

  return issues;
}

// ============================================================
// SECTION 5: ANALYZER
// Runs the tokenizer, extractor, and all rules.
// Returns the final array of issues ready for Person B.
// ============================================================

function analyzeCode(sourceCode) {
  // Step 1: Tokenize
  const tokens = tokenizeCode(sourceCode);

  // Step 2: Detect indent unit
  const indentUnit = detectIndentUnit(tokens);

  // Step 3: Extract all structures
  const structures = extractStructures(tokens, indentUnit);

  // Step 4: Run every rule
  let allIssues = [];
  allIssues = allIssues.concat(ruleUnusedVariables(tokens, structures));
  allIssues = allIssues.concat(ruleRedundantLoop(tokens, structures));
  allIssues = allIssues.concat(ruleNestingDepth(tokens, structures, indentUnit));
  allIssues = allIssues.concat(ruleFunctionLength(tokens, structures));
  allIssues = allIssues.concat(ruleRangeLenUsage(tokens, structures));
  allIssues = allIssues.concat(ruleUnusedLoopVariable(tokens, structures));

  // Step 5: Assign IDs and set initial human status
  allIssues = allIssues.map(function(issue, index) {
    return {
      id: index + 1,
      type: issue.type,
      lineNumber: issue.lineNumber,
      severity: issue.severity,
      ruleName: issue.ruleName,
      explanation: issue.explanation,
      suggestedAction: issue.suggestedAction,
      humanStatus: "Pending",
      rejectionReason: ""
    };
  });

  return allIssues;
}