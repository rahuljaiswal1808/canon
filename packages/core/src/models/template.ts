import { z } from 'zod';

/**
 * Template Type - What kind of template is generated?
 */
export const TemplateTypeSchema = z.enum([
    'api-contract',
    'error-model',
    'observability',
    'checklist',
    'ai-prompt'
]);
export type TemplateType = z.infer<typeof TemplateTypeSchema>;

/**
 * Template Section - A section within a template
 */
export const TemplateSectionSchema = z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    required: z.boolean().default(true),
    content: z.string(),
    format: z.enum(['json', 'yaml', 'markdown', 'typescript', 'text']).default('text'),
});
export type TemplateSection = z.infer<typeof TemplateSectionSchema>;

/**
 * Template Model - Generated templates from rules
 */
export const TemplateSchema = z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    type: TemplateTypeSchema,

    // Source rules that generated this template
    sourceRuleIds: z.array(z.string()),

    // Template content
    sections: z.array(TemplateSectionSchema),

    // Metadata
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    generatedAt: z.string().datetime(),
});

export type Template = z.infer<typeof TemplateSchema>;

/**
 * Validation Result - Result of template validation
 */
export const ValidationResultSchema = z.object({
    valid: z.boolean(),
    ruleId: z.string(),
    templateId: z.string().optional(),
    violations: z.array(z.object({
        sectionId: z.string(),
        message: z.string(),
        severity: z.enum(['error', 'warning', 'info']),
        suggestion: z.string().optional(),
    })),
});

export type ValidationResult = z.infer<typeof ValidationResultSchema>;
