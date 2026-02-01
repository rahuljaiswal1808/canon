import fs from 'fs/promises';
import path from 'path';
import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import { findRuleRepo, loadConfig, loadAllRules } from '../utils/config.js';

interface PublishOptions {
    major?: boolean;
    minor?: boolean;
    patch?: boolean;
    message?: string;
}

export async function publishCommand(options: PublishOptions): Promise<void> {
    const spinner = ora();

    try {
        // Find rule repository
        const repoPath = await findRuleRepo();
        if (!repoPath) {
            console.log(chalk.red('❌ Not in a Canon repository. Run "canon init" first.'));
            process.exit(1);
        }

        // Load rules
        const rules = await loadAllRules(repoPath);

        if (rules.length === 0) {
            console.log(chalk.yellow('⚠️  No rules to publish.'));
            return;
        }

        // Load current config
        const config = await loadConfig(repoPath);
        const currentVersion = config.version || '0.0.0';

        // Calculate new version
        const newVersion = bumpVersion(currentVersion, options);

        console.log(chalk.bold(`\n📦 Publishing Rules\n`));
        console.log(chalk.dim('─'.repeat(50)));
        console.log(chalk.cyan('Current version: ') + currentVersion);
        console.log(chalk.cyan('New version:     ') + chalk.green.bold(newVersion));
        console.log(chalk.cyan('Rules to publish:') + ` ${rules.length}`);
        console.log(chalk.dim('─'.repeat(50)));

        // List rules being published
        console.log(chalk.cyan.bold('\nRules:'));
        for (const rule of rules) {
            const statusIcon = rule.status === 'enforced' ? '✅' : rule.status === 'approved' ? '🟢' : '⚪';
            console.log(`  ${statusIcon} ${rule.id} (${rule.status})`);
        }

        // Get commit message
        let commitMessage = options.message;
        if (!commitMessage) {
            const { message } = await inquirer.prompt([
                {
                    type: 'input',
                    name: 'message',
                    message: 'Publish message:',
                    default: `Release v${newVersion}`,
                },
            ]);
            commitMessage = message;
        }

        // Confirm
        const { confirm } = await inquirer.prompt([
            {
                type: 'confirm',
                name: 'confirm',
                message: `Publish v${newVersion}?`,
                default: true,
            },
        ]);

        if (!confirm) {
            console.log(chalk.yellow('Publish cancelled.'));
            return;
        }

        spinner.start('Publishing...');

        // Update config version
        config.version = newVersion;
        await fs.writeFile(
            path.join(repoPath, 'canon.config.json'),
            JSON.stringify(config, null, 2),
            'utf-8'
        );

        // Update changelog
        await updateChangelog(repoPath, newVersion, commitMessage || `Release v${newVersion}`, rules);

        // Git commit and tag
        const { execSync } = await import('child_process');

        try {
            execSync('git add .', { cwd: repoPath, stdio: 'pipe' });
            execSync(`git commit -m "${commitMessage}"`, { cwd: repoPath, stdio: 'pipe' });
            execSync(`git tag -a v${newVersion} -m "${commitMessage}"`, { cwd: repoPath, stdio: 'pipe' });
        } catch (gitError) {
            // Git operations might fail if nothing to commit
        }

        spinner.succeed(chalk.green(`Published v${newVersion}`));

        console.log(chalk.dim(`\n   Changelog updated: versions/CHANGELOG.md`));
        console.log(chalk.dim(`   Git tag created: v${newVersion}`));
        console.log();

    } catch (error) {
        spinner.stop();
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.log(chalk.red(`❌ Error: ${message}`));
        process.exit(1);
    }
}

function bumpVersion(version: string, options: PublishOptions): string {
    const parts = version.split('.').map(Number);

    if (options.major) {
        return `${parts[0] + 1}.0.0`;
    } else if (options.minor) {
        return `${parts[0]}.${parts[1] + 1}.0`;
    } else {
        // Default to patch
        return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
    }
}

async function updateChangelog(
    repoPath: string,
    version: string,
    message: string,
    rules: any[]
): Promise<void> {
    const changelogPath = path.join(repoPath, 'versions', 'CHANGELOG.md');

    let existingContent = '';
    try {
        existingContent = await fs.readFile(changelogPath, 'utf-8');
    } catch {
        existingContent = '# Changelog\n\nAll notable changes to this rule repository will be documented in this file.\n';
    }

    const date = new Date().toISOString().split('T')[0];
    const entry = `
## [${version}] - ${date}

${message}

### Rules
${rules.map(r => `- ${r.id}: ${r.name}`).join('\n')}
`;

    // Insert after header
    const headerEnd = existingContent.indexOf('\n## ');
    const newContent = headerEnd === -1
        ? existingContent + entry
        : existingContent.slice(0, headerEnd) + entry + existingContent.slice(headerEnd);

    await fs.writeFile(changelogPath, newContent, 'utf-8');
}
