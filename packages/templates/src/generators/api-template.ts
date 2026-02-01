import { Rule, Template, TemplateSection } from '@canon/core';

/**
 * Generate API contract template from rules
 */
export function generateApiTemplate(rules: Rule[]): Template {
    const apiRules = rules.filter(r => r.scope === 'api');
    const sections: TemplateSection[] = [];

    // Request section
    const requestRules = apiRules.filter(r => r.lifecycle === 'request');
    if (requestRules.length > 0) {
        sections.push({
            id: 'request',
            name: 'Request Requirements',
            description: 'Requirements for API requests',
            required: true,
            format: 'markdown',
            content: generateRequestSection(requestRules),
        });
    }

    // Response section
    const responseRules = apiRules.filter(r => r.lifecycle === 'response');
    if (responseRules.length > 0) {
        sections.push({
            id: 'response',
            name: 'Response Requirements',
            description: 'Requirements for API responses',
            required: true,
            format: 'markdown',
            content: generateResponseSection(responseRules),
        });
    }

    // Error section
    const errorRules = apiRules.filter(r => r.lifecycle === 'error');
    if (errorRules.length > 0) {
        sections.push({
            id: 'error',
            name: 'Error Handling',
            description: 'Requirements for error responses',
            required: true,
            format: 'json',
            content: generateErrorSection(errorRules),
        });
    }

    // Validation section
    const validationRules = apiRules.filter(r => r.concern === 'validation');
    if (validationRules.length > 0) {
        sections.push({
            id: 'validation',
            name: 'Validation Requirements',
            description: 'Input validation requirements',
            required: true,
            format: 'markdown',
            content: generateValidationSection(validationRules),
        });
    }

    // Security section
    const securityRules = apiRules.filter(r => r.concern === 'security');
    if (securityRules.length > 0) {
        sections.push({
            id: 'security',
            name: 'Security Requirements',
            description: 'Security requirements for the API',
            required: true,
            format: 'markdown',
            content: generateSecuritySection(securityRules),
        });
    }

    return {
        id: 'api-contract',
        name: 'API Contract Template',
        description: 'Template for API implementation requirements',
        type: 'api-contract',
        sourceRuleIds: apiRules.map(r => r.id),
        sections,
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
    };
}

function generateRequestSection(rules: Rule[]): string {
    const lines = ['## Request Requirements', ''];

    for (const rule of rules) {
        lines.push(`### ${rule.name}`);
        lines.push(rule.description);
        lines.push('');
        lines.push('**Requirements:**');
        for (const req of rule.requirements) {
            const marker = req.required ? '✅' : '☐';
            lines.push(`- ${marker} ${req.description}`);
        }
        lines.push('');
    }

    return lines.join('\n');
}

function generateResponseSection(rules: Rule[]): string {
    const lines = ['## Response Requirements', ''];

    for (const rule of rules) {
        lines.push(`### ${rule.name}`);
        lines.push(rule.description);
        lines.push('');
        lines.push('**Requirements:**');
        for (const req of rule.requirements) {
            const marker = req.required ? '✅' : '☐';
            lines.push(`- ${marker} ${req.description}`);
        }
        lines.push('');
    }

    return lines.join('\n');
}

function generateErrorSection(rules: Rule[]): string {
    const errorSchema: Record<string, unknown> = {
        type: 'object',
        required: ['error_code', 'message'],
        properties: {
            error_code: { type: 'string', description: 'Unique error identifier' },
            message: { type: 'string', description: 'Human-readable error message' },
            trace_id: { type: 'string', description: 'Request trace identifier' },
            details: { type: 'object', description: 'Additional error details' },
        },
    };

    // Enhance from rules
    for (const rule of rules) {
        for (const req of rule.requirements) {
            if (req.specification && typeof req.specification === 'object') {
                if ('error_schema' in req.specification) {
                    const fields = req.specification.error_schema as string[];
                    errorSchema.required = fields;
                }
            }
        }
    }

    return JSON.stringify(errorSchema, null, 2);
}

function generateValidationSection(rules: Rule[]): string {
    const lines = ['## Validation Requirements', ''];

    for (const rule of rules) {
        lines.push(`### ${rule.name}`);
        lines.push(rule.description);
        lines.push('');
        for (const req of rule.requirements) {
            lines.push(`- ${req.description}`);
        }
        lines.push('');
    }

    return lines.join('\n');
}

function generateSecuritySection(rules: Rule[]): string {
    const lines = ['## Security Requirements', ''];

    for (const rule of rules) {
        lines.push(`### ${rule.name}`);
        lines.push(`**Severity:** ${rule.severity}`);
        lines.push('');
        lines.push(rule.description);
        lines.push('');
        for (const req of rule.requirements) {
            const marker = req.required ? '🔒' : '⚠️';
            lines.push(`- ${marker} ${req.description}`);
        }
        lines.push('');
    }

    return lines.join('\n');
}
