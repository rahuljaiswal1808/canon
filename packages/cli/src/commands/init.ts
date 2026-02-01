import fs from 'fs/promises';
import path from 'path';
import chalk from 'chalk';
import ora from 'ora';

interface InitOptions {
    force?: boolean;
}

const CONFIG_FILE = 'canon.config.json';
const DEFAULT_CONFIG = {
    version: '0.1.0',
    name: '',
    description: '',
    repository: {
        type: 'local',
    },
    ai: {
        provider: 'openai',
        model: 'gpt-4-turbo-preview',
    },
};

const DIRECTORY_STRUCTURE = [
    'rules/api',
    'rules/service',
    'rules/module',
    'rules/job',
    'templates',
    'metadata',
    'versions',
];

const GITIGNORE_CONTENT = `# Dependencies
node_modules/

# Build output
dist/

# Environment
.env
.env.local

# IDE
.vscode/
.idea/

# OS
.DS_Store
Thumbs.db
`;

const README_CONTENT = `# Canon Rule Repository

This repository contains engineering standards and rules managed by Canon.

## Structure

- \`rules/\` - Engineering rules organized by scope
  - \`api/\` - API-related rules
  - \`service/\` - Service-level rules
  - \`module/\` - Module/component rules
  - \`job/\` - Background job rules
- \`templates/\` - Generated templates from rules
- \`metadata/\` - Repository metadata
- \`versions/\` - Version history

## Commands

\`\`\`bash
# Add a new rule
canon add-rule

# List all rules
canon list

# Validate rules
canon validate

# Publish changes
canon publish --patch
\`\`\`

## Configuration

See \`canon.config.json\` for repository configuration.
`;

export async function initCommand(directory: string, options: InitOptions): Promise<void> {
    const targetDir = path.resolve(process.cwd(), directory);
    const spinner = ora('Initializing Canon repository...').start();

    try {
        // Check if directory exists
        try {
            await fs.access(targetDir);
        } catch {
            await fs.mkdir(targetDir, { recursive: true });
        }

        // Check for existing config
        const configPath = path.join(targetDir, CONFIG_FILE);
        try {
            await fs.access(configPath);
            if (!options.force) {
                spinner.fail(chalk.red('Canon repository already exists. Use --force to reinitialize.'));
                return;
            }
        } catch {
            // Config doesn't exist, proceed
        }

        // Create directory structure
        spinner.text = 'Creating directory structure...';
        for (const dir of DIRECTORY_STRUCTURE) {
            await fs.mkdir(path.join(targetDir, dir), { recursive: true });
        }

        // Create config file
        spinner.text = 'Creating configuration...';
        const config = {
            ...DEFAULT_CONFIG,
            name: path.basename(targetDir),
        };
        await fs.writeFile(
            configPath,
            JSON.stringify(config, null, 2),
            'utf-8'
        );

        // Create .gitignore
        await fs.writeFile(
            path.join(targetDir, '.gitignore'),
            GITIGNORE_CONTENT,
            'utf-8'
        );

        // Create README
        await fs.writeFile(
            path.join(targetDir, 'README.md'),
            README_CONTENT,
            'utf-8'
        );

        // Create initial version file
        await fs.writeFile(
            path.join(targetDir, 'versions', 'CHANGELOG.md'),
            `# Changelog\n\nAll notable changes to this rule repository will be documented in this file.\n\n## [0.1.0] - ${new Date().toISOString().split('T')[0]}\n\n### Added\n- Initial repository setup\n`,
            'utf-8'
        );

        // Initialize git if not already a repo
        spinner.text = 'Initializing git repository...';
        const gitDir = path.join(targetDir, '.git');
        try {
            await fs.access(gitDir);
            // Git already initialized
        } catch {
            // Initialize git
            const { execSync } = await import('child_process');
            execSync('git init', { cwd: targetDir, stdio: 'pipe' });
        }

        spinner.succeed(chalk.green('Canon repository initialized successfully!'));

        console.log('\n' + chalk.bold('Next steps:'));
        console.log(chalk.dim('  1. ') + 'Set your OpenAI API key: ' + chalk.cyan('export OPENAI_API_KEY=your-key'));
        console.log(chalk.dim('  2. ') + 'Add your first rule: ' + chalk.cyan('canon add-rule'));
        console.log(chalk.dim('  3. ') + 'View the documentation: ' + chalk.cyan('cat README.md'));
        console.log();

    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        spinner.fail(chalk.red(`Failed to initialize: ${message}`));
        process.exit(1);
    }
}
