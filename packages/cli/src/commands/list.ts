import chalk from 'chalk';
import { Rule, RuleScope, RuleConcern, RuleStatus } from '@canon/core';
import { findRuleRepo, loadAllRules } from '../utils/config.js';

interface ListOptions {
    scope?: string;
    concern?: string;
    status?: string;
}

export async function listCommand(options: ListOptions): Promise<void> {
    try {
        // Find rule repository
        const repoPath = await findRuleRepo();
        if (!repoPath) {
            console.log(chalk.red('❌ Not in a Canon repository. Run "canon init" first.'));
            process.exit(1);
        }

        let rules = await loadAllRules(repoPath);

        if (rules.length === 0) {
            console.log(chalk.yellow('⚠️  No rules found in repository.'));
            console.log(chalk.dim('   Add a rule with: canon add-rule'));
            return;
        }

        // Apply filters
        if (options.scope) {
            rules = rules.filter(r => r.scope === options.scope);
        }
        if (options.concern) {
            rules = rules.filter(r => r.concern === options.concern);
        }
        if (options.status) {
            rules = rules.filter(r => r.status === options.status);
        }

        if (rules.length === 0) {
            console.log(chalk.yellow('⚠️  No rules match the specified filters.'));
            return;
        }

        // Group by scope
        const grouped = rules.reduce((acc, rule) => {
            if (!acc[rule.scope]) {
                acc[rule.scope] = [];
            }
            acc[rule.scope].push(rule);
            return acc;
        }, {} as Record<string, Rule[]>);

        console.log(chalk.bold(`\n📋 Rules (${rules.length} total)\n`));

        for (const [scope, scopeRules] of Object.entries(grouped) as [string, Rule[]][]) {
            console.log(chalk.cyan.bold(`  ${scope.toUpperCase()}`));

            for (const rule of scopeRules) {
                const statusIcon = getStatusIcon(rule.status);
                const severityColor = getSeverityColor(rule.severity);

                console.log(`    ${statusIcon} ${chalk.white(rule.id)}`);
                console.log(chalk.dim(`       ${rule.name}`));
                console.log(chalk.dim(`       ${severityColor(rule.severity)} · ${rule.concern} · ${rule.requirements.length} requirements`));
            }
            console.log();
        }

        // Legend
        console.log(chalk.dim('─'.repeat(50)));
        console.log(chalk.dim('  Status: ⚪ draft · 🔵 review · 🟢 approved · ✅ enforced · ⚫ deprecated'));

    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.log(chalk.red(`❌ Error: ${message}`));
        process.exit(1);
    }
}

function getStatusIcon(status: string): string {
    switch (status) {
        case 'draft': return '⚪';
        case 'review': return '🔵';
        case 'approved': return '🟢';
        case 'enforced': return '✅';
        case 'deprecated': return '⚫';
        default: return '⚪';
    }
}

function getSeverityColor(severity: string): (text: string) => string {
    switch (severity) {
        case 'error': return chalk.red;
        case 'warning': return chalk.yellow;
        case 'info': return chalk.blue;
        default: return chalk.white;
    }
}
