import { Rule, Template, TemplateSection } from '@canon/core';

/**
 * Generate error model template from rules
 */
export function generateErrorTemplate(rules: Rule[]): Template {
    const errorRules = rules.filter(
        r => r.concern === 'error-handling' || r.lifecycle === 'error'
    );

    const sections: TemplateSection[] = [];

    // Error schema section
    sections.push({
        id: 'error-schema',
        name: 'Error Response Schema',
        description: 'JSON Schema for error responses',
        required: true,
        format: 'json',
        content: generateErrorSchema(errorRules),
    });

    // Error codes section
    sections.push({
        id: 'error-codes',
        name: 'Error Codes',
        description: 'Standard error codes and their meanings',
        required: true,
        format: 'json',
        content: generateErrorCodes(errorRules),
    });

    // Error handling guidelines
    sections.push({
        id: 'guidelines',
        name: 'Error Handling Guidelines',
        description: 'Best practices for error handling',
        required: false,
        format: 'markdown',
        content: generateErrorGuidelines(errorRules),
    });

    // TypeScript interface
    sections.push({
        id: 'typescript-interface',
        name: 'TypeScript Interface',
        description: 'TypeScript interface for error responses',
        required: false,
        format: 'typescript',
        content: generateTypeScriptInterface(errorRules),
    });

    return {
        id: 'error-model',
        name: 'Error Model Template',
        description: 'Template for standardized error handling',
        type: 'error-model',
        sourceRuleIds: errorRules.map(r => r.id),
        sections,
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
    };
}

function generateErrorSchema(rules: Rule[]): string {
    // Collect required fields from rules
    const requiredFields = new Set(['error_code', 'message']);
    const properties: Record<string, unknown> = {
        error_code: {
            type: 'string',
            description: 'Unique error identifier for programmatic handling',
            pattern: '^[A-Z][A-Z0-9_]*$',
        },
        message: {
            type: 'string',
            description: 'Human-readable error message',
            minLength: 1,
        },
        trace_id: {
            type: 'string',
            description: 'Request trace ID for debugging',
            format: 'uuid',
        },
        timestamp: {
            type: 'string',
            description: 'When the error occurred',
            format: 'date-time',
        },
        path: {
            type: 'string',
            description: 'API path that generated the error',
        },
        details: {
            type: 'object',
            description: 'Additional error context',
            additionalProperties: true,
        },
    };

    // Enhance from rules
    for (const rule of rules) {
        for (const req of rule.requirements) {
            if (req.specification && typeof req.specification === 'object') {
                if ('error_schema' in req.specification) {
                    const fields = req.specification.error_schema as string[];
                    fields.forEach(f => requiredFields.add(f));
                }
            }
        }
    }

    const schema = {
        $schema: 'http://json-schema.org/draft-07/schema#',
        title: 'ErrorResponse',
        type: 'object',
        required: Array.from(requiredFields),
        properties,
        additionalProperties: false,
    };

    return JSON.stringify(schema, null, 2);
}

function generateErrorCodes(rules: Rule[]): string {
    const errorCodes = {
        // Client errors (4xx)
        BAD_REQUEST: {
            httpStatus: 400,
            message: 'The request was malformed or invalid',
        },
        UNAUTHORIZED: {
            httpStatus: 401,
            message: 'Authentication is required',
        },
        FORBIDDEN: {
            httpStatus: 403,
            message: 'Access denied',
        },
        NOT_FOUND: {
            httpStatus: 404,
            message: 'Resource not found',
        },
        VALIDATION_ERROR: {
            httpStatus: 400,
            message: 'Request validation failed',
        },
        RATE_LIMITED: {
            httpStatus: 429,
            message: 'Too many requests',
        },

        // Server errors (5xx)
        INTERNAL_ERROR: {
            httpStatus: 500,
            message: 'An internal error occurred',
        },
        SERVICE_UNAVAILABLE: {
            httpStatus: 503,
            message: 'Service temporarily unavailable',
        },
        TIMEOUT: {
            httpStatus: 504,
            message: 'Request timed out',
        },
    };

    return JSON.stringify(errorCodes, null, 2);
}

function generateErrorGuidelines(rules: Rule[]): string {
    const lines = [
        '# Error Handling Guidelines',
        '',
        '## Principles',
        '',
        '1. **Be Consistent**: Use the same error format across all APIs',
        '2. **Be Helpful**: Provide actionable error messages',
        '3. **Be Secure**: Never expose sensitive information in errors',
        '4. **Be Traceable**: Always include trace_id for debugging',
        '',
        '## Requirements from Rules',
        '',
    ];

    for (const rule of rules) {
        lines.push(`### ${rule.name}`);
        lines.push('');
        lines.push(rule.description);
        lines.push('');
        for (const req of rule.requirements) {
            lines.push(`- ${req.description}`);
        }
        lines.push('');
    }

    lines.push('## Best Practices');
    lines.push('');
    lines.push('- Log the full error with stack trace server-side');
    lines.push('- Return sanitized error to client');
    lines.push('- Use appropriate HTTP status codes');
    lines.push('- Include request ID in response headers');
    lines.push('- Document all error codes in API documentation');

    return lines.join('\n');
}

function generateTypeScriptInterface(rules: Rule[]): string {
    return `/**
 * Standard error response interface
 * Generated from Canon rules
 */
export interface ErrorResponse {
  /** Unique error identifier for programmatic handling */
  error_code: string;
  
  /** Human-readable error message */
  message: string;
  
  /** Request trace ID for debugging */
  trace_id: string;
  
  /** When the error occurred */
  timestamp?: string;
  
  /** API path that generated the error */
  path?: string;
  
  /** Additional error context */
  details?: Record<string, unknown>;
}

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  errorCode: string,
  message: string,
  traceId: string,
  details?: Record<string, unknown>
): ErrorResponse {
  return {
    error_code: errorCode,
    message,
    trace_id: traceId,
    timestamp: new Date().toISOString(),
    details,
  };
}

/**
 * Standard error codes
 */
export const ErrorCodes = {
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  TIMEOUT: 'TIMEOUT',
} as const;
`;
}
