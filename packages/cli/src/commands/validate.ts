import chalk from 'chalk';
import ora from 'ora';
import { validateRule, formatValidationIssues } from '@canon/core';
import { findRuleRepo, loadAllRules, loadRule } from '../utils/config.js';

interface ValidateOptions {
    strict?: boolean;
    rule?: string;
}

export async function validateCommand(options: ValidateOptions): Promise<void> {
    const spinner = ora('Validating rules...').start();

    try {
        // Find rule repository
        const repoPath = await findRuleRepo();
        if (!repoPath) {
            spinner.fail(chalk.red('Not in a Canon repository. Run "canon init" first.'));
            process.exit(1);
        }

        let rules;

        if (options.rule) {
            // Validate single rule
            const rule = await loadRule(repoPath, options.rule);
            if (!rule) {
                spinner.fail(chalk.red(`Rule not found: ${options.rule}`));
                process.exit(1);
            }
            rules = [rule];
        } else {
            // Validate all rules
            rules = await loadAllRules(repoPath);
        }

        spinner.stop();

        if (rules.length === 0) {
            console.log(chalk.yellow('⚠️  No rules found in repository.'));
            console.log(chalk.dim('   Add a rule with: canon add-rule'));
            return;
        }

        console.log(chalk.bold(`\n📋 Validating ${rules.length} rule(s)...\n`));

        let hasErrors = false;
        let hasWarnings = false;
        let passCount = 0;

        for (const rule of rules) {
            const result = validateRule(rule);

            const errors = result.issues.filter((i: { severity: string }) => i.severity === 'error');
            const warnings = result.issues.filter((i: { severity: string }) => i.severity === 'warning');
            const infos = result.issues.filter((i: { severity: string }) => i.severity === 'info');

            if (errors.length > 0) {
                hasErrors = true;
                console.log(chalk.red(`❌ ${rule.id}`));
            } else if (warnings.length > 0) {
                hasWarnings = true;
                console.log(chalk.yellow(`⚠️  ${rule.id}`));
            } else {
                passCount++;
                console.log(chalk.green(`✅ ${rule.id}`));
            }

            if (result.issues.length > 0) {
                for (const issue of result.issues) {
                    let icon = '';
                    let color = chalk.dim;

                    switch (issue.severity) {
                        case 'error':
                            icon = '  ❌';
                            color = chalk.red;
                            break;
                        case 'warning':
                            icon = '  ⚠️ ';
                            color = chalk.yellow;
                            break;
                        case 'info':
                            icon = '  ℹ️ ';
                            color = chalk.cyan;
                            break;
                    }

                    console.log(color(`${icon} ${issue.field}: ${issue.message}`));
                }
                console.log();
            }
        }

        // Summary
        console.log(chalk.dim('─'.repeat(50)));
        console.log(chalk.bold('\nSummary:'));
        console.log(chalk.green(`  ✅ ${passCount} passed`));

        if (hasWarnings) {
            console.log(chalk.yellow(`  ⚠️  ${rules.length - passCount} with warnings`));
        }

        if (hasErrors) {
            console.log(chalk.red(`  ❌ ${rules.filter(r => validateRule(r).issues.some((i: { severity: string }) => i.severity === 'error')).length} with errors`));
        }

        // Exit code
        if (hasErrors) {
            console.log(chalk.red('\n❌ Validation failed with errors.'));
            process.exit(1);
        }

        if (options.strict && hasWarnings) {
            console.log(chalk.red('\n❌ Validation failed (strict mode treats warnings as errors).'));
            process.exit(1);
        }

        console.log(chalk.green('\n✅ Validation passed.'));

    } catch (error) {
        spinner.stop();
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.log(chalk.red(`❌ Error: ${message}`));
        process.exit(1);
    }
}
