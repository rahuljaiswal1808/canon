import fs from 'fs/promises';
import path from 'path';
import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import { createParser, Rule, validateRule, formatValidationIssues } from '@canon/core';
import { loadConfig, findRuleRepo, saveRule, loadAllRules } from '../utils/config.js';

interface AddRuleOptions {
    interactive?: boolean;
    file?: string;
    dryRun?: boolean;
}

export async function addRuleCommand(options: AddRuleOptions): Promise<void> {
    const spinner = ora();

    try {
        // Find rule repository
        const repoPath = await findRuleRepo();
        if (!repoPath) {
            console.log(chalk.red('❌ Not in a Canon repository. Run "canon init" first.'));
            process.exit(1);
        }

        // Load config
        const config = await loadConfig(repoPath);

        // Get API key
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            console.log(chalk.red('❌ OPENAI_API_KEY environment variable not set.'));
            console.log(chalk.dim('   Set it with: export OPENAI_API_KEY=your-key'));
            process.exit(1);
        }

        // Get natural language input
        let naturalLanguageInput: string;

        if (options.file) {
            // Read from file
            naturalLanguageInput = await fs.readFile(options.file, 'utf-8');
        } else {
            // Interactive input
            const { ruleDescription } = await inquirer.prompt([
                {
                    type: 'editor',
                    name: 'ruleDescription',
                    message: 'Describe your engineering rule in natural language:',
                    default: '# Describe your rule here\n# Example: Every API must return structured errors with error_code, message, and trace_id\n',
                },
            ]);
            naturalLanguageInput = ruleDescription.replace(/^#.*$/gm, '').trim();
        }

        if (!naturalLanguageInput) {
            console.log(chalk.yellow('⚠️  No rule description provided.'));
            return;
        }

        // Parse natural language
        spinner.start('Parsing rule with AI...');

        const parser = createParser({
            apiKey,
            model: config.ai?.model || 'gpt-4-turbo-preview',
        });

        // Load existing rules for conflict detection
        const existingRules = await loadAllRules(repoPath);
        const result = await parser.parse(naturalLanguageInput, existingRules);

        if (!result.success) {
            spinner.stop();

            if (result.clarificationNeeded) {
                // Ask for clarification
                console.log(chalk.yellow('\n🤔 Clarification needed:'));
                console.log(chalk.white('   ' + result.clarificationNeeded.question));

                if (result.clarificationNeeded.options) {
                    const { choice } = await inquirer.prompt([
                        {
                            type: 'list',
                            name: 'choice',
                            message: 'Select an option:',
                            choices: result.clarificationNeeded.options,
                        },
                    ]);

                    // Retry with clarification
                    const retryResult = await parser.parse(
                        `${naturalLanguageInput}\n\nClarification: ${choice}`,
                        existingRules
                    );

                    if (!retryResult.success || !retryResult.rule) {
                        console.log(chalk.red(`❌ ${retryResult.error || 'Failed to parse rule'}`));
                        process.exit(1);
                    }

                    result.rule = retryResult.rule;
                } else {
                    const { clarification } = await inquirer.prompt([
                        {
                            type: 'input',
                            name: 'clarification',
                            message: 'Your response:',
                        },
                    ]);

                    const retryResult = await parser.parse(
                        `${naturalLanguageInput}\n\nClarification: ${clarification}`,
                        existingRules
                    );

                    if (!retryResult.success || !retryResult.rule) {
                        console.log(chalk.red(`❌ ${retryResult.error || 'Failed to parse rule'}`));
                        process.exit(1);
                    }

                    result.rule = retryResult.rule;
                }
            } else {
                console.log(chalk.red(`❌ ${result.error}`));
                process.exit(1);
            }
        }

        spinner.succeed('Rule parsed successfully');

        const rule = result.rule!;

        // Validate rule
        spinner.start('Validating rule...');
        const validation = validateRule(rule);
        spinner.stop();

        if (!validation.valid) {
            console.log(chalk.red('\n❌ Rule validation failed:'));
            console.log(formatValidationIssues(validation.issues));
            process.exit(1);
        }

        if (validation.issues.length > 0) {
            console.log(chalk.yellow('\n⚠️  Validation warnings:'));
            console.log(formatValidationIssues(validation.issues));
        }

        // Preview rule
        console.log(chalk.bold('\n📋 Generated Rule:\n'));
        console.log(chalk.dim('─'.repeat(60)));
        console.log(chalk.cyan('ID:         ') + rule.id);
        console.log(chalk.cyan('Name:       ') + rule.name);
        console.log(chalk.cyan('Scope:      ') + rule.scope);
        console.log(chalk.cyan('Lifecycle:  ') + rule.lifecycle);
        console.log(chalk.cyan('Concern:    ') + rule.concern);
        console.log(chalk.cyan('Severity:   ') + rule.severity);
        console.log(chalk.cyan('Mandatory:  ') + (rule.mandatory ? 'Yes' : 'No'));
        console.log(chalk.dim('─'.repeat(60)));
        console.log(chalk.cyan('Description:'));
        console.log(chalk.white('  ' + rule.description));
        console.log(chalk.dim('─'.repeat(60)));
        console.log(chalk.cyan('Requirements:'));
        for (const req of rule.requirements) {
            const marker = req.required ? chalk.red('●') : chalk.yellow('○');
            console.log(`  ${marker} ${req.description}`);
        }
        console.log(chalk.dim('─'.repeat(60)));

        if (options.dryRun) {
            console.log(chalk.yellow('\n🔍 Dry run - rule not saved.'));
            console.log(chalk.dim('   Remove --dry-run to save the rule.'));
            return;
        }

        // Confirm save
        const { confirm } = await inquirer.prompt([
            {
                type: 'confirm',
                name: 'confirm',
                message: 'Save this rule?',
                default: true,
            },
        ]);

        if (!confirm) {
            console.log(chalk.yellow('Rule not saved.'));
            return;
        }

        // Save rule
        spinner.start('Saving rule...');
        await saveRule(repoPath, rule);
        spinner.succeed(chalk.green(`Rule saved: ${rule.id}`));

        console.log(chalk.dim(`\n   Location: rules/${rule.scope}/${rule.id}.yaml`));
        console.log(chalk.dim('   Run "canon validate" to check all rules.'));

    } catch (error) {
        spinner.stop();
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.log(chalk.red(`❌ Error: ${message}`));
        process.exit(1);
    }
}
