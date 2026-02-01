import fs from 'fs/promises';
import path from 'path';
import chalk from 'chalk';
import ora from 'ora';
import { simpleGit } from 'simple-git';
import { generateDocs } from '@canon/templates';
import { findRuleRepo, loadAllRules } from '../utils/config.js';

interface DocsOptions {
    out?: string;
    repo?: string;
    branch?: string;
    push?: boolean;
    clean?: boolean;
}

export async function docsCommand(options: DocsOptions): Promise<void> {
    const spinner = ora('Generating documentation...').start();

    try {
        const repoPath = await findRuleRepo();
        if (!repoPath) {
            spinner.fail(chalk.red('Not in a Canon repository.'));
            return;
        }

        // 1. Load Rules
        const rules = await loadAllRules(repoPath);
        spinner.text = `Loaded ${rules.length} rules. Generating docs...`;

        // 2. Generate Docs
        const files = generateDocs(rules);

        // 3. Prepare Output Directory
        const outDir = options.out ? path.resolve(process.cwd(), options.out) : path.join(repoPath, 'docs');
        const isRemoteRepo = !!options.repo;

        if (isRemoteRepo) {
            spinner.text = `Cloning documentation repository: ${options.repo}...`;

            // Clean/Create directory for clone
            if (options.clean) {
                await fs.rm(outDir, { recursive: true, force: true });
            }
            await fs.mkdir(outDir, { recursive: true });

            const git = simpleGit(outDir);

            // Clone if empty, otherwise pull
            const filesInDir = await fs.readdir(outDir);
            if (filesInDir.length === 0) {
                await simpleGit().clone(options.repo!, outDir);
            } else {
                await git.pull();
            }

            // Checkout branch if specified
            if (options.branch) {
                await git.checkout(options.branch);
            }
        } else {
            await fs.mkdir(outDir, { recursive: true });
        }

        // 4. Write Files
        spinner.text = 'Writing documentation files...';
        for (const file of files) {
            const filePath = path.join(outDir, file.path);
            await fs.mkdir(path.dirname(filePath), { recursive: true });
            await fs.writeFile(filePath, file.content, 'utf-8');
        }

        // 5. Push if remote
        if (isRemoteRepo && options.push) {
            spinner.text = 'Pushing changes to documentation repository...';
            const git = simpleGit(outDir);

            const status = await git.status();
            if (status.files.length > 0) {
                await git.add('.');
                await git.commit(`Update documentation: ${new Date().toISOString()}`);
                await git.push();
                spinner.succeed(chalk.green('Documentation updated and pushed successfully!'));
            } else {
                spinner.succeed(chalk.yellow('No changes to push.'));
            }
        } else {
            spinner.succeed(chalk.green(`Documentation generated in: ${outDir}`));
        }

    } catch (error) {
        spinner.stop();
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error(chalk.red(`\n❌ Error: ${message}`));
        process.exit(1);
    }
}
