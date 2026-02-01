import { Rule, Template, TemplateSection } from '@canon/core';

/**
 * Generate AI prompt template from rules
 */
export function generateAIPromptTemplate(rules: Rule[]): Template {
    const sections: TemplateSection[] = [];

    // System prompt section
    sections.push({
        id: 'system-prompt',
        name: 'System Prompt',
        description: 'System prompt for AI code generation',
        required: true,
        format: 'text',
        content: generateSystemPrompt(rules),
    });

    // Rule summary section
    sections.push({
        id: 'rules-summary',
        name: 'Rules Summary',
        description: 'Condensed rules for context window efficiency',
        required: true,
        format: 'markdown',
        content: generateRulesSummary(rules),
    });

    // Checklist section
    sections.push({
        id: 'checklist',
        name: 'Compliance Checklist',
        description: 'Checklist for AI to verify compliance',
        required: true,
        format: 'markdown',
        content: generateChecklist(rules),
    });

    // Examples section
    sections.push({
        id: 'examples',
        name: 'Reference Examples',
        description: 'Examples showing correct and incorrect implementations',
        required: false,
        format: 'markdown',
        content: generateExamples(rules),
    });

    return {
        id: 'ai-prompt',
        name: 'AI Prompt Template',
        description: 'Template for AI code generation prompts',
        type: 'ai-prompt',
        sourceRuleIds: rules.map(r => r.id),
        sections,
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
    };
}

function generateSystemPrompt(rules: Rule[]): string {
    const mandatoryRules = rules.filter(r => r.mandatory);
    const optionalRules = rules.filter(r => !r.mandatory);

    return `You are an expert software engineer who follows strict engineering standards.

CRITICAL: You MUST follow all mandatory rules when generating code. Missing any mandatory requirement is NOT acceptable.

## Mandatory Requirements (${mandatoryRules.length} rules)
${mandatoryRules.map(r => `- ${r.name}: ${r.description}`).join('\n')}

## Optional Best Practices (${optionalRules.length} rules)
${optionalRules.map(r => `- ${r.name}: ${r.description}`).join('\n')}

Before generating code, mentally verify:
1. All mandatory sections are included
2. Error handling follows the standard pattern
3. Logging uses structured format with required fields
4. Security best practices are followed
5. All required API fields are present

If you cannot include a mandatory requirement, STOP and explain why.`;
}

function generateRulesSummary(rules: Rule[]): string {
    const byScope = rules.reduce((acc, rule) => {
        if (!acc[rule.scope]) acc[rule.scope] = [];
        acc[rule.scope].push(rule);
        return acc;
    }, {} as Record<string, Rule[]>);

    const lines = ['# Engineering Standards Summary', ''];

    for (const [scope, scopeRules] of Object.entries(byScope)) {
        lines.push(`## ${scope.toUpperCase()}`);
        lines.push('');

        for (const rule of scopeRules) {
            const marker = rule.mandatory ? '🔴' : '🟡';
            lines.push(`${marker} **${rule.id}**: ${rule.name}`);

            for (const req of rule.requirements) {
                const reqMarker = req.required ? '  ✓' : '  ○';
                lines.push(`${reqMarker} ${req.description}`);
            }
            lines.push('');
        }
    }

    return lines.join('\n');
}

function generateChecklist(rules: Rule[]): string {
    const lines = [
        '# Compliance Checklist',
        '',
        'Before submitting code, verify ALL items are checked:',
        '',
    ];

    const mandatory = rules.filter(r => r.mandatory);
    const optional = rules.filter(r => !r.mandatory);

    if (mandatory.length > 0) {
        lines.push('## ❗ Mandatory (Must Complete)');
        lines.push('');
        for (const rule of mandatory) {
            lines.push(`### ${rule.name}`);
            for (const req of rule.requirements) {
                if (req.required) {
                    lines.push(`- [ ] ${req.description}`);
                }
            }
            lines.push('');
        }
    }

    if (optional.length > 0) {
        lines.push('## 💡 Recommended (Should Complete)');
        lines.push('');
        for (const rule of optional) {
            lines.push(`### ${rule.name}`);
            for (const req of rule.requirements) {
                lines.push(`- [ ] ${req.description}`);
            }
            lines.push('');
        }
    }

    return lines.join('\n');
}

function generateExamples(rules: Rule[]): string {
    const lines = ['# Reference Examples', ''];

    const rulesWithExamples = rules.filter(r => r.examples && r.examples.length > 0);

    if (rulesWithExamples.length === 0) {
        lines.push('*No examples available. Consider adding examples to your rules.*');
        return lines.join('\n');
    }

    for (const rule of rulesWithExamples) {
        lines.push(`## ${rule.name}`);
        lines.push('');

        const validExamples = rule.examples!.filter(e => e.valid);
        const invalidExamples = rule.examples!.filter(e => !e.valid);

        if (validExamples.length > 0) {
            lines.push('### ✅ Correct');
            for (const example of validExamples) {
                lines.push(`#### ${example.title}`);
                if (example.description) {
                    lines.push(example.description);
                }
                if (example.code) {
                    lines.push('```');
                    lines.push(example.code);
                    lines.push('```');
                }
                lines.push('');
            }
        }

        if (invalidExamples.length > 0) {
            lines.push('### ❌ Incorrect');
            for (const example of invalidExamples) {
                lines.push(`#### ${example.title}`);
                if (example.description) {
                    lines.push(example.description);
                }
                if (example.code) {
                    lines.push('```');
                    lines.push(example.code);
                    lines.push('```');
                }
                lines.push('');
            }
        }
    }

    return lines.join('\n');
}
