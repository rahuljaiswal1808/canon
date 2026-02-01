import OpenAI from 'openai';
import { Rule, RuleSchema, RuleScope, RuleLifecycle, RuleConcern } from '../models/rule.js';

export interface ParseResult {
    success: boolean;
    rule?: Rule;
    clarificationNeeded?: {
        question: string;
        options?: string[];
    };
    error?: string;
}

export interface ParserConfig {
    apiKey: string;
    model?: string;
    baseUrl?: string;
}

const SYSTEM_PROMPT = `You are an expert engineering standards analyst. Your task is to convert natural language descriptions of engineering rules into structured, enforceable rule definitions.

A rule defines WHAT must exist, not HOW it is implemented. Rules are declarative and stack-neutral.

When given a natural language description, extract:
1. Rule ID: A unique lowercase identifier with hyphens (e.g., "api-error-001")
2. Name: A short, descriptive name (max 100 chars)
3. Description: A clear explanation of the rule
4. Scope: One of: api, service, module, job
5. Lifecycle: One of: request, response, error, startup, shutdown, any
6. Concern: One of: validation, error-handling, logging, monitoring, security, performance, documentation, testing
7. Severity: error (must fix), warning (should fix), info (recommendation)
8. Mandatory: true/false
9. Requirements: Specific, verifiable requirements

If the input is ambiguous, respond with clarifying questions.
If the input cannot be converted to a verifiable rule, explain why.

Respond in JSON format with either:
- A valid rule object
- A clarification object with "question" and optional "options" array
- An error object with "error" message`;

const EXTRACTION_PROMPT = `Convert the following natural language rule description into a structured rule.

Natural Language Input:
"""
{input}
"""

Existing rules for context (check for conflicts):
{existingRules}

Respond with valid JSON only. No markdown, no explanations outside JSON.`;

export class NLPParser {
    private client: OpenAI;
    private model: string;

    constructor(config: ParserConfig) {
        this.client = new OpenAI({
            apiKey: config.apiKey,
            baseURL: config.baseUrl,
        });
        this.model = config.model || 'gpt-4-turbo-preview';
    }

    /**
     * Parse natural language input into a structured rule
     */
    async parse(input: string, existingRules: Rule[] = []): Promise<ParseResult> {
        try {
            const existingRulesContext = existingRules.length > 0
                ? existingRules.map(r => `- ${r.id}: ${r.name}`).join('\n')
                : 'None';

            const userPrompt = EXTRACTION_PROMPT
                .replace('{input}', input)
                .replace('{existingRules}', existingRulesContext);

            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: userPrompt },
                ],
                response_format: { type: 'json_object' },
                temperature: 0.3,
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                return { success: false, error: 'No response from AI' };
            }

            const parsed = JSON.parse(content);

            // Check if clarification is needed
            if (parsed.question) {
                return {
                    success: false,
                    clarificationNeeded: {
                        question: parsed.question,
                        options: parsed.options,
                    },
                };
            }

            // Check for error
            if (parsed.error) {
                return { success: false, error: parsed.error };
            }

            // Add natural language source
            parsed.naturalLanguageSource = input;

            // Validate the rule
            const validated = RuleSchema.safeParse(parsed);
            if (!validated.success) {
                return {
                    success: false,
                    error: `Invalid rule structure: ${validated.error.errors.map(e => e.message).join(', ')}`,
                };
            }

            return { success: true, rule: validated.data };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: `Parse error: ${message}` };
        }
    }

    /**
     * Enhance a rule with additional context or clarifications
     */
    async enhance(rule: Rule, additionalContext: string): Promise<ParseResult> {
        const enhancePrompt = `Enhance this existing rule with additional context.

Current Rule:
${JSON.stringify(rule, null, 2)}

Additional Context:
${additionalContext}

Return the enhanced rule as valid JSON.`;

        try {
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: enhancePrompt },
                ],
                response_format: { type: 'json_object' },
                temperature: 0.3,
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                return { success: false, error: 'No response from AI' };
            }

            const parsed = JSON.parse(content);
            const validated = RuleSchema.safeParse(parsed);

            if (!validated.success) {
                return {
                    success: false,
                    error: `Invalid rule structure: ${validated.error.errors.map(e => e.message).join(', ')}`,
                };
            }

            return { success: true, rule: validated.data };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: `Enhancement error: ${message}` };
        }
    }

    /**
     * Suggest rule improvements or identify ambiguities
     */
    async analyze(rule: Rule): Promise<{ suggestions: string[]; issues: string[] }> {
        const analyzePrompt = `Analyze this engineering rule and identify:
1. Potential improvements to make it more specific/enforceable
2. Ambiguities that should be clarified
3. Missing requirements that are typically expected

Rule:
${JSON.stringify(rule, null, 2)}

Respond with JSON containing "suggestions" and "issues" arrays.`;

        try {
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: analyzePrompt },
                ],
                response_format: { type: 'json_object' },
                temperature: 0.5,
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                return { suggestions: [], issues: [] };
            }

            const parsed = JSON.parse(content);
            return {
                suggestions: parsed.suggestions || [],
                issues: parsed.issues || [],
            };
        } catch {
            return { suggestions: [], issues: [] };
        }
    }
}

/**
 * Create a parser instance with configuration
 */
export function createParser(config: ParserConfig): NLPParser {
    return new NLPParser(config);
}
