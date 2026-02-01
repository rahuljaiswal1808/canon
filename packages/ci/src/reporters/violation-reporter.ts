import { ArtifactValidationResult, Violation } from '../validators/artifact-validator.js';

export interface ReportOptions {
    format: 'text' | 'json' | 'github' | 'junit';
    showPassing?: boolean;
    groupByFile?: boolean;
}

export interface ReportSummary {
    totalFiles: number;
    passedFiles: number;
    failedFiles: number;
    totalViolations: number;
    errorCount: number;
    warningCount: number;
    infoCount: number;
}

/**
 * Generate violation reports in various formats
 */
export class ViolationReporter {
    /**
     * Generate a report from validation results
     */
    generateReport(
        results: ArtifactValidationResult[],
        options: ReportOptions = { format: 'text' }
    ): string {
        switch (options.format) {
            case 'json':
                return this.generateJsonReport(results);
            case 'github':
                return this.generateGitHubReport(results);
            case 'junit':
                return this.generateJUnitReport(results);
            default:
                return this.generateTextReport(results, options);
        }
    }

    /**
     * Get summary statistics
     */
    getSummary(results: ArtifactValidationResult[]): ReportSummary {
        const allViolations = results.flatMap(r => r.violations);

        return {
            totalFiles: results.length,
            passedFiles: results.filter(r => r.valid).length,
            failedFiles: results.filter(r => !r.valid).length,
            totalViolations: allViolations.length,
            errorCount: allViolations.filter(v => v.severity === 'error').length,
            warningCount: allViolations.filter(v => v.severity === 'warning').length,
            infoCount: allViolations.filter(v => v.severity === 'info').length,
        };
    }

    /**
     * Generate plain text report
     */
    private generateTextReport(
        results: ArtifactValidationResult[],
        options: ReportOptions
    ): string {
        const lines: string[] = [];
        const summary = this.getSummary(results);

        lines.push('╔══════════════════════════════════════════════════════════════╗');
        lines.push('║                    CANON VALIDATION REPORT                    ║');
        lines.push('╚══════════════════════════════════════════════════════════════╝');
        lines.push('');

        // Results by file
        for (const result of results) {
            if (!options.showPassing && result.valid && result.violations.length === 0) {
                continue;
            }

            const statusIcon = result.valid ? '✅' : '❌';
            lines.push(`${statusIcon} ${result.file}`);

            for (const violation of result.violations) {
                const icon = this.getSeverityIcon(violation.severity);
                const lineInfo = violation.line ? `:${violation.line}` : '';
                lines.push(`   ${icon} [${violation.ruleId}] ${violation.message}${lineInfo}`);

                if (violation.suggestion) {
                    lines.push(`      💡 ${violation.suggestion}`);
                }
            }

            if (result.violations.length > 0) {
                lines.push('');
            }
        }

        // Summary
        lines.push('─'.repeat(65));
        lines.push('');
        lines.push('SUMMARY');
        lines.push(`  Files:      ${summary.totalFiles} total, ${summary.passedFiles} passed, ${summary.failedFiles} failed`);
        lines.push(`  Violations: ${summary.errorCount} errors, ${summary.warningCount} warnings, ${summary.infoCount} info`);
        lines.push('');

        if (summary.failedFiles > 0) {
            lines.push('❌ VALIDATION FAILED');
        } else if (summary.warningCount > 0) {
            lines.push('⚠️  VALIDATION PASSED WITH WARNINGS');
        } else {
            lines.push('✅ VALIDATION PASSED');
        }

        return lines.join('\n');
    }

    /**
     * Generate JSON report
     */
    private generateJsonReport(results: ArtifactValidationResult[]): string {
        const summary = this.getSummary(results);

        return JSON.stringify({
            summary,
            results,
            timestamp: new Date().toISOString(),
        }, null, 2);
    }

    /**
     * Generate GitHub Actions annotation format
     */
    private generateGitHubReport(results: ArtifactValidationResult[]): string {
        const lines: string[] = [];

        for (const result of results) {
            for (const violation of result.violations) {
                const level = violation.severity === 'error' ? 'error' : 'warning';
                const line = violation.line || 1;
                const file = result.file;

                // GitHub annotation format
                lines.push(`::${level} file=${file},line=${line}::${violation.message} [${violation.ruleId}]`);
            }
        }

        // Add summary
        const summary = this.getSummary(results);
        if (summary.failedFiles > 0) {
            lines.push(`::error::Canon validation failed with ${summary.errorCount} errors`);
        }

        return lines.join('\n');
    }

    /**
     * Generate JUnit XML report
     */
    private generateJUnitReport(results: ArtifactValidationResult[]): string {
        const summary = this.getSummary(results);
        const lines: string[] = [];

        lines.push('<?xml version="1.0" encoding="UTF-8"?>');
        lines.push(`<testsuites tests="${summary.totalFiles}" failures="${summary.failedFiles}" errors="0" time="0">`);
        lines.push(`  <testsuite name="canon-validation" tests="${summary.totalFiles}" failures="${summary.failedFiles}">`);

        for (const result of results) {
            const name = result.file.replace(/[<>&"']/g, '_');

            if (result.valid && result.violations.length === 0) {
                lines.push(`    <testcase name="${name}" />`);
            } else {
                lines.push(`    <testcase name="${name}">`);

                for (const violation of result.violations) {
                    const message = this.escapeXml(violation.message);
                    const ruleId = this.escapeXml(violation.ruleId);

                    if (violation.severity === 'error') {
                        lines.push(`      <failure message="${message}" type="${ruleId}">${message}</failure>`);
                    } else {
                        lines.push(`      <system-out>${violation.severity}: ${message}</system-out>`);
                    }
                }

                lines.push('    </testcase>');
            }
        }

        lines.push('  </testsuite>');
        lines.push('</testsuites>');

        return lines.join('\n');
    }

    private getSeverityIcon(severity: string): string {
        switch (severity) {
            case 'error': return '❌';
            case 'warning': return '⚠️ ';
            case 'info': return 'ℹ️ ';
            default: return '•';
        }
    }

    private escapeXml(str: string): string {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }
}

/**
 * Create a reporter instance
 */
export function createReporter(): ViolationReporter {
    return new ViolationReporter();
}
