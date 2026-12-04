/**
 * @fileoverview Timezone-immune ISO calendar date utilities & rule-version resolver.
 * Uses integer UTC epoch days so Browser and Server resolve identical boundaries.
 */

const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_WITH_TZ_RE =
  /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;

const MS_PER_DAY = 86_400_000;

/**
 * Strictly validates a `YYYY-MM-DD` calendar string (including leap years)
 * and converts it to an exact integer UTC epoch day.
 *
 * @param {string} dateStr
 * @returns {{ isoDate: string, epochDay: number } | null}
 */
export function parseCalendarDate(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = ISO_DATE_ONLY_RE.exec(dateStr);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    isoDate: dateStr,
    epochDay: Math.floor(utcMs / MS_PER_DAY),
  };
}

/**
 * Normalizes a deal date input (`YYYY-MM-DD` or explicit-offset ISO-8601 timestamp
 * such as `2026-12-04T22:22:19+07:00`) into a validated calendar date.
 * Preserves the calendar date written in the timestamp's local offset.
 *
 * @param {string} rawDealDate
 * @returns {{ isoDate: string, epochDay: number }}
 */
export function normalizeDealDate(rawDealDate) {
  if (typeof rawDealDate !== 'string') {
    throw new TypeError(
      `dealDate must be an ISO string ("YYYY-MM-DD" or ISO-8601 with offset), got ${typeof rawDealDate}`
    );
  }
  const trimmed = rawDealDate.trim();
  const direct = parseCalendarDate(trimmed);
  if (direct) return direct;

  const dtMatch = ISO_DATETIME_WITH_TZ_RE.exec(trimmed);
  if (dtMatch) {
    const parsedDatePart = parseCalendarDate(dtMatch[1]);
    if (parsedDatePart) return parsedDatePart;
  }

  throw new RangeError(
    `Invalid dealDate "${rawDealDate}". Expected valid calendar date "YYYY-MM-DD" or ISO-8601 timestamp with timezone.`
  );
}

/**
 * Merges a matched version entry onto parent partner defaults.
 *
 * @param {Object} partnerConfig
 * @param {Object} versionEntry
 * @returns {Object}
 */
export function materializePartnerVersion(partnerConfig, versionEntry) {
  return {
    ...partnerConfig,
    taxMode: versionEntry.taxMode ?? partnerConfig.taxMode,
    alwaysEmitWarnings:
      versionEntry.alwaysEmitWarnings ?? partnerConfig.alwaysEmitWarnings ?? [],
    guardrails: versionEntry.guardrails ?? partnerConfig.guardrails ?? [],
    commissionRule: versionEntry.commissionRule,
    bookingDeposit: versionEntry.bookingDeposit ?? partnerConfig.bookingDeposit,
    dealPolicies: versionEntry.dealPolicies
      ? { ...partnerConfig.dealPolicies, ...versionEntry.dealPolicies }
      : partnerConfig.dealPolicies,
  };
}

/**
 * Resolves the active partner configuration for a given `dealDate`.
 * Supports both unversioned partners and `ruleVersions[]` partners.
 *
 * @param {Object} partnerConfig
 * @param {string|null|undefined} dealDate
 */
export function resolvePartnerVersion(partnerConfig, dealDate) {
  const isVersioned = Array.isArray(partnerConfig.ruleVersions);

  if (!isVersioned) {
    const normalized = dealDate != null ? normalizeDealDate(dealDate) : null;
    return {
      status: 'RESOLVED',
      effectivePartnerConfig: partnerConfig,
      versionMeta: normalized ? { dealDate: normalized.isoDate, versionId: null } : null,
    };
  }

  if (dealDate == null) {
    return {
      status: 'PROVISIONAL',
      warning: 'MISSING_DEAL_DATE',
      effectivePartnerConfig: partnerConfig,
      ruleMatched: {
        partnerCode: partnerConfig.partnerCode,
        ruleType: 'VERSIONED',
        blockedBy: 'MISSING_DEAL_DATE',
      },
    };
  }

  const { isoDate, epochDay } = normalizeDealDate(dealDate);

  const matched = partnerConfig.ruleVersions.find((ver) => {
    if (ver.effectiveFrom != null) {
      const fromParsed = parseCalendarDate(ver.effectiveFrom);
      if (!fromParsed || epochDay < fromParsed.epochDay) return false;
    }
    if (ver.effectiveTo != null) {
      const toParsed = parseCalendarDate(ver.effectiveTo);
      if (!toParsed || epochDay > toParsed.epochDay) return false;
    }
    return true;
  });

  if (!matched) {
    return {
      status: 'PROVISIONAL',
      warning: 'NO_ACTIVE_RULE_FOR_DATE',
      effectivePartnerConfig: partnerConfig,
      ruleMatched: {
        partnerCode: partnerConfig.partnerCode,
        dealDate: isoDate,
        ruleType: 'VERSIONED',
        blockedBy: 'NO_ACTIVE_RULE_FOR_DATE',
      },
    };
  }

  return {
    status: 'RESOLVED',
    effectivePartnerConfig: materializePartnerVersion(partnerConfig, matched),
    versionMeta: {
      versionId: matched.versionId,
      versionLabel: matched.label ?? matched.versionId,
      effectiveFrom: matched.effectiveFrom ?? null,
      effectiveTo: matched.effectiveTo ?? null,
      dealDate: isoDate,
    },
  };
}
