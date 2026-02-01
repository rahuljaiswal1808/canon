import OpenAI from 'openai';
import { Rule } from '../models/rule.js';

export interface Conflict {
    ruleA: string;
    ruleB: string;
    type: 'direct' | 'overlap' | 'precedence';
    description: string;
    severity: 'error' | 'warning';
    resolution?: string;
}

export interface ConflictDetectionResult {
    hasConflicts: boolean;
    conflicts: Conflict[];
}

export interface ConflictDetectorConfig {
    apiKey: string;
    model?: string;
    baseUrl?: string;
}

const CONFLICT_SYSTEM_PROMPT = `You are an expert at analyzing engineering rules for conflicts.

Types of conflicts:
1. DIRECT: Two rules explicitly contradict each other (e.g., "must use X" vs "must not use X")
2. OVERLAP: Two rules cover the same area with different requirements
3. PRECEDENCE: Two rules could both apply but it's unclear which takes priority

When analyzing rules, consider:
- Scope overlap (api, service, module, job)
- Lifecycle overlap (request, response, error, startup)
- Concern overlap (validation, error-handling, logging, etc.)
- Requirement compatibility

Respond in JSON format with an array of conflicts found.`;

export class ConflictDetector {
    private client: OpenAI;
    private model: string;

    constructor(config: ConflictDetectorConfig) {
        this.client = new OpenAI({
            apiKey: config.apiKey,
            baseURL: config.baseUrl,
        });
        this.model = config.model || 'gpt-4-turbo-preview';
    }

    /**
     * Detect conflicts between a new rule and existing rules
     */
    async detectConflicts(newRule: Rule, existingRules: Rule[]): Promise<ConflictDetectionResult> {
        if (existingRules.length === 0) {
            return { hasConflicts: false, conflicts: [] };
        }

        // First, do quick local checks
        const localConflicts = this.quickConflictCheck(newRule, existingRules);

        // Then, use AI for deeper semantic analysis
        const aiConflicts = await this.deepConflictCheck(newRule, existingRules);

        // Merge and deduplicate
        const allConflicts = [...localConflicts, ...aiConflicts];
        const uniqueConflicts = this.deduplicateConflicts(allConflicts);

        return {
            hasConflicts: uniqueConflicts.length > 0,
            conflicts: uniqueConflicts,
        };
    }

    /**
     * Quick local conflict detection without AI
     */
    private quickConflictCheck(newRule: Rule, existingRules: Rule[]): Conflict[] {
        const conflicts: Conflict[] = [];

        for (const existing of existingRules) {
            // Check for duplicate ID
            if (existing.id === newRule.id) {
                conflicts.push({
                    ruleA: newRule.id,
                    ruleB: existing.id,
                    type: 'direct',
                    description: 'Duplicate rule ID',
                    severity: 'error',
                    resolution: 'Use a unique rule ID',
                });
                continue;
            }

            // Check for same scope, lifecycle, and concern
            if (
                existing.scope === newRule.scope &&
                existing.lifecycle === newRule.lifecycle &&
                existing.concern === newRule.concern
            ) {
                conflicts.push({
                    ruleA: newRule.id,
                    ruleB: existing.id,
                    type: 'overlap',
                    description: `Both rules address ${newRule.concern} for ${newRule.scope} ${newRule.lifecycle}`,
                    severity: 'warning',
                    resolution: 'Consider merging rules or clarifying precedence',
                });
            }
        }

        return conflicts;
    }

    /**
     * Deep semantic conflict analysis using AI
     */
    private async deepConflictCheck(newRule: Rule, existingRules: Rule[]): Promise<Conflict[]> {
        // Only check rules with potential overlap
        const potentialConflicts = existingRules.filter(r =>
            r.scope === newRule.scope || r.concern === newRule.concern
        );

        if (potentialConflicts.length === 0) {
            return [];
        }

        const prompt = `Analyze these rules for semantic conflicts.

NEW RULE:
${JSON.stringify(newRule, null, 2)}

EXISTING RULES:
${JSON.stringify(potentialConflicts, null, 2)}

Find any conflicts and respond with JSON:
{
  "conflicts": [
    {
      "ruleA": "new-rule-id",
      "ruleB": "existing-rule-id",
      "type": "direct|overlap|precedence",
      "description": "explanation",
      "severity": "error|warning",
      "resolution": "suggested fix"
    }
  ]
}

If no conflicts, respond with: { "conflicts": [] }`;

        try {
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: CONFLICT_SYSTEM_PROMPT },
                    { role: 'user', content: prompt },
                ],
                response_format: { type: 'json_object' },
                temperature: 0.2,
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                return [];
            }

            const parsed = JSON.parse(content);
            return (parsed.conflicts || []) as Conflict[];
        } catch {
            return [];
        }
    }

    /**
     * Deduplicate conflicts by ruleA+ruleB combination
     */
    private deduplicateConflicts(conflicts: Conflict[]): Conflict[] {
        const seen = new Set<string>();
        return conflicts.filter(c => {
            const key = [c.ruleA, c.ruleB].sort().join('|');
            if (seen.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
    }

    /**
     * Check all rules in a repository for conflicts
     */
    async checkAllConflicts(rules: Rule[]): Promise<ConflictDetectionResult> {
        const allConflicts: Conflict[] = [];

        // Check each pair of rules
        for (let i = 0; i < rules.length; i++) {
            for (let j = i + 1; j < rules.length; j++) {
                const result = await this.detectConflicts(rules[i], [rules[j]]);
                allConflicts.push(...result.conflicts);
            }
        }

        return {
            hasConflicts: allConflicts.length > 0,
            conflicts: this.deduplicateConflicts(allConflicts),
        };
    }
}

/**
 * Create a conflict detector instance
 */
export function createConflictDetector(config: ConflictDetectorConfig): ConflictDetector {
    return new ConflictDetector(config);
}

/**
 * Format conflicts for display
 */
export function formatConflicts(conflicts: Conflict[]): string {
    if (conflicts.length === 0) {
        return '✅ No conflicts detected';
    }

    const lines = ['⚠️  Conflicts Detected:', ''];

    for (const conflict of conflicts) {
        const icon = conflict.severity === 'error' ? '❌' : '⚠️';
        lines.push(`${icon} ${conflict.type.toUpperCase()}: ${conflict.ruleA} ↔ ${conflict.ruleB}`);
        lines.push(`   ${conflict.description}`);
        if (conflict.resolution) {
            lines.push(`   💡 ${conflict.resolution}`);
        }
        lines.push('');
    }

    return lines.join('\n');
}
