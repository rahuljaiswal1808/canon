#!/usr/bin/env node

import { parseArgs } from 'node:util';
import { createValidator } from './validators/artifact-validator.js';
import { createReporter } from './reporters/violation-reporter.js';

async function main() {
    const { values } = parseArgs({
        options: {
            rules: { type: 'string', short: 'r', default: './rules' },
            path: { type: 'string', short: 'p', default: './' },
            format: { type: 'string', short: 'f', default: 'text' },
            strict: { type: 'boolean', short: 's', default: false },
            help: { type: 'boolean', short: 'h', default: false },
        },
    });

    if (values.help) {
        console.log(`
Canon CI Validator

Usage: canon-ci [options]

Options:
  -r, --rules <path>   Path to rules directory (default: ./rules)
  -p, --path <path>    Path to artifacts to validate (default: ./)
  -f, --format <type>  Report format: text, json, github, junit (default: text)
  -s, --strict         Treat warnings as errors
  -h, --help           Show this help message

Examples:
  # Validate current directory against rules
  canon-ci -r ./canon-rules -p ./src

  # Generate GitHub Actions annotations
  canon-ci -f github

  # Generate JUnit report for CI
  canon-ci -f junit > report.xml
`);
        process.exit(0);
    }

    try {
        console.log('🔍 Canon CI Validator\n');

        const validator = createValidator({
            rulesPath: values.rules as string,
            artifactsPath: values.path as string,
        });

        console.log(`Loading rules from: ${values.rules}`);
        await validator.loadRules();
        console.log(`Loaded ${validator.getRules().length} rules\n`);

        console.log(`Validating artifacts in: ${values.path}\n`);
        const results = await validator.validateAll();

        const reporter = createReporter();
        const report = reporter.generateReport(results, {
            format: values.format as 'text' | 'json' | 'github' | 'junit',
            showPassing: true,
        });

        console.log(report);

        const summary = reporter.getSummary(results);

        // Exit code
        if (summary.failedFiles > 0) {
            process.exit(1);
        }

        if (values.strict && summary.warningCount > 0) {
            process.exit(1);
        }

        process.exit(0);
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error(`❌ Error: ${message}`);
        process.exit(1);
    }
}

main();
