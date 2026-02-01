import { simpleGit, SimpleGit, StatusResult } from 'simple-git';
import path from 'path';

export interface GitConfig {
    repoPath: string;
}

export interface CommitInfo {
    hash: string;
    date: string;
    message: string;
    author: string;
}

export class GitOperations {
    private git: SimpleGit;
    private repoPath: string;

    constructor(config: GitConfig) {
        this.repoPath = config.repoPath;
        this.git = simpleGit(config.repoPath);
    }

    /**
     * Initialize a new git repository
     */
    async init(): Promise<void> {
        await this.git.init();
    }

    /**
     * Check if directory is a git repository
     */
    async isRepo(): Promise<boolean> {
        try {
            await this.git.status();
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Get repository status
     */
    async status(): Promise<StatusResult> {
        return this.git.status();
    }

    /**
     * Stage files
     */
    async add(files: string | string[]): Promise<void> {
        await this.git.add(files);
    }

    /**
     * Stage all changes
     */
    async addAll(): Promise<void> {
        await this.git.add('.');
    }

    /**
     * Commit staged changes
     */
    async commit(message: string): Promise<string> {
        const result = await this.git.commit(message);
        return result.commit;
    }

    /**
     * Create an annotated tag
     */
    async tag(name: string, message?: string): Promise<void> {
        if (message) {
            await this.git.tag(['-a', name, '-m', message]);
        } else {
            await this.git.tag([name]);
        }
    }

    /**
     * Get all tags
     */
    async getTags(): Promise<string[]> {
        const result = await this.git.tags();
        return result.all;
    }

    /**
     * Get latest tag
     */
    async getLatestTag(): Promise<string | null> {
        const tags = await this.getTags();
        if (tags.length === 0) return null;

        // Sort by semver
        const sorted = tags
            .filter(t => /^v?\d+\.\d+\.\d+$/.test(t))
            .sort((a, b) => {
                const parseVersion = (v: string) =>
                    v.replace(/^v/, '').split('.').map(Number);
                const [aMajor, aMinor, aPatch] = parseVersion(a);
                const [bMajor, bMinor, bPatch] = parseVersion(b);
                return bMajor - aMajor || bMinor - aMinor || bPatch - aPatch;
            });

        return sorted[0] || null;
    }

    /**
     * Get commit history
     */
    async getHistory(limit: number = 10): Promise<CommitInfo[]> {
        const log = await this.git.log({ maxCount: limit });
        return log.all.map(commit => ({
            hash: commit.hash,
            date: commit.date,
            message: commit.message,
            author: commit.author_name,
        }));
    }

    /**
     * Get commits since a tag
     */
    async getCommitsSince(tag: string): Promise<CommitInfo[]> {
        const log = await this.git.log({ from: tag, to: 'HEAD' });
        return log.all.map(commit => ({
            hash: commit.hash,
            date: commit.date,
            message: commit.message,
            author: commit.author_name,
        }));
    }

    /**
     * Check if there are uncommitted changes
     */
    async hasChanges(): Promise<boolean> {
        const status = await this.git.status();
        return !status.isClean();
    }

    /**
     * Get diff for a file
     */
    async getDiff(file?: string): Promise<string> {
        if (file) {
            return this.git.diff([file]);
        }
        return this.git.diff();
    }

    /**
     * Clone a remote repository
     */
    async clone(url: string, targetPath: string): Promise<void> {
        await simpleGit().clone(url, targetPath);
    }

    /**
     * Pull latest changes
     */
    async pull(): Promise<void> {
        await this.git.pull();
    }

    /**
     * Push changes
     */
    async push(includeTags: boolean = false): Promise<void> {
        if (includeTags) {
            await this.git.push(['--follow-tags']);
        } else {
            await this.git.push();
        }
    }

    /**
     * Get current branch
     */
    async getCurrentBranch(): Promise<string> {
        const result = await this.git.branch();
        return result.current;
    }

    /**
     * Create a new branch
     */
    async createBranch(name: string, checkout: boolean = true): Promise<void> {
        if (checkout) {
            await this.git.checkoutLocalBranch(name);
        } else {
            await this.git.branch([name]);
        }
    }

    /**
     * Checkout a branch or tag
     */
    async checkout(ref: string): Promise<void> {
        await this.git.checkout(ref);
    }
}

/**
 * Create a git operations instance
 */
export function createGitOperations(repoPath: string): GitOperations {
    return new GitOperations({ repoPath });
}
