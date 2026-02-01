# Canon User Manual

**Engineering Standards Template & Rule Engine**

Canon is a developer tool designed to help engineering teams define, valid, and enforce non-functional standards (like error handling, logging, and security) across their codebase. It bridges the gap between written policy documents and automated enforcement.

![Canon CLI Demo](/Users/rahuljaiswal/.gemini/antigravity/brain/42d036c7-11d7-4244-a3b4-01662a6e66a8/canon_cli_demo_1769954190797.png)

---

## 📚 Table of Contents
1. [Installation](#1-installation)
2. [Getting Started](#2-getting-started)
3. [Core Concepts](#3-core-concepts)
4. [Managing Rules](#4-managing-rules)
5. [Generating Documentation](#5-generating-documentation)
6. [CI/CD Integration](#6-cicd-integration)
7. [Configuration](#7-configuration)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. Installation

### Global Installation
The easiest way to use Canon is to install the CLI tool globally.

```bash
# If publishing to a registry
npm install -g @canon/cli @canon/ci

# Or if developing locally (from the project root)
npm link
```

### Verification
Verify that the installation was successful:

```bash
canon --version
canon-ci --version
```

---

## 2. Getting Started

### Initialize a Repository
Start by creating a dedicated directory for your engineering standards.

```bash
mkdir my-standards
cd my-standards
canon init
```

*Terminal Output:*
```text
- Initializing Canon repository...
✔ Canon repository initialized successfully!

Next steps:
  1. Set your OpenAI API key: export OPENAI_API_KEY=your-key
  2. Add your first rule: canon add-rule
  3. View the documentation: cat README.md
```

This will generate the following structure:
*   `canon.config.json`: Main configuration file.
*   `rules/`: Directories for your rules (`api`, `service`, `module`, `job`).
*   `README.md`: Documentation for your standards repo.

### Set Up AI Provider
Canon uses AI (OpenAI/Claude) to convert natural language into structured rules. You must set your API key to use the `add-rule` feature.

```bash
# For OpenAI (Recommended)
export OPENAI_API_KEY=sk-your-api-key-here
```

---

## 3. Core Concepts

### The Rule
A **Rule** is the fundamental unit of Canon. It represents a single engineering standard.

*   **ID**: Unique identifier (e.g., `api-error-001`).
*   **Scope**: Where it applies (`api`, `service`, `module`, `job`).
*   **Concern**: The domain (`error-handling`, `logging`, `security`, etc.).
*   **Requirements**: Specific, testable conditions the rule imposes.
*   **Examples**: Valid and invalid code snippets to guide developers (and AI agents).

### The Repository
Your Canon repository is the "Source of Truth" for engineering standards. It is version-controlled via Git, allowing you to treat standards as code.

---

## 4. Managing Rules

### ➕ Adding a Rule
The magic of Canon is turning plain English into structured rules.

```bash
canon add-rule
```

**Example inputs:**
*   *"All API error responses must return a JSON object with `error_code`, `message`, and `trace_id` fields."*
*   *"Services must have a `/health/live` endpoint that returns a 200 OK status."*
*   *"Do not use `console.log` in production code; use a structured logger instead."*

Canon will:
1.  Parse your intent using AI.
2.  Ask clarifying questions if needed.
3.  Generate a valid Rule object.
4.  Validate it against the schema.
5.  Save it to the correct directory (e.g., `rules/api/api-error-001.yaml`).

### 🔍 Listing Rules
See what standards are currently defined.

```bash
# List all rules
canon list
```

*Terminal Output:*
```text
📋 Rules (1 total)

  API
    ✅ api-error-001
       Structured API Error Response
       error · error-handling · 1 requirements

──────────────────────────────────────────────────
  Status: ⚪ draft · 🔵 review · 🟢 approved · ✅ enforced · ⚫ deprecated
```

### 📋 Viewing Rule Details
Get the full specification of a rule.

```bash
canon show api-error-001
```

*Terminal Output:*
```text
📋 Rule: api-error-001

────────────────────────────────────────────────────────────
Name:         Structured API Error Response
Scope:        api
Lifecycle:    error
Concern:      error-handling
Status:       ✅ Enforced
Severity:     ❌ Error
Mandatory:    Yes
Version:      1.0.0
Owner:        platform-team
Tags:         #api #error-handling
────────────────────────────────────────────────────────────
Description:
  Every API must return structured error responses with standardized fields.
────────────────────────────────────────────────────────────
Requirements:
  ● req-error-key [field]
     Must include 'error_code' key
────────────────────────────────────────────────────────────
Examples:
  ✓ Valid response
     ```
     { "error_code": "NOT_FOUND" }
     ```
────────────────────────────────────────────────────────────
```

### ✅ Validating Rules
Ensure your rule definitions themselves are valid (schema checks, complete metadata, no conflicts).

```bash
canon validate
```

*Terminal Output:*
```text
📋 Validating 1 rule(s)...

✅ api-error-001
  ℹ️  examples: Consider adding an invalid example to show what to avoid

──────────────────────────────────────────────────

Summary:
  ✅ 1 passed

✅ Validation passed.
```

### 📦 Publishing Versions
When you are ready to "ship" a new set of standards to your team:

```bash
# Bump patch version (0.1.0 -> 0.1.1)
canon publish --patch -m "Fixed typo in error rule"

# Bump minor version (0.1.0 -> 0.2.0)
canon publish --minor -m "Added new security rules"
```

This updates the `CHANGELOG.md` and creates a Git tag.

---

## 5. Generating Documentation

Canon can automatically generate a beautiful Markdown documentation site from your rules.

```bash
# Generate docs in default ./docs folder
canon docs

# Output to specific folder
canon docs -o ./public/standards

# Push to a remote repository (e.g. GitHub Wiki or Pages)
canon docs --repo https://github.com/org/standards-wiki.git --push --clean
```

This is perfect for keeping your Engineering Handbook in sync with your actual rules.

---

## 6. CI/CD Integration

The `@canon/ci` package provides the `canon-ci` tool, which enforces your rules against your actual application code.

### Running Manually

```bash
# Validate code in the ./src directory against rules in ./my-standards/rules
canon-ci --rules ./my-standards/rules --path ./src
```

### GitHub Actions
Add this to your `.github/workflows/ci.yml`:

```yaml
steps:
  - uses: actions/checkout@v4
  
  - name: Checkout Standards
    uses: actions/checkout@v4
    with:
      repository: my-org/engineering-standards
      path: standards

  - name: Validate Standards
    uses: my-org/canon/packages/ci@v1  # or install global tool
    with:
      rules-path: ./standards/rules
      artifacts-path: ./src
      format: github
```

### Output Formats
*   `text` (default): Human-readable CLI output.
*   `json`: For machine parsing.
*   `github`: Annotations for GitHub PRs.
*   `junit`: XML report for Jenkins/GitLab.

---

## 7. Configuration

The `canon.config.json` file controls the behavior of the repository.

```json
{
  "name": "my-standards",
  "version": "1.0.0",
  "ai": {
    "provider": "openai",
    "model": "gpt-4-turbo-preview"
  },
  "repository": {
    "type": "git"
  }
}
```

---

## 8. Troubleshooting

**Q: `canon add-rule` fails with an authentication error.**
A: Ensure `OPENAI_API_KEY` is set in your environment variables.

**Q: `canon import` or build errors?**
A: Ensure you are using Node.js 20+.

**Q: The AI isn't understanding my rule.**
A: Try to be more specific. Mention the *context* (API vs Service) and the *exact requirement* (e.g., "Must have field X" instead of "Should be good").

**Q: How do I manually edit a rule?**
A: Rules are just YAML files in the `rules/` directory. You can edit them with any text editor. Run `canon validate` afterwards to ensure they are still valid.
