import fs from 'fs/promises';
import path from 'path';
import yaml from 'js-yaml';
import { glob } from 'glob';
import { Rule, Template, ValidationResult } from '@canon/core';

export interface Violation {
    ruleId: string;
    ruleName: string;
    file: string;
    line?: number;
    message: string;
    severity: 'error' | 'warning' | 'info';
    suggestion?: string;
}

export interface ArtifactValidationResult {
    file: string;
    valid: boolean;
    violations: Violation[];
}

export interface ValidatorConfig {
    rulesPath: string;
    artifactsPath: string;
    patterns?: string[];
}

/**
 * Validate artifacts against Canon rules and templates
 */
export class ArtifactValidator {
    private config: ValidatorConfig;
    private rules: Rule[] = [];

    constructor(config: ValidatorConfig) {
        this.config = config;
    }

    /**
     * Load rules from the rules directory
     */
    async loadRules(): Promise<void> {
        const rulesDir = this.config.rulesPath;
        const ruleFiles = await glob('**/*.{yaml,yml,json}', { cwd: rulesDir });

        this.rules = [];

        for (const file of ruleFiles) {
            const filePath = path.join(rulesDir, file);
            const content = await fs.readFile(filePath, 'utf-8');

            let rule: Rule;
            if (file.endsWith('.json')) {
                rule = JSON.parse(content);
            } else {
                rule = yaml.load(content) as Rule;
            }

            this.rules.push(rule);
        }
    }

    /**
     * Validate all artifacts
     */
    async validateAll(): Promise<ArtifactValidationResult[]> {
        const patterns = this.config.patterns || ['**/*.ts', '**/*.js', '**/*.yaml', '**/*.json'];
        const results: ArtifactValidationResult[] = [];

        for (const pattern of patterns) {
            const files = await glob(pattern, {
                cwd: this.config.artifactsPath,
                ignore: ['**/node_modules/**', '**/dist/**'],
            });

            for (const file of files) {
                const filePath = path.join(this.config.artifactsPath, file);
                const result = await this.validateFile(filePath);
                results.push(result);
            }
        }

        return results;
    }

    /**
     * Validate a single file
     */
    async validateFile(filePath: string): Promise<ArtifactValidationResult> {
        const violations: Violation[] = [];
        const content = await fs.readFile(filePath, 'utf-8');
        const ext = path.extname(filePath);

        // Apply relevant rules
        for (const rule of this.rules) {
            if (rule.status !== 'enforced' && rule.status !== 'approved') {
                continue;
            }

            const ruleViolations = await this.checkRule(rule, filePath, content, ext);
            violations.push(...ruleViolations);
        }

        return {
            file: filePath,
            valid: violations.filter(v => v.severity === 'error').length === 0,
            violations,
        };
    }

    /**
     * Check a single rule against file content
     */
    private async checkRule(
        rule: Rule,
        filePath: string,
        content: string,
        ext: string
    ): Promise<Violation[]> {
        const violations: Violation[] = [];

        for (const req of rule.requirements) {
            if (!req.required) continue;

            // Check based on requirement type
            switch (req.type) {
                case 'field':
                    violations.push(...this.checkFieldRequirement(rule, req, filePath, content, ext));
                    break;
                case 'schema':
                    violations.push(...this.checkSchemaRequirement(rule, req, filePath, content, ext));
                    break;
                case 'behavior':
                    violations.push(...this.checkBehaviorRequirement(rule, req, filePath, content));
                    break;
            }
        }

        return violations;
    }

    /**
     * Check field requirement (e.g., required JSON fields)
     */
    private checkFieldRequirement(
        rule: Rule,
        req: { id: string; description: string; specification?: Record<string, unknown> },
        filePath: string,
        content: string,
        ext: string
    ): Violation[] {
        const violations: Violation[] = [];

        if (ext === '.json' && req.specification?.required_fields) {
            try {
                const parsed = JSON.parse(content);
                const requiredFields = req.specification.required_fields as string[];

                for (const field of requiredFields) {
                    if (!(field in parsed)) {
                        violations.push({
                            ruleId: rule.id,
                            ruleName: rule.name,
                            file: filePath,
                            message: `Missing required field: ${field}`,
                            severity: rule.severity,
                            suggestion: `Add the "${field}" field to satisfy: ${req.description}`,
                        });
                    }
                }
            } catch {
                // Not valid JSON, skip
            }
        }

        return violations;
    }

    /**
     * Check schema requirement (e.g., error response schema)
     */
    private checkSchemaRequirement(
        rule: Rule,
        req: { id: string; description: string; specification?: Record<string, unknown> },
        filePath: string,
        content: string,
        ext: string
    ): Violation[] {
        const violations: Violation[] = [];

        // Check for error schema in API handlers
        if (rule.concern === 'error-handling' && (ext === '.ts' || ext === '.js')) {
            // Check for structured error response patterns
            if (rule.lifecycle === 'error') {
                const hasErrorCode = content.includes('error_code') || content.includes('errorCode');
                const hasTraceId = content.includes('trace_id') || content.includes('traceId');

                if (!hasErrorCode) {
                    violations.push({
                        ruleId: rule.id,
                        ruleName: rule.name,
                        file: filePath,
                        message: 'Error responses should include error_code',
                        severity: 'warning',
                        suggestion: 'Add error_code to error responses for programmatic handling',
                    });
                }

                if (!hasTraceId) {
                    violations.push({
                        ruleId: rule.id,
                        ruleName: rule.name,
                        file: filePath,
                        message: 'Error responses should include trace_id',
                        severity: 'warning',
                        suggestion: 'Add trace_id to error responses for debugging',
                    });
                }
            }
        }

        return violations;
    }

    /**
     * Check behavior requirement (e.g., logging patterns)
     */
    private checkBehaviorRequirement(
        rule: Rule,
        req: { id: string; description: string; specification?: Record<string, unknown> },
        filePath: string,
        content: string
    ): Violation[] {
        const violations: Violation[] = [];

        // Check for logging patterns
        if (rule.concern === 'logging') {
            const hasStructuredLogging =
                content.includes('logger.') ||
                content.includes('winston') ||
                content.includes('pino') ||
                content.includes('bunyan');

            const hasConsoleLog = content.includes('console.log');

            if (hasConsoleLog && !hasStructuredLogging) {
                violations.push({
                    ruleId: rule.id,
                    ruleName: rule.name,
                    file: filePath,
                    message: 'Using console.log instead of structured logging',
                    severity: 'warning',
                    suggestion: 'Replace console.log with a structured logger',
                });
            }
        }

        return violations;
    }

    /**
     * Get loaded rules
     */
    getRules(): Rule[] {
        return this.rules;
    }
}

/**
 * Create a validator instance
 */
export function createValidator(config: ValidatorConfig): ArtifactValidator {
    return new ArtifactValidator(config);
}
