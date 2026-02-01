import { z } from 'zod';

/**
 * Rule Scope - What component type does this rule apply to?
 */
export const RuleScopeSchema = z.enum(['api', 'service', 'module', 'job']);
export type RuleScope = z.infer<typeof RuleScopeSchema>;

/**
 * Rule Lifecycle - At what point in the lifecycle does this rule apply?
 */
export const RuleLifecycleSchema = z.enum(['request', 'response', 'error', 'startup', 'shutdown', 'any']);
export type RuleLifecycle = z.infer<typeof RuleLifecycleSchema>;

/**
 * Rule Concern - What aspect of engineering does this rule address?
 */
export const RuleConcernSchema = z.enum([
    'validation',
    'error-handling',
    'logging',
    'monitoring',
    'security',
    'performance',
    'documentation',
    'testing'
]);
export type RuleConcern = z.infer<typeof RuleConcernSchema>;

/**
 * Rule Status - Governance workflow state
 */
export const RuleStatusSchema = z.enum(['draft', 'review', 'approved', 'enforced', 'deprecated']);
export type RuleStatus = z.infer<typeof RuleStatusSchema>;

/**
 * Rule Severity - How critical is this rule?
 */
export const RuleSeveritySchema = z.enum(['error', 'warning', 'info']);
export type RuleSeverity = z.infer<typeof RuleSeveritySchema>;

/**
 * Requirement Schema - Specific requirements within a rule
 */
export const RequirementSchema = z.object({
    id: z.string(),
    description: z.string(),
    type: z.enum(['field', 'schema', 'behavior', 'constraint']),
    required: z.boolean().default(true),
    specification: z.record(z.unknown()).optional(),
});
export type Requirement = z.infer<typeof RequirementSchema>;

/**
 * Canonical Rule Model - The core data structure for all rules
 */
export const RuleSchema = z.object({
    // Identification
    id: z.string().regex(/^[a-z0-9-]+$/, 'ID must be lowercase alphanumeric with hyphens'),
    name: z.string().min(1).max(100),
    description: z.string().min(1),

    // Classification
    scope: RuleScopeSchema,
    lifecycle: RuleLifecycleSchema,
    concern: RuleConcernSchema,

    // Governance
    status: RuleStatusSchema.default('draft'),
    severity: RuleSeveritySchema.default('error'),
    mandatory: z.boolean().default(true),

    // Requirements
    requirements: z.array(RequirementSchema).min(1),

    // Metadata
    tags: z.array(z.string()).default([]),
    owner: z.string().optional(),
    version: z.string().regex(/^\d+\.\d+\.\d+$/).default('1.0.0'),

    // Timestamps
    createdAt: z.string().datetime().optional(),
    updatedAt: z.string().datetime().optional(),

    // Natural language source
    naturalLanguageSource: z.string().optional(),

    // Examples for AI and documentation
    examples: z.array(z.object({
        title: z.string(),
        description: z.string().optional(),
        code: z.string().optional(),
        valid: z.boolean(),
    })).optional(),
});

export type Rule = z.infer<typeof RuleSchema>;

/**
 * Rule Creation Input - For creating new rules
 */
export const RuleCreateInputSchema = RuleSchema.omit({
    createdAt: true,
    updatedAt: true,
    version: true,
}).partial({
    status: true,
    severity: true,
    mandatory: true,
    tags: true,
});

export type RuleCreateInput = z.infer<typeof RuleCreateInputSchema>;

/**
 * Rule Update Input - For updating existing rules
 */
export const RuleUpdateInputSchema = RuleSchema.partial().required({ id: true });
export type RuleUpdateInput = z.infer<typeof RuleUpdateInputSchema>;

/**
 * Parse and validate a rule object against the schema
 */
export function parseRule(rule: unknown): { success: true; data: Rule } | { success: false; errors: z.ZodError } {
    const result = RuleSchema.safeParse(rule);
    if (result.success) {
        return { success: true, data: result.data };
    }
    return { success: false, errors: result.error };
}

/**
 * Create a new rule with defaults
 */
export function createRule(input: RuleCreateInput): Rule {
    const now = new Date().toISOString();
    return RuleSchema.parse({
        ...input,
        version: '1.0.0',
        createdAt: now,
        updatedAt: now,
    });
}
