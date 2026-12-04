/**
 * @fileoverview Declarative Configuration & Interval Continuity Validator
 * for bank_commission_rules.json. Zero external dependencies (Browser / Edge / Node.js).
 */

import { parseCalendarDate, materializePartnerVersion } from './date_version_utils.js';

export const INTERVAL_DOMAINS = Object.freeze({
  POSITIVE_REAL: 'POSITIVE_REAL',
  DISCOUNT_RATIO: 'DISCOUNT_RATIO',
});

const SUSPICIOUS_COMMISSION_RATE_WARN = 0.15;

function isFiniteNumber(val) {
  return typeof val === 'number' && Number.isFinite(val);
}

function validateRateValue(rate, ctx, errors, warnings) {
  const { partnerCode, path, allowZero = false, warnAbove = SUSPICIOUS_COMMISSION_RATE_WARN } = ctx;
  if (!isFiniteNumber(rate)) {
    errors.push({
      code: 'INVALID_RATE_TYPE',
      severity: 'ERROR',
      partnerCode,
      path,
      message: `Rate at "${path}" must be a finite number, got ${String(rate)}.`,
    });
    return;
  }

  const failsLower = allowZero ? rate < 0 : rate <= 0;
  if (failsLower || rate > 1) {
    errors.push({
      code: 'RATE_OUT_OF_RANGE',
      severity: 'ERROR',
      partnerCode,
      path,
      message: `Rate ${rate} at "${path}" must be a decimal in ${allowZero ? '[0, 1]' : '(0, 1]'} (e.g. 0.03 for 3%).`,
      details: { rate },
    });
    return;
  }

  if (warnAbove != null && rate > warnAbove) {
    warnings.push({
      code: 'SUSPICIOUSLY_HIGH_RATE',
      severity: 'WARNING',
      partnerCode,
      path,
      message: `Rate ${rate} (${(rate * 100).toFixed(2)}%) at "${path}" exceeds ${(warnAbove * 100).toFixed(0)}% threshold; verify it is intentional.`,
      details: { rate, threshold: warnAbove },
    });
  }
}

export function validateIntervals(rawIntervals, options) {
  const {
    domain = INTERVAL_DOMAINS.POSITIVE_REAL,
    partnerCode = null,
    basePath,
    entityName = 'tier',
  } = options;

  const errors = [];
  const warnings = [];

  if (!Array.isArray(rawIntervals) || rawIntervals.length === 0) {
    errors.push({
      code: 'EMPTY_TIER_LIST',
      severity: 'ERROR',
      partnerCode,
      path: basePath,
      message: `"${basePath}" must contain at least one ${entityName}.`,
    });
    return { errors, warnings };
  }

  const seenIds = new Set();
  const normalized = [];

  rawIntervals.forEach((item, index) => {
    const itemPath = `${basePath}[${index}]`;
    const id = item?.id ?? `index_${index}`;

    if (item?.id) {
      if (seenIds.has(item.id)) {
        errors.push({
          code: 'DUPLICATE_RULE_ID',
          severity: 'ERROR',
          partnerCode,
          path: `${itemPath}.id`,
          message: `Duplicate ${entityName} id "${item.id}" in "${basePath}".`,
          details: { id: item.id },
        });
      }
      seenIds.add(item.id);
    }

    if (item?.min != null && !isFiniteNumber(item.min)) {
      errors.push({
        code: 'INVALID_BOUND_TYPE',
        severity: 'ERROR',
        partnerCode,
        path: `${itemPath}.min`,
        message: `"min" in ${entityName} "${id}" must be a finite number or null.`,
      });
      return;
    }

    if (item?.max != null && !isFiniteNumber(item.max)) {
      errors.push({
        code: 'INVALID_BOUND_TYPE',
        severity: 'ERROR',
        partnerCode,
        path: `${itemPath}.max`,
        message: `"max" in ${entityName} "${id}" must be a finite number or null.`,
      });
      return;
    }

    const low = item.min == null ? -Infinity : item.min;
    const lowInc = item.min == null ? false : Boolean(item.minInclusive);
    const high = item.max == null ? Infinity : item.max;
    const highInc = item.max == null ? false : Boolean(item.maxInclusive);

    if (low > high) {
      errors.push({
        code: 'INVERTED_BOUNDS',
        severity: 'ERROR',
        partnerCode,
        path: itemPath,
        message: `Inverted bounds in ${entityName} "${id}": min (${item.min}) > max (${item.max}).`,
        details: { id, min: item.min, max: item.max },
      });
      return;
    }

    if (low === high && !(lowInc && highInc)) {
      errors.push({
        code: 'EMPTY_RANGE',
        severity: 'ERROR',
        partnerCode,
        path: itemPath,
        message: `Empty range in ${entityName} "${id}": min equals max (${item.min}) without both bounds being inclusive.`,
        details: { id, bound: item.min },
      });
      return;
    }

    normalized.push({
      id,
      label: item.label ?? id,
      index,
      path: itemPath,
      low,
      lowInc,
      high,
      highInc,
    });
  });

  if (normalized.length === 0) {
    return { errors, warnings };
  }

  const sorted = [...normalized].sort((a, b) => {
    if (a.low !== b.low) return a.low < b.low ? -1 : 1;
    if (a.lowInc !== b.lowInc) return a.lowInc ? -1 : 1;
    if (a.high !== b.high) return a.high < b.high ? -1 : 1;
    if (a.highInc !== b.highInc) return a.highInc ? 1 : -1;
    return a.index - b.index;
  });

  const isDeclaredAscending = sorted.every((entry, idx) => entry.index === idx);
  if (!isDeclaredAscending) {
    warnings.push({
      code: 'UNSORTED_TIERS',
      severity: 'WARNING',
      partnerCode,
      path: basePath,
      message: `${entityName}s in "${basePath}" are not listed in ascending order; evaluation remains unambiguous if non-overlapping.`,
      details: { declaredOrder: normalized.map((n) => n.id), canonicalOrder: sorted.map((s) => s.id) },
    });
  }

  const first = sorted[0];
  if (domain === INTERVAL_DOMAINS.POSITIVE_REAL) {
    if (first.low > 0) {
      errors.push({
        code: 'DOMAIN_LOWER_GAP',
        severity: 'ERROR',
        partnerCode,
        path: first.path,
        message: `Uncovered lower range (0, ${first.low}${first.lowInc ? ')' : ']'} before lowest ${entityName} "${first.id}".`,
        details: { uncoveredUpTo: first.low, firstId: first.id },
      });
    }
  } else if (domain === INTERVAL_DOMAINS.DISCOUNT_RATIO) {
    if (first.low !== -Infinity) {
      errors.push({
        code: 'DOMAIN_LOWER_GAP',
        severity: 'ERROR',
        partnerCode,
        path: first.path,
        message: `Lowest discount ${entityName} "${first.id}" starts at ${first.low}; set min: null so above-asking offers (discount < 0) are covered.`,
        details: { lowestMin: first.low, firstId: first.id },
      });
    }
  }

  let frontier = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];

    if (frontier.high > curr.low) {
      const overlapEnd = Math.min(frontier.high, curr.high);
      errors.push({
        code: 'TIER_OVERLAP',
        severity: 'ERROR',
        partnerCode,
        path: curr.path,
        message: `Range overlap between "${frontier.id}" (${frontier.label}) and "${curr.id}" (${curr.label}) across ${curr.low} to ${overlapEnd === Infinity ? '+Infinity' : overlapEnd}.`,
        details: {
          leftId: frontier.id,
          rightId: curr.id,
          overlapStart: curr.low,
          overlapEnd: overlapEnd === Infinity ? null : overlapEnd,
        },
      });
      if (
        curr.high > frontier.high ||
        (curr.high === frontier.high && curr.highInc && !frontier.highInc)
      ) {
        frontier = curr;
      }
    } else if (frontier.high === curr.low) {
      if (frontier.highInc && curr.lowInc) {
        errors.push({
          code: 'BOUNDARY_OVERLAP',
          severity: 'ERROR',
          partnerCode,
          path: curr.path,
          message: `Boundary overlap at exact value ${curr.low}: both "${frontier.id}" and "${curr.id}" include ${curr.low}.`,
          details: { boundary: curr.low, leftId: frontier.id, rightId: curr.id },
        });
      } else if (!frontier.highInc && !curr.lowInc) {
        errors.push({
          code: 'BOUNDARY_GAP',
          severity: 'ERROR',
          partnerCode,
          path: curr.path,
          message: `Boundary gap at exact value ${curr.low}: neither "${frontier.id}" (${frontier.label}) nor "${curr.id}" (${curr.label}) includes ${curr.low}.`,
          details: { boundary: curr.low, leftId: frontier.id, rightId: curr.id },
        });
      }
      frontier = curr;
    } else {
      errors.push({
        code: 'TIER_GAP',
        severity: 'ERROR',
        partnerCode,
        path: curr.path,
        message: `Uncovered gap between "${frontier.id}" (ends at ${frontier.high}) and "${curr.id}" (starts at ${curr.low}).`,
        details: {
          leftId: frontier.id,
          rightId: curr.id,
          from: frontier.high,
          to: curr.low,
        },
      });
      frontier = curr;
    }
  }

  if (domain === INTERVAL_DOMAINS.POSITIVE_REAL) {
    if (frontier.high !== Infinity) {
      errors.push({
        code: 'DOMAIN_UPPER_GAP',
        severity: 'ERROR',
        partnerCode,
        path: frontier.path,
        message: `Highest ${entityName} "${frontier.id}" caps at ${frontier.high}; set max: null to cover values above ${frontier.high}.`,
        details: { highestMax: frontier.high, lastId: frontier.id },
      });
    }
  } else if (domain === INTERVAL_DOMAINS.DISCOUNT_RATIO) {
    if (frontier.high < 1) {
      errors.push({
        code: 'DOMAIN_UPPER_GAP',
        severity: 'ERROR',
        partnerCode,
        path: frontier.path,
        message: `Highest discount ${entityName} "${frontier.id}" caps at ${frontier.high}; set max: null (or >= 1.0) to cover deep discounts.`,
        details: { highestMax: frontier.high, lastId: frontier.id },
      });
    }
  }

  return { errors, warnings };
}

function validateProgressiveSlabs(brackets, partnerCode, basePath, errors, warnings) {
  if (!Array.isArray(brackets) || brackets.length === 0) {
    errors.push({
      code: 'EMPTY_SLAB_LIST',
      severity: 'ERROR',
      partnerCode,
      path: basePath,
      message: `"${basePath}" must contain at least one progressive bracket.`,
    });
    return;
  }

  const seenIds = new Set();

  brackets.forEach((bracket, idx) => {
    const path = `${basePath}[${idx}]`;
    const id = bracket?.id ?? `slab_${idx}`;

    if (bracket?.id) {
      if (seenIds.has(bracket.id)) {
        errors.push({
          code: 'DUPLICATE_RULE_ID',
          severity: 'ERROR',
          partnerCode,
          path: `${path}.id`,
          message: `Duplicate progressive slab id "${bracket.id}".`,
          details: { id: bracket.id },
        });
      }
      seenIds.add(bracket.id);
    }

    validateRateValue(
      bracket?.rate,
      { partnerCode, path: `${path}.rate`, allowZero: false },
      errors,
      warnings
    );

    if (!isFiniteNumber(bracket?.from) || bracket.from < 0) {
      errors.push({
        code: 'INVALID_BOUND_TYPE',
        severity: 'ERROR',
        partnerCode,
        path: `${path}.from`,
        message: `Slab "${id}" requires a non-negative finite "from" value.`,
      });
      return;
    }

    const isLast = idx === brackets.length - 1;
    if (bracket.upTo == null) {
      if (!isLast) {
        errors.push({
          code: 'UNREACHABLE_SLAB_AFTER_UNBOUNDED',
          severity: 'ERROR',
          partnerCode,
          path: `${path}.upTo`,
          message: `Slab "${id}" has upTo: null before the final bracket, making subsequent slabs unreachable.`,
          details: { id, index: idx },
        });
      }
    } else if (!isFiniteNumber(bracket.upTo) || bracket.upTo <= bracket.from) {
      errors.push({
        code: 'INVERTED_BOUNDS',
        severity: 'ERROR',
        partnerCode,
        path,
        message: `Slab "${id}" must have upTo (${bracket.upTo}) > from (${bracket.from}).`,
        details: { id, from: bracket.from, upTo: bracket.upTo },
      });
    }

    if (idx === 0 && bracket.from !== 0) {
      errors.push({
        code: 'SLAB_START_GAP',
        severity: 'ERROR',
        partnerCode,
        path: `${path}.from`,
        message: `First progressive slab "${id}" must start at from: 0 (got ${bracket.from}).`,
        details: { id, from: bracket.from },
      });
    }

    if (idx > 0) {
      const prev = brackets[idx - 1];
      if (isFiniteNumber(prev?.upTo) && isFiniteNumber(bracket.from)) {
        if (bracket.from > prev.upTo) {
          errors.push({
            code: 'SLAB_GAP',
            severity: 'ERROR',
            partnerCode,
            path,
            message: `Progressive slab gap between "${prev.id}" (upTo ${prev.upTo}) and "${id}" (from ${bracket.from}).`,
            details: { leftId: prev.id, rightId: id, from: prev.upTo, to: bracket.from },
          });
        } else if (bracket.from < prev.upTo) {
          errors.push({
            code: 'SLAB_OVERLAP',
            severity: 'ERROR',
            partnerCode,
            path,
            message: `Progressive slab overlap between "${prev.id}" (upTo ${prev.upTo}) and "${id}" (from ${bracket.from}); slice would be double-charged.`,
            details: { leftId: prev.id, rightId: id, overlapStart: bracket.from, overlapEnd: prev.upTo },
          });
        }
      }
    }

    if (isLast && bracket.upTo != null) {
      errors.push({
        code: 'SLAB_TOP_UNBOUNDED_REQUIRED',
        severity: 'ERROR',
        partnerCode,
        path: `${path}.upTo`,
        message: `Final progressive slab "${id}" caps at ${bracket.upTo}; set upTo: null to cover offers above ${bracket.upTo}.`,
        details: { id, upTo: bracket.upTo },
      });
    }
  });
}

function validateGlobalPolicies(rulesConfig, errors, warnings) {
  const { taxModes, payoutPolicies } = rulesConfig;

  if (!taxModes || typeof taxModes !== 'object' || Object.keys(taxModes).length === 0) {
    errors.push({
      code: 'MISSING_TAX_MODES',
      severity: 'ERROR',
      partnerCode: null,
      path: 'taxModes',
      message: 'Top-level "taxModes" object is required and cannot be empty.',
    });
  } else {
    for (const [modeKey, modeCfg] of Object.entries(taxModes)) {
      validateRateValue(
        modeCfg?.vatRate,
        { partnerCode: null, path: `taxModes.${modeKey}.vatRate`, allowZero: true, warnAbove: 0.25 },
        errors,
        warnings
      );
      validateRateValue(
        modeCfg?.corporateWhtRate,
        { partnerCode: null, path: `taxModes.${modeKey}.corporateWhtRate`, allowZero: true, warnAbove: 0.20 },
        errors,
        warnings
      );
    }
  }

  if (!payoutPolicies || typeof payoutPolicies !== 'object') {
    errors.push({
      code: 'MISSING_PAYOUT_POLICIES',
      severity: 'ERROR',
      partnerCode: null,
      path: 'payoutPolicies',
      message: 'Top-level "payoutPolicies" object is required.',
    });
    return;
  }

  validateRateValue(
    payoutPolicies.recipientWhtRate,
    { partnerCode: null, path: 'payoutPolicies.recipientWhtRate', allowZero: true, warnAbove: 0.20 },
    errors,
    warnings
  );

  let maxLeadShare = 0;
  for (const [leadKey, leadCfg] of Object.entries(payoutPolicies.leadShareModes ?? {})) {
    validateRateValue(
      leadCfg?.sharePct,
      {
        partnerCode: null,
        path: `payoutPolicies.leadShareModes.${leadKey}.sharePct`,
        allowZero: true,
        warnAbove: 0.20,
      },
      errors,
      warnings
    );
    if (isFiniteNumber(leadCfg?.sharePct) && leadCfg.sharePct > maxLeadShare) {
      maxLeadShare = leadCfg.sharePct;
    }
  }

  for (const [presetKey, splits] of Object.entries(payoutPolicies.splitPresets ?? {})) {
    const presetPath = `payoutPolicies.splitPresets.${presetKey}`;
    if (!Array.isArray(splits) || splits.length === 0) {
      errors.push({
        code: 'EMPTY_SPLIT_PRESET',
        severity: 'ERROR',
        partnerCode: null,
        path: presetPath,
        message: `Split preset "${presetKey}" must contain at least one recipient split.`,
      });
      continue;
    }

    let sumPct = 0;
    splits.forEach((s, idx) => {
      validateRateValue(
        s?.sharePct,
        { partnerCode: null, path: `${presetPath}[${idx}].sharePct`, allowZero: false, warnAbove: null },
        errors,
        warnings
      );
      if (isFiniteNumber(s?.sharePct)) sumPct += s.sharePct;
    });

    const combinedMax = Math.round((sumPct + maxLeadShare) * 1e10) / 1e10;
    if (combinedMax > 1) {
      errors.push({
        code: 'PAYOUT_SPLIT_EXCEEDS_100_PCT',
        severity: 'ERROR',
        partnerCode: null,
        path: presetPath,
        message: `Preset "${presetKey}" (${(sumPct * 100).toFixed(2)}%) plus max lead share (${(maxLeadShare * 100).toFixed(2)}%) exceeds 100% of netDistributableBase.`,
        details: { presetKey, presetSumPct: sumPct, maxLeadShare, combinedMax },
      });
    }
  }
}

function validateSinglePartnerSnapshot(snapshot, partnerKey, basePath, rulesConfig, errors, warnings, paths) {
  const { commissionPath: rulePath, depositPath: depPath, policiesPath, taxModePath } = paths;

  if (!rulesConfig.taxModes?.[snapshot.taxMode]) {
    errors.push({
      code: 'UNKNOWN_TAX_MODE',
      severity: 'ERROR',
      partnerCode: partnerKey,
      path: taxModePath,
      message: `Partner "${partnerKey}" references undefined taxMode "${snapshot.taxMode}".`,
    });
  }

  const rule = snapshot.commissionRule;

  if (!rule || typeof rule !== 'object') {
      errors.push({
        code: 'MISSING_COMMISSION_RULE',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: rulePath,
        message: `Partner "${partnerKey}" is missing "commissionRule".`,
      });
    } else {
      switch (rule.type) {
        case 'FLAT': {
          if (!['OFFER_PRICE', 'OFFER_MINUS_LAND_TAX'].includes(rule.base)) {
            errors.push({
              code: 'INVALID_COMMISSION_BASE',
              severity: 'ERROR',
              partnerCode: partnerKey,
              path: `${rulePath}.base`,
              message: `Unsupported flat commission base "${rule.base}".`,
            });
          }
          validateRateValue(
            rule.rate,
            { partnerCode: partnerKey, path: `${rulePath}.rate` },
            errors,
            warnings
          );
          break;
        }

        case 'WHOLE_TIER': {
          const res = validateIntervals(rule.tiers, {
            domain: INTERVAL_DOMAINS.POSITIVE_REAL,
            partnerCode: partnerKey,
            basePath: `${rulePath}.tiers`,
            entityName: 'price tier',
          });
          errors.push(...res.errors);
          warnings.push(...res.warnings);

          (rule.tiers ?? []).forEach((tier, idx) => {
            validateRateValue(
              tier?.rate,
              { partnerCode: partnerKey, path: `${rulePath}.tiers[${idx}].rate` },
              errors,
              warnings
            );
          });
          break;
        }

        case 'PROGRESSIVE_SLAB': {
          validateProgressiveSlabs(
            rule.brackets,
            partnerKey,
            `${rulePath}.brackets`,
            errors,
            warnings
          );
          break;
        }

        case 'MATRIX_PRICE_GRADE': {
          const allowedGrades = Array.isArray(rule.allowedGrades)
            ? rule.allowedGrades.map((g) => String(g).toUpperCase())
            : [];
          if (allowedGrades.length === 0) {
            errors.push({
              code: 'EMPTY_ALLOWED_GRADES',
              severity: 'ERROR',
              partnerCode: partnerKey,
              path: `${rulePath}.allowedGrades`,
              message: `MATRIX_PRICE_GRADE requires a non-empty "allowedGrades" array.`,
            });
          }

          const rowRes = validateIntervals(rule.rows, {
            domain: INTERVAL_DOMAINS.POSITIVE_REAL,
            partnerCode: partnerKey,
            basePath: `${rulePath}.rows`,
            entityName: 'matrix price row',
          });
          errors.push(...rowRes.errors);
          warnings.push(...rowRes.warnings);

          (rule.rows ?? []).forEach((row, rIdx) => {
            const ratesMap = row?.ratesByGrade ?? {};
            for (const grade of allowedGrades) {
              if (!(grade in ratesMap)) {
                errors.push({
                  code: 'MISSING_GRADE_RATE',
                  severity: 'ERROR',
                  partnerCode: partnerKey,
                  path: `${rulePath}.rows[${rIdx}].ratesByGrade`,
                  message: `Matrix row "${row?.id ?? rIdx}" is missing rate for grade "${grade}".`,
                  details: { rowId: row?.id, missingGrade: grade },
                });
              } else {
                validateRateValue(
                  ratesMap[grade],
                  {
                    partnerCode: partnerKey,
                    path: `${rulePath}.rows[${rIdx}].ratesByGrade.${grade}`,
                  },
                  errors,
                  warnings
                );
              }
            }

            for (const extraKey of Object.keys(ratesMap)) {
              if (!allowedGrades.includes(extraKey.toUpperCase())) {
                warnings.push({
                  code: 'UNKNOWN_GRADE_KEY',
                  severity: 'WARNING',
                  partnerCode: partnerKey,
                  path: `${rulePath}.rows[${rIdx}].ratesByGrade.${extraKey}`,
                  message: `Grade "${extraKey}" in row "${row?.id ?? rIdx}" is not listed in allowedGrades.`,
                });
              }
            }
          });
          break;
        }

        case 'MATRIX_PRICE_METRIC': {
          const validMetrics = ['OFFER_TO_ASKING_RATIO', 'DISCOUNT_RATIO'];
          if (!validMetrics.includes(rule.metric)) {
            errors.push({
              code: 'UNKNOWN_MATRIX_METRIC',
              severity: 'ERROR',
              partnerCode: partnerKey,
              path: `${rulePath}.metric`,
              message: `Unsupported matrix metric "${rule.metric}". Expected one of: ${validMetrics.join(', ')}.`,
            });
          }

          const rowRes = validateIntervals(rule.rows, {
            domain: INTERVAL_DOMAINS.POSITIVE_REAL,
            partnerCode: partnerKey,
            basePath: `${rulePath}.rows`,
            entityName: 'matrix price row',
          });
          errors.push(...rowRes.errors);
          warnings.push(...rowRes.warnings);

          const colDomain =
            rule.metric === 'DISCOUNT_RATIO'
              ? INTERVAL_DOMAINS.DISCOUNT_RATIO
              : INTERVAL_DOMAINS.POSITIVE_REAL;

          (rule.rows ?? []).forEach((row, rIdx) => {
            const colBasePath = `${rulePath}.rows[${rIdx}].columns`;
            const colRes = validateIntervals(row?.columns, {
              domain: colDomain,
              partnerCode: partnerKey,
              basePath: colBasePath,
              entityName: 'matrix metric column',
            });
            errors.push(...colRes.errors);
            warnings.push(...colRes.warnings);

            (row?.columns ?? []).forEach((col, cIdx) => {
              validateRateValue(
                col?.rate,
                { partnerCode: partnerKey, path: `${colBasePath}[${cIdx}].rate` },
                errors,
                warnings
              );
            });
          });
          break;
        }

        case 'OVERRIDE_ONLY':
          break;

        default:
          errors.push({
            code: 'UNKNOWN_COMMISSION_RULE_TYPE',
            severity: 'ERROR',
            partnerCode: partnerKey,
            path: `${rulePath}.type`,
            message: `Unknown commissionRule.type "${rule.type}".`,
          });
      }
    }

    const dep = snapshot.bookingDeposit;
    if (!dep || typeof dep !== 'object') {
      errors.push({
        code: 'MISSING_BOOKING_DEPOSIT_CONFIG',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: depPath,
        message: `Partner "${partnerKey}" is missing "bookingDeposit" config.`,
      });
    } else if (dep.type === 'TIERED') {
      const depRes = validateIntervals(dep.tiers, {
        domain: INTERVAL_DOMAINS.POSITIVE_REAL,
        partnerCode: partnerKey,
        basePath: `${depPath}.tiers`,
        entityName: 'booking deposit tier',
      });
      errors.push(...depRes.errors);
      warnings.push(...depRes.warnings);

      (dep.tiers ?? []).forEach((tier, idx) => {
        const tPath = `${depPath}.tiers[${idx}]`;
        if (tier?.mode === 'FIXED') {
          if (!isFiniteNumber(tier.value) || tier.value <= 0) {
            errors.push({
              code: 'INVALID_DEPOSIT_VALUE',
              severity: 'ERROR',
              partnerCode: partnerKey,
              path: `${tPath}.value`,
              message: `FIXED booking deposit value must be > 0, got ${String(tier?.value)}.`,
            });
          }
        } else if (tier?.mode === 'PERCENT') {
          validateRateValue(
            tier.value,
            { partnerCode: partnerKey, path: `${tPath}.value`, warnAbove: 0.30 },
            errors,
            warnings
          );
        } else {
          errors.push({
            code: 'UNKNOWN_DEPOSIT_MODE',
            severity: 'ERROR',
            partnerCode: partnerKey,
            path: `${tPath}.mode`,
            message: `Deposit tier mode must be "FIXED" or "PERCENT", got "${tier?.mode}".`,
          });
        }
      });
    } else if (dep.type === 'FLAT_PERCENT') {
      validateRateValue(
        dep.value,
        { partnerCode: partnerKey, path: `${depPath}.value`, warnAbove: 0.30 },
        errors,
        warnings
      );
    } else if (dep.type !== 'UNCONFIGURED') {
      errors.push({
        code: 'UNKNOWN_BOOKING_DEPOSIT_TYPE',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: `${depPath}.type`,
        message: `Unsupported bookingDeposit.type "${dep.type}".`,
      });
    }

    const policies = snapshot.dealPolicies;
    for (const field of ['transferFee', 'refundPolicy', 'keyPickupSla']) {
      if (typeof policies?.[field] !== 'string' || policies[field].trim() === '') {
        errors.push({
          code: 'MISSING_DEAL_POLICY_FIELD',
          severity: 'ERROR',
          partnerCode: partnerKey,
          path: `${policiesPath}.${field}`,
          message: `Partner "${partnerKey}" must define a non-empty dealPolicies.${field} string.`,
        });
      }
    }
}

export function validateRuleVersions(
  partner,
  partnerKey,
  rulesConfig,
  validateSingleSnapshot,
  errors,
  warnings
) {
  const pPath = `partners.${partnerKey}`;
  const versions = partner.ruleVersions;
  const vBasePath = `${pPath}.ruleVersions`;

  if (partner.commissionRule != null) {
    errors.push({
      code: 'AMBIGUOUS_VERSIONED_CONFIG',
      severity: 'ERROR',
      partnerCode: partnerKey,
      path: `${pPath}.commissionRule`,
      message: `Partner "${partnerKey}" defines both "ruleVersions" and top-level "commissionRule". Move commissionRule inside each version entry.`,
    });
  }

  if (versions.length === 0) {
    errors.push({
      code: 'EMPTY_RULE_VERSIONS',
      severity: 'ERROR',
      partnerCode: partnerKey,
      path: vBasePath,
      message: `"${vBasePath}" must contain at least one version entry.`,
    });
    return;
  }

  const seenVersionIds = new Set();
  const parsedTimeline = [];

  versions.forEach((ver, idx) => {
    const vPath = `${vBasePath}[${idx}]`;
    const versionId = ver?.versionId;

    if (typeof versionId !== 'string' || versionId.trim() === '') {
      errors.push({
        code: 'MISSING_VERSION_ID',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: `${vPath}.versionId`,
        message: `Version at "${vPath}" must specify a non-empty string "versionId".`,
      });
    } else if (seenVersionIds.has(versionId)) {
      errors.push({
        code: 'DUPLICATE_VERSION_ID',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: `${vPath}.versionId`,
        message: `Duplicate versionId "${versionId}" on partner "${partnerKey}".`,
        details: { versionId },
      });
    } else {
      seenVersionIds.add(versionId);
    }

    let startDay = -Infinity;
    let endDay = Infinity;
    let datesValid = true;

    if (ver?.effectiveFrom != null) {
      const parsedFrom = parseCalendarDate(ver.effectiveFrom);
      if (!parsedFrom) {
        errors.push({
          code: 'INVALID_CALENDAR_DATE',
          severity: 'ERROR',
          partnerCode: partnerKey,
          path: `${vPath}.effectiveFrom`,
          message: `Invalid calendar date "${ver.effectiveFrom}" at "${vPath}.effectiveFrom" (expected real YYYY-MM-DD).`,
        });
        datesValid = false;
      } else {
        startDay = parsedFrom.epochDay;
      }
    }

    if (ver?.effectiveTo != null) {
      const parsedTo = parseCalendarDate(ver.effectiveTo);
      if (!parsedTo) {
        errors.push({
          code: 'INVALID_CALENDAR_DATE',
          severity: 'ERROR',
          partnerCode: partnerKey,
          path: `${vPath}.effectiveTo`,
          message: `Invalid calendar date "${ver.effectiveTo}" at "${vPath}.effectiveTo" (expected real YYYY-MM-DD).`,
        });
        datesValid = false;
      } else {
        endDay = parsedTo.epochDay;
      }
    }

    if (datesValid && startDay > endDay) {
      errors.push({
        code: 'VERSION_INVERTED_DATES',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: vPath,
        message: `Version "${versionId ?? idx}" has effectiveFrom (${ver.effectiveFrom}) after effectiveTo (${ver.effectiveTo}).`,
        details: { versionId, effectiveFrom: ver.effectiveFrom, effectiveTo: ver.effectiveTo },
      });
      datesValid = false;
    }

    if (datesValid) {
      parsedTimeline.push({
        index: idx,
        versionId: versionId ?? `index_${idx}`,
        effectiveFrom: ver.effectiveFrom ?? null,
        effectiveTo: ver.effectiveTo ?? null,
        startDay,
        endDay,
        path: vPath,
      });
    }

    const snapshot = materializePartnerVersion(partner, ver ?? {});
    validateSingleSnapshot(snapshot, partnerKey, vPath, rulesConfig, errors, warnings, {
      commissionPath: `${vPath}.commissionRule`,
      depositPath: ver?.bookingDeposit ? `${vPath}.bookingDeposit` : `${pPath}.bookingDeposit`,
      policiesPath: ver?.dealPolicies ? `${vPath}.dealPolicies` : `${pPath}.dealPolicies`,
      taxModePath: ver?.taxMode ? `${vPath}.taxMode` : `${pPath}.taxMode`,
    });
  });

  if (parsedTimeline.length === 0) return;

  const sorted = [...parsedTimeline].sort((a, b) => {
    if (a.startDay !== b.startDay) return a.startDay < b.startDay ? -1 : 1;
    if (a.endDay !== b.endDay) return a.endDay < b.endDay ? -1 : 1;
    return a.index - b.index;
  });

  const isChronological = sorted.every((item, idx) => item.index === idx);
  if (!isChronological) {
    warnings.push({
      code: 'UNSORTED_RULE_VERSIONS',
      severity: 'WARNING',
      partnerCode: partnerKey,
      path: vBasePath,
      message: `ruleVersions for "${partnerKey}" are not listed in chronological order.`,
    });
  }

  let frontier = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    if (frontier.endDay >= curr.startDay) {
      errors.push({
        code: 'VERSION_DATE_OVERLAP',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: curr.path,
        message: `Effective date overlap between "${frontier.versionId}" (${frontier.effectiveFrom ?? '-Inf'}..${frontier.effectiveTo ?? '+Inf'}) and "${curr.versionId}" (${curr.effectiveFrom ?? '-Inf'}..${curr.effectiveTo ?? '+Inf'}).`,
        details: {
          leftVersionId: frontier.versionId,
          rightVersionId: curr.versionId,
          leftEffectiveTo: frontier.effectiveTo,
          rightEffectiveFrom: curr.effectiveFrom,
        },
      });
      if (curr.endDay > frontier.endDay) {
        frontier = curr;
      }
    } else if (curr.startDay > frontier.endDay + 1) {
      const missingDays = curr.startDay - frontier.endDay - 1;
      errors.push({
        code: 'VERSION_DATE_GAP',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: curr.path,
        message: `Uncovered ${missingDays}-day gap between "${frontier.versionId}" (ends ${frontier.effectiveTo}) and "${curr.versionId}" (starts ${curr.effectiveFrom}).`,
        details: {
          leftVersionId: frontier.versionId,
          rightVersionId: curr.versionId,
          leftEffectiveTo: frontier.effectiveTo,
          rightEffectiveFrom: curr.effectiveFrom,
          missingDays,
        },
      });
      frontier = curr;
    } else {
      frontier = curr;
    }
  }

  if (frontier.endDay !== Infinity) {
    warnings.push({
      code: 'FINITE_LATEST_VERSION_EXPIRY',
      severity: 'WARNING',
      partnerCode: partnerKey,
      path: `${frontier.path}.effectiveTo`,
      message: `Latest rule version "${frontier.versionId}" expires on ${frontier.effectiveTo} with no successor version configured.`,
      details: { versionId: frontier.versionId, expiresOn: frontier.effectiveTo },
    });
  }
}

export function validatePartnerRulesConfig(rulesConfig) {
  const errors = [];
  const warnings = [];

  if (!rulesConfig || typeof rulesConfig !== 'object') {
    return {
      valid: false,
      errors: [
        {
          code: 'INVALID_ROOT_CONFIG',
          severity: 'ERROR',
          partnerCode: null,
          path: '',
          message: 'Configuration root must be a non-null JSON object.',
        },
      ],
      warnings,
    };
  }

  validateGlobalPolicies(rulesConfig, errors, warnings);

  const partners = rulesConfig.partners;
  if (!partners || typeof partners !== 'object' || Object.keys(partners).length === 0) {
    errors.push({
      code: 'MISSING_PARTNERS',
      severity: 'ERROR',
      partnerCode: null,
      path: 'partners',
      message: 'Top-level "partners" map is required and cannot be empty.',
    });
    return { valid: false, errors, warnings };
  }

  for (const [partnerKey, partner] of Object.entries(partners)) {
    const pPath = `partners.${partnerKey}`;

    if (partner.partnerCode !== partnerKey) {
      errors.push({
        code: 'PARTNER_CODE_MISMATCH',
        severity: 'ERROR',
        partnerCode: partnerKey,
        path: `${pPath}.partnerCode`,
        message: `Partner key "${partnerKey}" does not match inner partnerCode "${partner.partnerCode}".`,
      });
    }

    if (Array.isArray(partner.ruleVersions)) {
      validateRuleVersions(
        partner,
        partnerKey,
        rulesConfig,
        validateSinglePartnerSnapshot,
        errors,
        warnings
      );
    } else {
      validateSinglePartnerSnapshot(partner, partnerKey, pPath, rulesConfig, errors, warnings, {
        commissionPath: `${pPath}.commissionRule`,
        depositPath: `${pPath}.bookingDeposit`,
        policiesPath: `${pPath}.dealPolicies`,
        taxModePath: `${pPath}.taxMode`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function assertValidPartnerRulesConfig(rulesConfig) {
  const result = validatePartnerRulesConfig(rulesConfig);
  if (!result.valid) {
    const summary = result.errors
      .map((e) => `[${e.code}] ${e.path}: ${e.message}`)
      .join('\n  - ');
    const err = new Error(`Invalid partner_rules.json (${result.errors.length} error(s)):\n  - ${summary}`);
    err.validationResult = result;
    throw err;
  }
  return result;
}
