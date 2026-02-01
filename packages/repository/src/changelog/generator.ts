import fs from 'fs/promises';
import path from 'path';
import { Rule } from '@canon/core';
import { CommitInfo } from '../git/operations.js';

export interface ChangelogEntry {
    version: string;
    date: string;
    message?: string;
    changes: {
        added: string[];
        changed: string[];
        deprecated: string[];
        removed: string[];
        fixed: string[];
    };
}

export interface ChangelogConfig {
    repoPath: string;
    changelogFile?: string;
}

export class ChangelogGenerator {
    private repoPath: string;
    private changelogFile: string;

    constructor(config: ChangelogConfig) {
        this.repoPath = config.repoPath;
        this.changelogFile = config.changelogFile || 'versions/CHANGELOG.md';
    }

    /**
     * Generate changelog entry for a new version
     */
    generateEntry(
        version: string,
        message: string,
        rules: Rule[],
        previousRules: Rule[] = []
    ): ChangelogEntry {
        const date = new Date().toISOString().split('T')[0];

        const previousIds = new Set(previousRules.map(r => r.id));
        const currentIds = new Set(rules.map(r => r.id));

        const added = rules
            .filter(r => !previousIds.has(r.id))
            .map(r => `${r.id}: ${r.name}`);

        const removed = previousRules
            .filter(r => !currentIds.has(r.id))
            .map(r => `${r.id}: ${r.name}`);

        const changed: string[] = [];
        const deprecated: string[] = [];
        const fixed: string[] = [];

        for (const rule of rules) {
            const prevRule = previousRules.find(r => r.id === rule.id);
            if (prevRule) {
                if (rule.status === 'deprecated' && prevRule.status !== 'deprecated') {
                    deprecated.push(`${rule.id}: ${rule.name}`);
                } else if (rule.version !== prevRule.version) {
                    changed.push(`${rule.id}: Updated to v${rule.version}`);
                }
            }
        }

        return {
            version,
            date,
            message,
            changes: { added, changed, deprecated, removed, fixed },
        };
    }

    /**
     * Generate changelog from commits
     */
    generateFromCommits(
        version: string,
        commits: CommitInfo[]
    ): ChangelogEntry {
        const date = new Date().toISOString().split('T')[0];

        const changes = {
            added: [] as string[],
            changed: [] as string[],
            deprecated: [] as string[],
            removed: [] as string[],
            fixed: [] as string[],
        };

        for (const commit of commits) {
            const msg = commit.message.toLowerCase();
            const displayMsg = commit.message;

            if (msg.startsWith('feat:') || msg.startsWith('add:')) {
                changes.added.push(displayMsg);
            } else if (msg.startsWith('fix:')) {
                changes.fixed.push(displayMsg);
            } else if (msg.startsWith('deprecate:')) {
                changes.deprecated.push(displayMsg);
            } else if (msg.startsWith('remove:') || msg.startsWith('delete:')) {
                changes.removed.push(displayMsg);
            } else if (msg.startsWith('change:') || msg.startsWith('update:')) {
                changes.changed.push(displayMsg);
            } else {
                // Default to changed
                changes.changed.push(displayMsg);
            }
        }

        return {
            version,
            date,
            changes,
        };
    }

    /**
     * Format changelog entry as markdown
     */
    formatEntry(entry: ChangelogEntry): string {
        const lines: string[] = [];

        lines.push(`## [${entry.version}] - ${entry.date}`);
        lines.push('');

        if (entry.message) {
            lines.push(entry.message);
            lines.push('');
        }

        if (entry.changes.added.length > 0) {
            lines.push('### Added');
            entry.changes.added.forEach(item => lines.push(`- ${item}`));
            lines.push('');
        }

        if (entry.changes.changed.length > 0) {
            lines.push('### Changed');
            entry.changes.changed.forEach(item => lines.push(`- ${item}`));
            lines.push('');
        }

        if (entry.changes.deprecated.length > 0) {
            lines.push('### Deprecated');
            entry.changes.deprecated.forEach(item => lines.push(`- ${item}`));
            lines.push('');
        }

        if (entry.changes.removed.length > 0) {
            lines.push('### Removed');
            entry.changes.removed.forEach(item => lines.push(`- ${item}`));
            lines.push('');
        }

        if (entry.changes.fixed.length > 0) {
            lines.push('### Fixed');
            entry.changes.fixed.forEach(item => lines.push(`- ${item}`));
            lines.push('');
        }

        return lines.join('\n');
    }

    /**
     * Update changelog file with new entry
     */
    async updateChangelog(entry: ChangelogEntry): Promise<void> {
        const changelogPath = path.join(this.repoPath, this.changelogFile);

        let existingContent = '';
        try {
            existingContent = await fs.readFile(changelogPath, 'utf-8');
        } catch {
            existingContent = this.getDefaultHeader();
        }

        const newEntry = this.formatEntry(entry);

        // Find where to insert (after header, before first version)
        const insertPoint = existingContent.indexOf('\n## ');

        let newContent: string;
        if (insertPoint === -1) {
            newContent = existingContent + '\n' + newEntry;
        } else {
            newContent =
                existingContent.slice(0, insertPoint) +
                '\n' + newEntry +
                existingContent.slice(insertPoint);
        }

        await fs.writeFile(changelogPath, newContent, 'utf-8');
    }

    /**
     * Get default changelog header
     */
    private getDefaultHeader(): string {
        return `# Changelog

All notable changes to this rule repository will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

`;
    }

    /**
     * Read existing changelog
     */
    async readChangelog(): Promise<string> {
        const changelogPath = path.join(this.repoPath, this.changelogFile);
        try {
            return await fs.readFile(changelogPath, 'utf-8');
        } catch {
            return this.getDefaultHeader();
        }
    }
}

/**
 * Create a changelog generator instance
 */
export function createChangelogGenerator(repoPath: string): ChangelogGenerator {
    return new ChangelogGenerator({ repoPath });
}
