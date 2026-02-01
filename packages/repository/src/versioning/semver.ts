import * as semver from 'semver';

export type VersionBumpType = 'major' | 'minor' | 'patch';

export interface VersionInfo {
    current: string;
    next: {
        major: string;
        minor: string;
        patch: string;
    };
}

/**
 * Parse and validate a semantic version string
 */
export function parseVersion(version: string): semver.SemVer | null {
    return semver.parse(version);
}

/**
 * Check if a string is a valid semantic version
 */
export function isValidVersion(version: string): boolean {
    return semver.valid(version) !== null;
}

/**
 * Bump a version by the specified type
 */
export function bumpVersion(version: string, type: VersionBumpType): string {
    const bumped = semver.inc(version, type);
    if (!bumped) {
        throw new Error(`Invalid version: ${version}`);
    }
    return bumped;
}

/**
 * Compare two versions
 * Returns: -1 if a < b, 0 if a = b, 1 if a > b
 */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
    return semver.compare(a, b);
}

/**
 * Get version information including next versions
 */
export function getVersionInfo(current: string): VersionInfo {
    const parsed = semver.parse(current);
    if (!parsed) {
        throw new Error(`Invalid version: ${current}`);
    }

    return {
        current,
        next: {
            major: bumpVersion(current, 'major'),
            minor: bumpVersion(current, 'minor'),
            patch: bumpVersion(current, 'patch'),
        },
    };
}

/**
 * Sort versions in descending order (newest first)
 */
export function sortVersions(versions: string[]): string[] {
    return [...versions]
        .filter(v => isValidVersion(v))
        .sort((a, b) => semver.rcompare(a, b));
}

/**
 * Get the latest version from a list
 */
export function getLatestVersion(versions: string[]): string | null {
    const sorted = sortVersions(versions);
    return sorted[0] || null;
}

/**
 * Check if version A is greater than version B
 */
export function isNewerVersion(a: string, b: string): boolean {
    return semver.gt(a, b);
}

/**
 * Check if a version satisfies a range
 */
export function satisfiesRange(version: string, range: string): boolean {
    return semver.satisfies(version, range);
}

/**
 * Determine the bump type based on changes
 */
export function determineBumpType(
    hasBreakingChanges: boolean,
    hasNewFeatures: boolean,
    hasBugFixes: boolean
): VersionBumpType {
    if (hasBreakingChanges) return 'major';
    if (hasNewFeatures) return 'minor';
    return 'patch';
}

/**
 * Format version with optional prefix
 */
export function formatVersion(version: string, prefix: string = 'v'): string {
    const clean = semver.clean(version);
    if (!clean) {
        throw new Error(`Invalid version: ${version}`);
    }
    return prefix ? `${prefix}${clean}` : clean;
}

/**
 * Strip version prefix (like 'v')
 */
export function stripVersionPrefix(version: string): string {
    return version.replace(/^v/, '');
}
