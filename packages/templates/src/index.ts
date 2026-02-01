// Template generators
export * from './generators/api-template.js';
export * from './generators/error-template.js';
export * from './generators/observability-template.js';
export * from './generators/ai-prompt-template.js';
export * from './generators/docs-template.js';

import { Rule, Template } from '@canon/core';
import { generateApiTemplate } from './generators/api-template.js';
import { generateErrorTemplate } from './generators/error-template.js';
import { generateObservabilityTemplate } from './generators/observability-template.js';
import { generateAIPromptTemplate } from './generators/ai-prompt-template.js';

export type TemplateType = 'api-contract' | 'error-model' | 'observability' | 'ai-prompt' | 'all';

/**
 * Generate templates from rules
 */
export function generateTemplates(rules: Rule[], types: TemplateType[] = ['all']): Template[] {
    const templates: Template[] = [];
    const generateAll = types.includes('all');

    if (generateAll || types.includes('api-contract')) {
        templates.push(generateApiTemplate(rules));
    }

    if (generateAll || types.includes('error-model')) {
        templates.push(generateErrorTemplate(rules));
    }

    if (generateAll || types.includes('observability')) {
        templates.push(generateObservabilityTemplate(rules));
    }

    if (generateAll || types.includes('ai-prompt')) {
        templates.push(generateAIPromptTemplate(rules));
    }

    return templates;
}

/**
 * Generate a single template by type
 */
export function generateTemplate(rules: Rule[], type: TemplateType): Template | null {
    switch (type) {
        case 'api-contract':
            return generateApiTemplate(rules);
        case 'error-model':
            return generateErrorTemplate(rules);
        case 'observability':
            return generateObservabilityTemplate(rules);
        case 'ai-prompt':
            return generateAIPromptTemplate(rules);
        default:
            return null;
    }
}
