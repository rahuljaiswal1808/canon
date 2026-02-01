# Canon

**Engineering Standards Template & Rule Engine**

Canon allows engineering teams to define, version, and enforce engineering standards across the development lifecycle.

## 🎯 Problem

Engineering teams repeatedly miss critical non-functional standards when building APIs and services:
- Error handling
- Logging
- Monitoring
- Security

Code reviews catch issues late, inconsistently, and don't scale to AI-generated code.

## ✨ Solution

Canon provides a centralized, machine-enforceable, versioned rule system that integrates with:
- **Developer IDE** (VS Code plugin) - development-time
- **CI/CD pipelines** (CI plugin) - delivery-time
- **AI agents** - generation-time

## 📦 Packages

| Package | Description |
|---------|-------------|
| `@canon/core` | Core engine - rule models, validation, AI parsing |
| `@canon/cli` | Command-line interface for rule management |
| `@canon/repository` | Git-backed rule storage and versioning |
| `@canon/templates` | Template generation from rules |
| `@canon/ci` | CI/CD integration for enforcement |

## 🚀 Quick Start

### Installation

```bash
# Install CLI globally
npm install -g @canon/cli

# Or use with npx
npx @canon/cli init
```

### Initialize a Rule Repository

```bash
# Create a new Canon repository
canon init my-rules
cd my-rules
```

### Add Your First Rule

```bash
# Set your OpenAI API key
export OPENAI_API_KEY=your-key

# Add a rule using natural language
canon add-rule
```

When prompted, describe your rule in natural language:
```
Every API must return structured error responses with error_code, message, and trace_id
```

Canon will convert this to a structured, enforceable rule.

### Validate Rules

```bash
# Validate all rules
canon validate

# Validate a specific rule
canon validate --rule api-error-001
```

### Publish Rules

```bash
# Publish with patch version bump
canon publish --patch -m "Added API error handling rules"

# Major version for breaking changes
canon publish --major -m "Updated error schema"
```

## 📂 Repository Structure

```
rules/
├── api/           # API-related rules
├── service/       # Service-level rules
├── module/        # Module/component rules
└── job/           # Background job rules
templates/         # Generated templates
metadata/          # Repository metadata
versions/          # Version history and changelog
canon.config.json  # Configuration file
```

## 🔧 CLI Commands

| Command | Description |
|---------|-------------|
| `canon init [dir]` | Initialize a new rule repository |
| `canon add-rule` | Add a new rule using natural language |
| `canon validate` | Validate rules |
| `canon list` | List all rules |
| `canon show <id>` | Show rule details |
| `canon publish` | Publish rules with version bump |

## 🔌 CI Integration

### GitHub Actions

```yaml
- name: Canon Validation
  uses: your-org/canon-ci@v1
  with:
    rules-path: ./rules
    artifacts-path: ./src
    format: github
```

### CLI

```bash
# Install CI package
npm install -g @canon/ci

# Run validation
canon-ci --rules ./rules --path ./src --format text
```

## 📋 Rule Model

Rules are defined in YAML format:

```yaml
id: api-error-001
name: Structured API Error Response
description: Every API must return structured error responses
scope: api          # api | service | module | job
lifecycle: error    # request | response | error | startup
concern: error-handling
status: enforced    # draft | review | approved | enforced | deprecated
severity: error     # error | warning | info
mandatory: true

requirements:
  - id: req-error-code
    description: Error response must include error_code
    type: field
    required: true

examples:
  - title: Correct error response
    valid: true
    code: |
      { "error_code": "USER_NOT_FOUND", "message": "..." }
```

## 🤖 AI Integration

Canon generates AI prompt templates from your rules:

```bash
# Generate templates
canon templates generate --type ai-prompt
```

Use in your AI workflows to ensure generated code follows your standards.

## 🛠️ Development

```bash
# Clone the repository
git clone https://github.com/your-org/canon.git
cd canon

# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test
```

## 📝 License

MIT
