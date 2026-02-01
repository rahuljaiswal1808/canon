import { Rule, RuleSchema } from '../models/rule.js';

export interface ValidationIssue {
    field: string;
    message: string;
    severity: 'error' | 'warning' | 'info';
}

export interface RuleValidationResult {
    valid: boolean;
    issues: ValidationIssue[];
}

/**
 * Validate a rule for completeness and correctness
 */
export function validateRule(rule: unknown): RuleValidationResult {
    const issues: ValidationIssue[] = [];

    // Schema validation
    const schemaResult = RuleSchema.safeParse(rule);
    if (!schemaResult.success) {
        for (const error of schemaResult.error.errors) {
            issues.push({
                field: error.path.join('.'),
                message: error.message,
                severity: 'error',
            });
        }
        return { valid: false, issues };
    }

    const validRule = schemaResult.data;

    // Business logic validations
    issues.push(...validateRequirements(validRule));
    issues.push(...validateMetadata(validRule));
    issues.push(...validateExamples(validRule));

    const hasErrors = issues.some(i => i.severity === 'error');
    return { valid: !hasErrors, issues };
}

/**
 * Validate requirements are well-formed
 */
function validateRequirements(rule: Rule): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    if (rule.requirements.length === 0) {
        issues.push({
            field: 'requirements',
            message: 'Rule must have at least one requirement',
            severity: 'error',
        });
    }

    for (let i = 0; i < rule.requirements.length; i++) {
        const req = rule.requirements[i];

        // Check for vague descriptions
        if (req.description.length < 10) {
            issues.push({
                field: `requirements[${i}].description`,
                message: 'Requirement description is too short to be actionable',
                severity: 'warning',
            });
        }

        // Check for verifiability keywords
        const vagueWords = ['should', 'might', 'could', 'may', 'possibly'];
        const hasVagueWords = vagueWords.some(word =>
            req.description.toLowerCase().includes(word)
        );

        if (hasVagueWords && req.required) {
            issues.push({
                field: `requirements[${i}].description`,
                message: 'Required requirement uses vague language. Consider using "must" or "shall".',
                severity: 'warning',
            });
        }
    }

    return issues;
}

/**
 * Validate metadata is complete
 */
function validateMetadata(rule: Rule): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    // Check owner for enforced rules
    if (rule.status === 'enforced' && !rule.owner) {
        issues.push({
            field: 'owner',
            message: 'Enforced rules should have an owner assigned',
            severity: 'warning',
        });
    }

    // Check tags for discoverability
    if (rule.tags.length === 0) {
        issues.push({
            field: 'tags',
            message: 'Consider adding tags for better discoverability',
            severity: 'info',
        });
    }

    return issues;
}

/**
 * Validate examples are helpful
 */
function validateExamples(rule: Rule): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    if (!rule.examples || rule.examples.length === 0) {
        issues.push({
            field: 'examples',
            message: 'Consider adding examples to help developers understand the rule',
            severity: 'info',
        });
        return issues;
    }

    const hasValidExample = rule.examples.some(e => e.valid);
    const hasInvalidExample = rule.examples.some(e => !e.valid);

    if (!hasValidExample) {
        issues.push({
            field: 'examples',
            message: 'Include at least one valid example showing correct implementation',
            severity: 'warning',
        });
    }

    if (!hasInvalidExample) {
        issues.push({
            field: 'examples',
            message: 'Consider adding an invalid example to show what to avoid',
            severity: 'info',
        });
    }

    return issues;
}

/**
 * Quick validation check - returns true only if no errors
 */
export function isValidRule(rule: unknown): rule is Rule {
    const result = validateRule(rule);
    return result.valid;
}

/**
 * Format validation issues for display
 */
export function formatValidationIssues(issues: ValidationIssue[]): string {
    if (issues.length === 0) return 'No issues found';

    const grouped = {
        error: issues.filter(i => i.severity === 'error'),
        warning: issues.filter(i => i.severity === 'warning'),
        info: issues.filter(i => i.severity === 'info'),
    };

    const lines: string[] = [];

    if (grouped.error.length > 0) {
        lines.push('❌ Errors:');
        grouped.error.forEach(i => lines.push(`   • ${i.field}: ${i.message}`));
    }

    if (grouped.warning.length > 0) {
        lines.push('⚠️  Warnings:');
        grouped.warning.forEach(i => lines.push(`   • ${i.field}: ${i.message}`));
    }

    if (grouped.info.length > 0) {
        lines.push('ℹ️  Info:');
        grouped.info.forEach(i => lines.push(`   • ${i.field}: ${i.message}`));
    }

    return lines.join('\n');
}
