import fs from 'fs/promises';
import path from 'path';
import yaml from 'js-yaml';
import { Rule } from '@canon/core';

const CONFIG_FILE = 'canon.config.json';

export interface CanonConfig {
    version: string;
    name: string;
    description?: string;
    repository?: {
        type: 'local' | 'github' | 'gitlab';
        url?: string;
    };
    ai?: {
        provider: 'openai' | 'anthropic';
        model?: string;
    };
}

/**
 * Find the Canon repository root by looking for canon.config.json
 */
export async function findRuleRepo(startDir?: string): Promise<string | null> {
    let currentDir = startDir || process.cwd();

    while (currentDir !== path.dirname(currentDir)) {
        const configPath = path.join(currentDir, CONFIG_FILE);
        try {
            await fs.access(configPath);
            return currentDir;
        } catch {
            currentDir = path.dirname(currentDir);
        }
    }

    return null;
}

/**
 * Load Canon configuration
 */
export async function loadConfig(repoPath: string): Promise<CanonConfig> {
    const configPath = path.join(repoPath, CONFIG_FILE);
    const content = await fs.readFile(configPath, 'utf-8');
    return JSON.parse(content) as CanonConfig;
}

/**
 * Save Canon configuration
 */
export async function saveConfig(repoPath: string, config: CanonConfig): Promise<void> {
    const configPath = path.join(repoPath, CONFIG_FILE);
    await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

/**
 * Load all rules from the repository
 */
export async function loadAllRules(repoPath: string): Promise<Rule[]> {
    const rules: Rule[] = [];
    const rulesDir = path.join(repoPath, 'rules');

    try {
        const scopes = await fs.readdir(rulesDir);

        for (const scope of scopes) {
            const scopeDir = path.join(rulesDir, scope);
            const stat = await fs.stat(scopeDir);

            if (!stat.isDirectory()) continue;

            const files = await fs.readdir(scopeDir);

            for (const file of files) {
                if (!file.endsWith('.yaml') && !file.endsWith('.yml') && !file.endsWith('.json')) {
                    continue;
                }

                const filePath = path.join(scopeDir, file);
                const content = await fs.readFile(filePath, 'utf-8');

                let rule: Rule;
                if (file.endsWith('.json')) {
                    rule = JSON.parse(content);
                } else {
                    rule = yaml.load(content) as Rule;
                }

                rules.push(rule);
            }
        }
    } catch (error) {
        // Rules directory might not exist yet
    }

    return rules;
}

/**
 * Load a specific rule by ID
 */
export async function loadRule(repoPath: string, ruleId: string): Promise<Rule | null> {
    const rules = await loadAllRules(repoPath);
    return rules.find(r => r.id === ruleId) || null;
}

/**
 * Save a rule to the repository
 */
export async function saveRule(repoPath: string, rule: Rule): Promise<void> {
    const rulesDir = path.join(repoPath, 'rules', rule.scope);

    // Ensure directory exists
    await fs.mkdir(rulesDir, { recursive: true });

    // Save as YAML
    const filePath = path.join(rulesDir, `${rule.id}.yaml`);
    const content = yaml.dump(rule, {
        indent: 2,
        lineWidth: 120,
        noRefs: true,
    });

    await fs.writeFile(filePath, content, 'utf-8');
}

/**
 * Delete a rule from the repository
 */
export async function deleteRule(repoPath: string, ruleId: string): Promise<boolean> {
    const rule = await loadRule(repoPath, ruleId);
    if (!rule) return false;

    const filePath = path.join(repoPath, 'rules', rule.scope, `${ruleId}.yaml`);

    try {
        await fs.unlink(filePath);
        return true;
    } catch {
        return false;
    }
}
