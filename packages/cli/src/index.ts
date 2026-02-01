#!/usr/bin/env node

import { Command } from 'commander';
import { initCommand } from './commands/init.js';
import { addRuleCommand } from './commands/add-rule.js';
import { validateCommand } from './commands/validate.js';
import { listCommand } from './commands/list.js';
import { showCommand } from './commands/show.js';
import { publishCommand } from './commands/publish.js';
import { docsCommand } from './commands/docs.js';

const program = new Command();

program
    .name('canon')
    .description('Canon - Engineering Standards Template & Rule Engine')
    .version('0.1.0');

// Initialize a new rule repository
program
    .command('init')
    .description('Initialize a new Canon rule repository')
    .argument('[directory]', 'Directory to initialize', '.')
    .option('-f, --force', 'Overwrite existing configuration')
    .action(initCommand);

// Add a new rule
program
    .command('add-rule')
    .description('Add a new engineering rule using natural language')
    .option('-i, --interactive', 'Interactive mode with prompts', true)
    .option('-f, --file <path>', 'Read rule from file')
    .option('--dry-run', 'Preview without saving')
    .action(addRuleCommand);

// Validate rules
program
    .command('validate')
    .description('Validate all rules in the repository')
    .option('--strict', 'Treat warnings as errors')
    .option('--rule <id>', 'Validate specific rule only')
    .action(validateCommand);

// List rules
program
    .command('list')
    .alias('ls')
    .description('List all rules in the repository')
    .option('-s, --scope <scope>', 'Filter by scope (api, service, module, job)')
    .option('-c, --concern <concern>', 'Filter by concern')
    .option('--status <status>', 'Filter by status')
    .action(listCommand);

// Show rule details
program
    .command('show')
    .description('Show details of a specific rule')
    .argument('<rule-id>', 'Rule ID to show')
    .option('--json', 'Output as JSON')
    .option('--yaml', 'Output as YAML')
    .action(showCommand);

// Publish rules
program
    .command('publish')
    .description('Publish rules with version bump')
    .option('--major', 'Major version bump (breaking changes)')
    .option('--minor', 'Minor version bump (new rules)')
    .option('--patch', 'Patch version bump (clarifications)', true)
    .option('-m, --message <message>', 'Publish message')
    .action(publishCommand);

// Generate documentation
program
    .command('docs')
    .description('Generate and publish documentation')
    .option('-o, --out <directory>', 'Output directory (default: ./docs)')
    .option('-r, --repo <url>', 'Remote git repository URL')
    .option('-b, --branch <name>', 'Branch to push to')
    .option('--push', 'Push changes to remote repository')
    .option('--clean', 'Clean output directory before generating')
    .action(docsCommand);

program.parse();
