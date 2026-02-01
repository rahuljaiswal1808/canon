import { Rule, Template, TemplateSection } from '@canon/core';

/**
 * Generate observability template from rules
 */
export function generateObservabilityTemplate(rules: Rule[]): Template {
    const observabilityRules = rules.filter(
        r => r.concern === 'logging' || r.concern === 'monitoring'
    );

    const sections: TemplateSection[] = [];

    // Logging section
    const loggingRules = rules.filter(r => r.concern === 'logging');
    if (loggingRules.length > 0) {
        sections.push({
            id: 'logging',
            name: 'Logging Requirements',
            description: 'Structured logging requirements',
            required: true,
            format: 'json',
            content: generateLoggingSection(loggingRules),
        });
    }

    // Metrics section
    const metricsRules = rules.filter(r => r.concern === 'monitoring');
    sections.push({
        id: 'metrics',
        name: 'Metrics Requirements',
        description: 'Required metrics and their definitions',
        required: true,
        format: 'json',
        content: generateMetricsSection(metricsRules),
    });

    // Tracing section
    sections.push({
        id: 'tracing',
        name: 'Distributed Tracing',
        description: 'Tracing requirements',
        required: true,
        format: 'markdown',
        content: generateTracingSection(rules),
    });

    // Health checks section
    sections.push({
        id: 'health-checks',
        name: 'Health Check Requirements',
        description: 'Health and readiness probe requirements',
        required: true,
        format: 'json',
        content: generateHealthCheckSection(rules),
    });

    return {
        id: 'observability',
        name: 'Observability Template',
        description: 'Template for logging, metrics, and tracing requirements',
        type: 'observability',
        sourceRuleIds: observabilityRules.map(r => r.id),
        sections,
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
    };
}

function generateLoggingSection(rules: Rule[]): string {
    const loggingConfig = {
        format: 'json',
        required_fields: [
            'timestamp',
            'level',
            'message',
            'service',
            'trace_id',
        ],
        levels: {
            error: 'Application errors that need attention',
            warn: 'Potential issues or degraded behavior',
            info: 'Normal operational messages',
            debug: 'Detailed debugging information',
        },
        guidelines: [
            'Always use structured logging (JSON format)',
            'Include trace_id for request correlation',
            'Never log sensitive data (passwords, tokens, PII)',
            'Use appropriate log levels',
            'Include relevant context (user_id, request_id)',
        ],
    };

    // Enhance from rules
    for (const rule of rules) {
        for (const req of rule.requirements) {
            if (req.specification && typeof req.specification === 'object') {
                if ('required_fields' in req.specification) {
                    const fields = req.specification.required_fields as string[];
                    loggingConfig.required_fields = [
                        ...new Set([...loggingConfig.required_fields, ...fields]),
                    ];
                }
            }
        }
    }

    return JSON.stringify(loggingConfig, null, 2);
}

function generateMetricsSection(rules: Rule[]): string {
    const metricsConfig = {
        required_metrics: [
            {
                name: 'http_requests_total',
                type: 'counter',
                description: 'Total HTTP requests',
                labels: ['method', 'path', 'status_code'],
            },
            {
                name: 'http_request_duration_seconds',
                type: 'histogram',
                description: 'HTTP request latency',
                labels: ['method', 'path'],
                buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
            },
            {
                name: 'http_requests_in_progress',
                type: 'gauge',
                description: 'Number of HTTP requests currently being processed',
                labels: ['method'],
            },
        ],
        naming_conventions: {
            prefix: 'service_name_',
            units: 'Use _seconds, _bytes, _total as suffixes',
            labels: 'Use snake_case for label names',
        },
        guidelines: [
            'Use Prometheus-compatible metric names',
            'Include service-level metrics (latency, throughput, errors)',
            'Add business metrics where applicable',
            'Set up alerting on critical metrics',
        ],
    };

    return JSON.stringify(metricsConfig, null, 2);
}

function generateTracingSection(rules: Rule[]): string {
    return `# Distributed Tracing Requirements

## Overview
All services must implement distributed tracing to enable request flow visibility.

## Requirements

### Trace Context Propagation
- Use W3C Trace Context standard
- Propagate trace-id and span-id across service boundaries
- Support both HTTP headers and message queue attributes

### Required Spans
- Create span for each incoming HTTP request
- Create span for each outgoing HTTP request
- Create span for database operations
- Create span for cache operations
- Create span for message queue operations

### Span Attributes
Each span must include:
- \`service.name\`: Name of the service
- \`service.version\`: Version of the service
- \`http.method\`: HTTP method (for HTTP spans)
- \`http.url\`: Request URL
- \`http.status_code\`: Response status code
- \`error\`: Boolean indicating if error occurred

### Sampling
- Use adaptive sampling in production
- Sample all errors
- Sample at least 1% of successful requests

### Integration
- Export traces to the centralized tracing backend
- Support both Jaeger and Zipkin formats
- Use OpenTelemetry SDK for instrumentation
`;
}

function generateHealthCheckSection(rules: Rule[]): string {
    const healthConfig = {
        liveness: {
            endpoint: '/health/live',
            description: 'Indicates if the service is running',
            checks: [
                'Process is running',
                'No deadlocks detected',
            ],
        },
        readiness: {
            endpoint: '/health/ready',
            description: 'Indicates if the service is ready to accept traffic',
            checks: [
                'Database connection available',
                'Required external services reachable',
                'Cache connection available',
            ],
        },
        response_format: {
            status: 'healthy | unhealthy | degraded',
            checks: {
                database: 'ok | error',
                cache: 'ok | error',
                external_service: 'ok | error',
            },
            timestamp: 'ISO 8601 datetime',
        },
    };

    return JSON.stringify(healthConfig, null, 2);
}
