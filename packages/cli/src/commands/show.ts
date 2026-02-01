import chalk from 'chalk';
import yaml from 'js-yaml';
import { findRuleRepo, loadRule } from '../utils/config.js';

interface ShowOptions {
    json?: boolean;
    yaml?: boolean;
}

export async function showCommand(ruleId: string, options: ShowOptions): Promise<void> {
    try {
        // Find rule repository
        const repoPath = await findRuleRepo();
        if (!repoPath) {
            console.log(chalk.red('❌ Not in a Canon repository. Run "canon init" first.'));
            process.exit(1);
        }

        const rule = await loadRule(repoPath, ruleId);

        if (!rule) {
            console.log(chalk.red(`❌ Rule not found: ${ruleId}`));
            console.log(chalk.dim('   Use "canon list" to see all available rules.'));
            process.exit(1);
        }

        // Output format
        if (options.json) {
            console.log(JSON.stringify(rule, null, 2));
            return;
        }

        if (options.yaml) {
            console.log(yaml.dump(rule));
            return;
        }

        // Pretty print
        console.log(chalk.bold(`\n📋 Rule: ${rule.id}\n`));
        console.log(chalk.dim('─'.repeat(60)));

        console.log(chalk.cyan('Name:         ') + rule.name);
        console.log(chalk.cyan('Scope:        ') + rule.scope);
        console.log(chalk.cyan('Lifecycle:    ') + rule.lifecycle);
        console.log(chalk.cyan('Concern:      ') + rule.concern);
        console.log(chalk.cyan('Status:       ') + getStatusBadge(rule.status));
        console.log(chalk.cyan('Severity:     ') + getSeverityBadge(rule.severity));
        console.log(chalk.cyan('Mandatory:    ') + (rule.mandatory ? chalk.red('Yes') : chalk.yellow('No')));
        console.log(chalk.cyan('Version:      ') + rule.version);

        if (rule.owner) {
            console.log(chalk.cyan('Owner:        ') + rule.owner);
        }

        if (rule.tags && rule.tags.length > 0) {
            console.log(chalk.cyan('Tags:         ') + rule.tags.map((t: string) => chalk.dim(`#${t}`)).join(' '));
        }

        console.log(chalk.dim('─'.repeat(60)));
        console.log(chalk.cyan.bold('Description:'));
        console.log(chalk.white('  ' + rule.description));

        console.log(chalk.dim('─'.repeat(60)));
        console.log(chalk.cyan.bold('Requirements:'));

        for (let i = 0; i < rule.requirements.length; i++) {
            const req = rule.requirements[i];
            const marker = req.required ? chalk.red('●') : chalk.yellow('○');
            const typeTag = chalk.dim(`[${req.type}]`);

            console.log(`  ${marker} ${req.id} ${typeTag}`);
            console.log(chalk.white(`     ${req.description}`));

            if (req.specification && Object.keys(req.specification).length > 0) {
                console.log(chalk.dim(`     Spec: ${JSON.stringify(req.specification)}`));
            }
        }

        if (rule.examples && rule.examples.length > 0) {
            console.log(chalk.dim('─'.repeat(60)));
            console.log(chalk.cyan.bold('Examples:'));

            for (const example of rule.examples) {
                const icon = example.valid ? chalk.green('✓') : chalk.red('✗');
                console.log(`  ${icon} ${example.title}`);

                if (example.description) {
                    console.log(chalk.dim(`     ${example.description}`));
                }

                if (example.code) {
                    console.log(chalk.dim('     ```'));
                    console.log(chalk.dim(example.code.split('\n').map((l: string) => '     ' + l).join('\n')));
                    console.log(chalk.dim('     ```'));
                }
            }
        }

        if (rule.naturalLanguageSource) {
            console.log(chalk.dim('─'.repeat(60)));
            console.log(chalk.cyan.bold('Original Input:'));
            console.log(chalk.dim('  ' + rule.naturalLanguageSource));
        }

        console.log(chalk.dim('─'.repeat(60)));

        if (rule.createdAt) {
            console.log(chalk.dim(`Created: ${new Date(rule.createdAt).toLocaleDateString()}`));
        }
        if (rule.updatedAt) {
            console.log(chalk.dim(`Updated: ${new Date(rule.updatedAt).toLocaleDateString()}`));
        }
        console.log();

    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.log(chalk.red(`❌ Error: ${message}`));
        process.exit(1);
    }
}

function getStatusBadge(status: string): string {
    switch (status) {
        case 'draft': return chalk.dim('⚪ Draft');
        case 'review': return chalk.blue('🔵 Review');
        case 'approved': return chalk.green('🟢 Approved');
        case 'enforced': return chalk.green.bold('✅ Enforced');
        case 'deprecated': return chalk.dim('⚫ Deprecated');
        default: return status;
    }
}

function getSeverityBadge(severity: string): string {
    switch (severity) {
        case 'error': return chalk.red.bold('❌ Error');
        case 'warning': return chalk.yellow('⚠️  Warning');
        case 'info': return chalk.blue('ℹ️  Info');
        default: return severity;
    }
}
