/**
 * @fileoverview Pure, config-driven Commission, Tax & Deal Rules Engine for Siwasup NPA properties.
 * Zero external dependencies. Runs identically in Browser, Edge, and Node.js.
 */

import { resolvePartnerVersion } from './date_version_utils.js';

/**
 * Rounds a number to 2 currency decimal places without IEEE-754 binary drift.
 *
 * @param {number} value
 * @returns {number}
 */
export function roundCurrency(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`Invalid currency value: ${value}`);
  }
  if (value === 0) return 0;
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  return (sign * Math.round((abs + 1e-12) * 100)) / 100;
}

/**
 * Normalizes ratio/discount metrics to 10 decimal places so exact decimals
 * like (3,000,000 - 2,700,000) / 3,000,000 === 0.1 never drift across boundaries.
 *
 * @param {number} value
 * @returns {number}
 */
export function normalizeMetric(value) {
  return Math.round((value + 1e-15) * 1e10) / 1e10;
}

function fmtMoney(num) {
  const fixed = roundCurrency(num).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${withCommas}.${decPart}`;
}

function fmtPct(rate) {
  return `${Number((rate * 100).toFixed(6))}%`;
}

/**
 * Resolves a property's bank_source / code into a partnerCode in bank_commission_rules.json.
 * Returns null for internal company properties (e.g. 'Siwasup').
 *
 * @param {Object} prop
 * @returns {string|null}
 */
export function resolveBankPartnerCode(prop) {
  if (!prop || typeof prop !== 'object') return null;
  const raw = String(prop.bank_source || prop.bank || '').trim().toUpperCase();
  if (!raw || raw === 'SIWASUP' || raw === 'CONSIGNMENT') return null;
  if (raw === 'J ASSET' || raw === 'JASSET') return 'J_ASSET';
  return raw;
}

/**
 * Evaluates whether a numeric value falls within a declarative min/max range.
 *
 * @param {number} value
 * @param {{min?: number|null, minInclusive?: boolean, max?: number|null, maxInclusive?: boolean}} range
 * @returns {boolean}
 */
export function matchesRange(value, range) {
  if (range.min != null) {
    const passesMin = range.minInclusive ? value >= range.min : value > range.min;
    if (!passesMin) return false;
  }
  if (range.max != null) {
    const passesMax = range.maxInclusive ? value <= range.max : value < range.max;
    if (!passesMax) return false;
  }
  return true;
}

function evaluateBaseCommission(partnerConfig, input, warnings, breakdown) {
  const { offerPrice, askingPrice, estimatedLandTax, grade, overrideRate, overrideGross } = input;
  const rule = partnerConfig.commissionRule;

  for (const guardrail of partnerConfig.guardrails ?? []) {
    if (
      guardrail.condition === 'OFFER_LESS_THAN_ASKING' &&
      askingPrice != null &&
      offerPrice < askingPrice
    ) {
      warnings.add(guardrail.warning);
    }
  }

  if (overrideGross != null) {
    if (typeof overrideGross !== 'number' || !Number.isFinite(overrideGross) || overrideGross < 0) {
      throw new RangeError('overrideGross must be a non-negative finite number');
    }
    warnings.add('MANUAL_OVERRIDE_ACTIVE');
    const baseAmount = roundCurrency(overrideGross);
    breakdown.push({
      step: 'MANUAL_OVERRIDE_GROSS',
      label: 'กำหนดยอดคอมฯ พิเศษ (Case-by-Case Override)',
      formula: `ยอดคอมฯ ที่กำหนด = ${fmtMoney(baseAmount)}`,
      amount: baseAmount,
    });
    return {
      provisional: false,
      baseAmount,
      effectiveRate: roundCurrency((baseAmount / offerPrice) * 10000) / 10000,
      ruleMatched: {
        partnerCode: partnerConfig.partnerCode,
        ruleType: 'MANUAL_OVERRIDE_GROSS',
        overrideGross: baseAmount,
      },
    };
  }

  if (overrideRate != null) {
    if (typeof overrideRate !== 'number' || !Number.isFinite(overrideRate) || overrideRate < 0) {
      throw new RangeError('overrideRate must be a non-negative finite number');
    }
    warnings.add('MANUAL_OVERRIDE_ACTIVE');

    if (rule.base === 'OFFER_MINUS_LAND_TAX') {
      if (estimatedLandTax == null) {
        warnings.add(rule.missingDeductionWarning ?? 'PENDING_LAND_TAX');
        return {
          provisional: true,
          baseAmount: null,
          effectiveRate: overrideRate,
          ruleMatched: {
            partnerCode: partnerConfig.partnerCode,
            ruleType: 'MANUAL_OVERRIDE_RATE',
            overrideRate,
            blockedBy: rule.missingDeductionWarning ?? 'PENDING_LAND_TAX',
          },
        };
      }
      if (typeof estimatedLandTax !== 'number' || !Number.isFinite(estimatedLandTax) || estimatedLandTax < 0) {
        throw new RangeError('estimatedLandTax must be a non-negative finite number');
      }
      const commissionBase = roundCurrency(offerPrice - estimatedLandTax);
      if (commissionBase < 0) {
        throw new RangeError('estimatedLandTax cannot exceed offerPrice');
      }
      breakdown.push({
        step: 'COMMISSION_BASE',
        label: 'ฐานคิดคอมฯ (ราคาขาย - ประมาณการภาษีที่ดิน)',
        formula: `${fmtMoney(offerPrice)} - ${fmtMoney(estimatedLandTax)}`,
        amount: commissionBase,
      });
      const commission = roundCurrency(commissionBase * overrideRate);
      breakdown.push({
        step: 'BASE_COMMISSION',
        label: `กำหนดเรตพิเศษ (${fmtPct(overrideRate)})`,
        formula: `${fmtMoney(commissionBase)} × ${fmtPct(overrideRate)}`,
        amount: commission,
      });
      return {
        provisional: false,
        baseAmount: commission,
        effectiveRate: overrideRate,
        ruleMatched: {
          partnerCode: partnerConfig.partnerCode,
          ruleType: 'MANUAL_OVERRIDE_RATE',
          overrideRate,
          base: 'OFFER_MINUS_LAND_TAX',
        },
      };
    }

    const grossCom = roundCurrency(offerPrice * overrideRate);
    breakdown.push({
      step: 'GROSS_COMMISSION',
      label: `กำหนดเรตพิเศษ (${fmtPct(overrideRate)})`,
      formula: `${fmtMoney(offerPrice)} × ${fmtPct(overrideRate)}`,
      amount: grossCom,
    });
    return {
      provisional: false,
      baseAmount: grossCom,
      effectiveRate: overrideRate,
      ruleMatched: {
        partnerCode: partnerConfig.partnerCode,
        ruleType: 'MANUAL_OVERRIDE_RATE',
        overrideRate,
        base: 'OFFER_PRICE',
      },
    };
  }

  switch (rule.type) {
    case 'OVERRIDE_ONLY': {
      warnings.add(rule.missingOverrideWarning ?? 'RATE_NOT_CONFIGURED');
      return {
        provisional: true,
        baseAmount: null,
        effectiveRate: null,
        ruleMatched: {
          partnerCode: partnerConfig.partnerCode,
          ruleType: 'OVERRIDE_ONLY',
          status: 'UNCONFIGURED',
        },
      };
    }

    case 'FLAT': {
      if (rule.base === 'OFFER_MINUS_LAND_TAX') {
        if (estimatedLandTax == null) {
          warnings.add(rule.missingDeductionWarning ?? 'PENDING_LAND_TAX');
          return {
            provisional: true,
            baseAmount: null,
            effectiveRate: rule.rate,
            ruleMatched: {
              partnerCode: partnerConfig.partnerCode,
              ruleType: 'FLAT',
              base: 'OFFER_MINUS_LAND_TAX',
              rate: rule.rate,
              blockedBy: rule.missingDeductionWarning ?? 'PENDING_LAND_TAX',
            },
          };
        }
        if (typeof estimatedLandTax !== 'number' || !Number.isFinite(estimatedLandTax) || estimatedLandTax < 0) {
          throw new RangeError('estimatedLandTax must be a non-negative finite number');
        }
        const commissionBase = roundCurrency(offerPrice - estimatedLandTax);
        if (commissionBase < 0) {
          throw new RangeError('estimatedLandTax cannot exceed offerPrice');
        }
        breakdown.push({
          step: 'COMMISSION_BASE',
          label: 'ฐานคิดคอมฯ (ราคาขาย - ประมาณการภาษีที่ดิน)',
          formula: `${fmtMoney(offerPrice)} - ${fmtMoney(estimatedLandTax)}`,
          amount: commissionBase,
        });
        const commission = roundCurrency(commissionBase * rule.rate);
        breakdown.push({
          step: 'BASE_COMMISSION',
          label: `ค่าคอมฯ ธนาคาร (${fmtPct(rule.rate)})`,
          formula: `${fmtMoney(commissionBase)} × ${fmtPct(rule.rate)}`,
          amount: commission,
        });
        return {
          provisional: false,
          baseAmount: commission,
          effectiveRate: rule.rate,
          ruleMatched: {
            partnerCode: partnerConfig.partnerCode,
            ruleType: 'FLAT',
            base: 'OFFER_MINUS_LAND_TAX',
            rate: rule.rate,
          },
        };
      }

      const grossCom = roundCurrency(offerPrice * rule.rate);
      breakdown.push({
        step: 'GROSS_COMMISSION',
        label: `ค่าคอมฯ อัตราคงที่ (${fmtPct(rule.rate)})`,
        formula: `${fmtMoney(offerPrice)} × ${fmtPct(rule.rate)}`,
        amount: grossCom,
      });
      return {
        provisional: false,
        baseAmount: grossCom,
        effectiveRate: rule.rate,
        ruleMatched: {
          partnerCode: partnerConfig.partnerCode,
          ruleType: 'FLAT',
          base: 'OFFER_PRICE',
          rate: rule.rate,
        },
      };
    }

    case 'WHOLE_TIER': {
      const matchedTier = rule.tiers.find((tier) => matchesRange(offerPrice, tier));
      if (!matchedTier) {
        throw new Error(`No tier matched offerPrice ${offerPrice} for ${partnerConfig.partnerCode}`);
      }
      const grossCom = roundCurrency(offerPrice * matchedTier.rate);
      breakdown.push({
        step: 'GROSS_COMMISSION',
        label: `ขั้นบันได (${matchedTier.label} @ ${fmtPct(matchedTier.rate)})`,
        formula: `${fmtMoney(offerPrice)} × ${fmtPct(matchedTier.rate)}`,
        amount: grossCom,
      });
      return {
        provisional: false,
        baseAmount: grossCom,
        effectiveRate: matchedTier.rate,
        ruleMatched: {
          partnerCode: partnerConfig.partnerCode,
          ruleType: 'WHOLE_TIER',
          tierId: matchedTier.id,
          tierLabel: matchedTier.label,
          rate: matchedTier.rate,
        },
      };
    }

    case 'PROGRESSIVE_SLAB': {
      let totalGross = 0;
      const matchedBrackets = [];

      for (const bracket of rule.brackets) {
        if (offerPrice <= bracket.from) break;
        const upper = bracket.upTo == null ? offerPrice : Math.min(offerPrice, bracket.upTo);
        const taxableSlice = roundCurrency(upper - bracket.from);
        if (taxableSlice <= 0) continue;

        const sliceCommission = roundCurrency(taxableSlice * bracket.rate);
        totalGross = roundCurrency(totalGross + sliceCommission);

        matchedBrackets.push({
          bracketId: bracket.id,
          label: bracket.label,
          sliceAmount: taxableSlice,
          rate: bracket.rate,
          commission: sliceCommission,
        });

        breakdown.push({
          step: `SLAB_${bracket.id}`,
          label: `ขั้นบันไดสะสม: ${bracket.label} (${fmtPct(bracket.rate)})`,
          formula: `${fmtMoney(taxableSlice)} × ${fmtPct(bracket.rate)}`,
          amount: sliceCommission,
        });
      }

      breakdown.push({
        step: 'GROSS_COMMISSION',
        label: 'รวมค่าคอมฯ ขั้นบันไดสะสม (Gross)',
        formula: matchedBrackets.map((b) => fmtMoney(b.commission)).join(' + '),
        amount: totalGross,
      });

      return {
        provisional: false,
        baseAmount: totalGross,
        effectiveRate: normalizeMetric(totalGross / offerPrice),
        ruleMatched: {
          partnerCode: partnerConfig.partnerCode,
          ruleType: 'PROGRESSIVE_SLAB',
          bracketsUsed: matchedBrackets,
        },
      };
    }

    case 'MATRIX_PRICE_GRADE': {
      const normalizedGrade = typeof grade === 'string' ? grade.trim().toUpperCase() : null;
      if (!normalizedGrade || !rule.allowedGrades.includes(normalizedGrade)) {
        warnings.add('INVALID_OR_MISSING_ASSET_GRADE');
        return {
          provisional: true,
          baseAmount: null,
          effectiveRate: null,
          ruleMatched: {
            partnerCode: partnerConfig.partnerCode,
            ruleType: 'MATRIX_PRICE_GRADE',
            blockedBy: 'INVALID_OR_MISSING_ASSET_GRADE',
          },
        };
      }

      const row = rule.rows.find((r) => matchesRange(offerPrice, r));
      if (!row) {
        throw new Error(`No matrix price row matched ${offerPrice} for ${partnerConfig.partnerCode}`);
      }
      const rate = row.ratesByGrade[normalizedGrade];
      const grossCom = roundCurrency(offerPrice * rate);

      breakdown.push({
        step: 'GROSS_COMMISSION',
        label: `ตารางเกรดทรัพย์ [${row.label} × ${normalizedGrade}] (${fmtPct(rate)})`,
        formula: `${fmtMoney(offerPrice)} × ${fmtPct(rate)}`,
        amount: grossCom,
      });

      return {
        provisional: false,
        baseAmount: grossCom,
        effectiveRate: rate,
        ruleMatched: {
          partnerCode: partnerConfig.partnerCode,
          ruleType: 'MATRIX_PRICE_GRADE',
          rowId: row.id,
          priceBand: row.label,
          grade: normalizedGrade,
          rate,
        },
      };
    }

    case 'MATRIX_PRICE_METRIC': {
      if (askingPrice == null || typeof askingPrice !== 'number' || !Number.isFinite(askingPrice) || askingPrice <= 0) {
        warnings.add('MISSING_ASKING_PRICE');
        return {
          provisional: true,
          baseAmount: null,
          effectiveRate: null,
          ruleMatched: {
            partnerCode: partnerConfig.partnerCode,
            ruleType: 'MATRIX_PRICE_METRIC',
            metric: rule.metric,
            blockedBy: 'MISSING_ASKING_PRICE',
          },
        };
      }

      const rawMetric =
        rule.metric === 'OFFER_TO_ASKING_RATIO'
          ? offerPrice / askingPrice
          : (askingPrice - offerPrice) / askingPrice;
      const metricValue = normalizeMetric(rawMetric);

      const row = rule.rows.find((r) => matchesRange(offerPrice, r));
      if (!row) {
        throw new Error(`No matrix row matched offerPrice ${offerPrice} for ${partnerConfig.partnerCode}`);
      }

      const col = row.columns.find((c) => matchesRange(metricValue, c));
      if (!col) {
        throw new Error(
          `No matrix column matched ${rule.metric}=${metricValue} in row ${row.id} for ${partnerConfig.partnerCode}`
        );
      }

      const grossCom = roundCurrency(offerPrice * col.rate);
      const metricLabel = rule.metric === 'OFFER_TO_ASKING_RATIO' ? 'สัดส่วนราคาขาย/ราคาประกาศ' : 'ส่วนลดจากราคาประกาศ';

      breakdown.push({
        step: 'METRIC_EVALUATION',
        label: `${metricLabel} (${col.label})`,
        formula:
          rule.metric === 'OFFER_TO_ASKING_RATIO'
            ? `${fmtMoney(offerPrice)} ÷ ${fmtMoney(askingPrice)} = ${(metricValue * 100).toFixed(2)}%`
            : `(${fmtMoney(askingPrice)} - ${fmtMoney(offerPrice)}) ÷ ${fmtMoney(askingPrice)} = ${(metricValue * 100).toFixed(2)}%`,
        amount: roundCurrency(metricValue * 100),
      });

      breakdown.push({
        step: 'GROSS_COMMISSION',
        label: `ตารางเรต [${row.label} | ${col.label}] (${fmtPct(col.rate)})`,
        formula: `${fmtMoney(offerPrice)} × ${fmtPct(col.rate)}`,
        amount: grossCom,
      });

      return {
        provisional: false,
        baseAmount: grossCom,
        effectiveRate: col.rate,
        ruleMatched: {
          partnerCode: partnerConfig.partnerCode,
          ruleType: 'MATRIX_PRICE_METRIC',
          metric: rule.metric,
          metricValue,
          rowId: row.id,
          priceBand: row.label,
          columnId: col.id,
          metricBand: col.label,
          rate: col.rate,
        },
      };
    }

    default:
      throw new Error(`Unsupported commission rule type: ${rule.type}`);
  }
}

function evaluateTaxPipeline(taxModeKey, taxModeConfig, baseAmount, breakdown) {
  const { vatRate, corporateWhtRate } = taxModeConfig;

  if (taxModeKey === 'VAT_INCLUDED') {
    const grossCom = baseAmount;
    const preVat = roundCurrency(grossCom / (1 + vatRate));
    const vat7 = roundCurrency(grossCom - preVat);
    const wht3 = roundCurrency(preVat * corporateWhtRate);
    const companyCashReceived = roundCurrency(grossCom - wht3);
    const netDistributableBase = roundCurrency(companyCashReceived - vat7);

    breakdown.push(
      {
        step: 'PRE_VAT',
        label: 'ยอดก่อน VAT 7%',
        formula: `${fmtMoney(grossCom)} ÷ ${(1 + vatRate).toFixed(2)}`,
        amount: preVat,
      },
      {
        step: 'VAT_7',
        label: `ภาษีมูลค่าเพิ่ม VAT (${fmtPct(vatRate)})`,
        formula: `${fmtMoney(grossCom)} - ${fmtMoney(preVat)}`,
        amount: vat7,
      },
      {
        step: 'CORPORATE_WHT_3',
        label: `หัก ณ ที่จ่าย (${fmtPct(corporateWhtRate)} ของยอดก่อน VAT)`,
        formula: `${fmtMoney(preVat)} × ${fmtPct(corporateWhtRate)}`,
        amount: wht3,
      },
      {
        step: 'COMPANY_CASH_RECEIVED',
        label: 'รวมยอดรับจริงเข้าบริษัท',
        formula: `${fmtMoney(grossCom)} - ${fmtMoney(wht3)}`,
        amount: companyCashReceived,
      },
      {
        step: 'NET_DISTRIBUTABLE_BASE',
        label: 'ฐานคิดค่าคอมมิชชั่นทีมขาย (Net Base)',
        formula: `${fmtMoney(companyCashReceived)} - ${fmtMoney(vat7)}`,
        amount: netDistributableBase,
      }
    );

    return {
      taxMode: taxModeKey,
      grossCommission: grossCom,
      preVatCommission: preVat,
      vatAmount: vat7,
      corporateWhtAmount: wht3,
      companyCashReceived,
      netDistributableBase,
    };
  }

  if (taxModeKey === 'LAND_TAX_DEDUCTED_VAT_ADDED') {
    const commission = baseAmount;
    const vat7 = roundCurrency(commission * vatRate);
    const totalComPlusVat = roundCurrency(commission + vat7);
    const wht3 = roundCurrency(commission * corporateWhtRate);
    const companyCashReceived = roundCurrency(totalComPlusVat - wht3);
    const netDistributableBase = roundCurrency(companyCashReceived - wht3);

    breakdown.push(
      {
        step: 'VAT_7',
        label: `บวก VAT เพิ่ม (${fmtPct(vatRate)})`,
        formula: `${fmtMoney(commission)} × ${fmtPct(vatRate)}`,
        amount: vat7,
      },
      {
        step: 'TOTAL_COM_PLUS_VAT',
        label: 'รวมค่าคอมฯ + VAT 7%',
        formula: `${fmtMoney(commission)} + ${fmtMoney(vat7)}`,
        amount: totalComPlusVat,
      },
      {
        step: 'CORPORATE_WHT_3',
        label: `หัก ณ ที่จ่าย (${fmtPct(corporateWhtRate)})`,
        formula: `${fmtMoney(commission)} × ${fmtPct(corporateWhtRate)}`,
        amount: wht3,
      },
      {
        step: 'COMPANY_CASH_RECEIVED',
        label: 'ยอดรับสุทธิจาก ALPHA',
        formula: `${fmtMoney(totalComPlusVat)} - ${fmtMoney(wht3)}`,
        amount: companyCashReceived,
      },
      {
        step: 'NET_DISTRIBUTABLE_BASE',
        label: 'ฐานแบ่งค่าคอม Sales (Net Base)',
        formula: `${fmtMoney(companyCashReceived)} - ${fmtMoney(wht3)}`,
        amount: netDistributableBase,
      }
    );

    return {
      taxMode: taxModeKey,
      grossCommission: totalComPlusVat,
      preVatCommission: commission,
      vatAmount: vat7,
      corporateWhtAmount: wht3,
      companyCashReceived,
      netDistributableBase,
    };
  }

  throw new Error(`Unsupported taxMode: ${taxModeKey}`);
}

function evaluatePayoutSplits(netDistributableBase, payoutPolicies, input, breakdown) {
  const { splitPreset = 'SALES_35', customSplits = null, leadShareMode = 'NONE' } = input;
  const recipientWhtRate = payoutPolicies.recipientWhtRate;

  let activeSplits;
  if (Array.isArray(customSplits) && customSplits.length > 0) {
    activeSplits = customSplits.map((s) => ({
      role: s.role,
      label: s.label ?? `${s.role} (${fmtPct(s.sharePct)})`,
      sharePct: s.sharePct,
    }));
  } else {
    const preset = payoutPolicies.splitPresets[splitPreset];
    if (!preset) {
      throw new Error(`Unknown splitPreset: ${splitPreset}`);
    }
    activeSplits = [...preset];
  }

  const leadExemptPresets = Array.isArray(payoutPolicies.leadExemptPresets)
    ? payoutPolicies.leadExemptPresets
    : ['INVESTOR_50'];
  const isLeadExempt = !customSplits && leadExemptPresets.includes(splitPreset);
  const effectiveLeadMode = isLeadExempt ? 'NONE' : leadShareMode;

  const leadPolicy = payoutPolicies.leadShareModes[effectiveLeadMode];
  if (!leadPolicy) {
    throw new Error(`Unknown leadShareMode: ${effectiveLeadMode}`);
  }
  if (leadPolicy.sharePct > 0) {
    activeSplits.push(leadPolicy);
  }

  const totalSharePct = normalizeMetric(
    activeSplits.reduce((acc, item) => acc + item.sharePct, 0)
  );
  if (totalSharePct < 0 || totalSharePct > 1) {
    throw new RangeError(`Total payout split percentage (${fmtPct(totalSharePct)}) must be between 0% and 100%`);
  }

  const items = [];
  let totalGrossAllocated = 0;
  let totalRecipientWht = 0;
  let totalNetTransferred = 0;

  for (const split of activeSplits) {
    if (split.sharePct < 0) {
      throw new RangeError(`Negative sharePct not allowed for role ${split.role}`);
    }
    const recipientGross = roundCurrency(netDistributableBase * split.sharePct);
    const recipientWht3 = roundCurrency(recipientGross * recipientWhtRate);
    const recipientNetTransfer = roundCurrency(recipientGross - recipientWht3);

    totalGrossAllocated = roundCurrency(totalGrossAllocated + recipientGross);
    totalRecipientWht = roundCurrency(totalRecipientWht + recipientWht3);
    totalNetTransferred = roundCurrency(totalNetTransferred + recipientNetTransfer);

    items.push({
      role: split.role,
      label: split.label,
      sharePct: split.sharePct,
      recipientGross,
      recipientWht3,
      recipientNetTransfer,
    });

    breakdown.push({
      step: `PAYOUT_${split.role}`,
      label: `โอนสุทธิ: ${split.label}`,
      formula: `(${fmtMoney(netDistributableBase)} × ${fmtPct(split.sharePct)} = ${fmtMoney(recipientGross)}) - หัก 3% (${fmtMoney(recipientWht3)})`,
      amount: recipientNetTransfer,
    });
  }

  const companyRetainedNet = roundCurrency(netDistributableBase - totalGrossAllocated);

  return {
    splitPresetUsed: customSplits ? 'CUSTOM' : splitPreset,
    leadShareModeUsed: effectiveLeadMode,
    items,
    totals: {
      totalSharePct,
      totalGrossAllocated,
      totalRecipientWht,
      totalNetTransferred,
      companyRetainedNet,
    },
  };
}

/**
 * Calculates full audit-ready commission, tax, VAT, WHT, and net agent payouts.
 *
 * @param {Object} rulesConfig - Parsed bank_commission_rules.json object
 * @param {Object} input - Deal calculation parameters
 */
export function calculateDealCommission(rulesConfig, input) {
  if (!rulesConfig || !rulesConfig.partners) {
    throw new TypeError('Valid rulesConfig (bank_commission_rules.json) is required');
  }
  if (!input || typeof input !== 'object') {
    throw new TypeError('Deal input object is required');
  }

  const { partnerCode, offerPrice, dealDate = null } = input;
  const rawPartnerConfig = rulesConfig.partners[partnerCode];
  if (!rawPartnerConfig) {
    throw new Error(`Unknown partnerCode: ${partnerCode}`);
  }
  if (typeof offerPrice !== 'number' || !Number.isFinite(offerPrice) || offerPrice <= 0) {
    throw new RangeError('offerPrice must be a positive finite number');
  }

  const resolution = resolvePartnerVersion(rawPartnerConfig, dealDate);
  if (resolution.status === 'PROVISIONAL') {
    const warnings = new Set(rawPartnerConfig.alwaysEmitWarnings ?? []);
    warnings.add(resolution.warning);
    return {
      status: 'PROVISIONAL',
      partnerCode,
      displayName: rawPartnerConfig.displayName,
      ruleMatched: resolution.ruleMatched,
      summary: null,
      breakdown: [],
      warnings: Array.from(warnings),
      payouts: null,
      dealPolicies: rawPartnerConfig.dealPolicies ?? null,
    };
  }

  const partnerConfig = resolution.effectivePartnerConfig;
  const versionMeta = resolution.versionMeta;

  const warnings = new Set(partnerConfig.alwaysEmitWarnings ?? []);
  const breakdown = [];

  if (versionMeta?.versionId) {
    const windowStr = `${versionMeta.effectiveFrom ?? 'Inception'} .. ${versionMeta.effectiveTo ?? 'Open'}`;
    breakdown.push({
      step: 'RULE_VERSION_RESOLVED',
      label: `เวอร์ชันกติกา: ${versionMeta.versionLabel}`,
      formula: `วันที่ดีล ${versionMeta.dealDate} ในช่วง [${windowStr}]`,
      amount: 0,
    });
  }

  const baseEval = evaluateBaseCommission(partnerConfig, input, warnings, breakdown);

  if (baseEval.provisional) {
    return {
      status: 'PROVISIONAL',
      partnerCode,
      displayName: partnerConfig.displayName,
      ruleMatched: versionMeta ? { ...versionMeta, ...baseEval.ruleMatched } : baseEval.ruleMatched,
      summary: null,
      breakdown,
      warnings: Array.from(warnings),
      payouts: null,
      dealPolicies: partnerConfig.dealPolicies,
    };
  }

  const taxModeConfig = rulesConfig.taxModes[partnerConfig.taxMode];
  if (!taxModeConfig) {
    throw new Error(`Missing taxMode configuration for ${partnerConfig.taxMode}`);
  }

  const summary = evaluateTaxPipeline(
    partnerConfig.taxMode,
    taxModeConfig,
    baseEval.baseAmount,
    breakdown
  );

  const payouts = evaluatePayoutSplits(
    summary.netDistributableBase,
    rulesConfig.payoutPolicies,
    input,
    breakdown
  );

  return {
    status: 'COMPLETE',
    partnerCode,
    displayName: partnerConfig.displayName,
    ruleMatched: {
      ...(versionMeta ?? {}),
      ...baseEval.ruleMatched,
      taxMode: partnerConfig.taxMode,
    },
    summary,
    breakdown,
    warnings: Array.from(warnings),
    payouts,
    dealPolicies: partnerConfig.dealPolicies,
  };
}

/**
 * Calculates the required buyer booking deposit and returns partner deal policies.
 *
 * @param {Object} rulesConfig
 * @param {{ partnerCode: string, offerPrice: number, dealDate?: string|null }} input
 */
export function calculateBookingDeposit(rulesConfig, input) {
  if (!rulesConfig || !rulesConfig.partners) {
    throw new TypeError('Valid rulesConfig (bank_commission_rules.json) is required');
  }
  const { partnerCode, offerPrice, dealDate = null } = input ?? {};
  const rawPartnerConfig = rulesConfig.partners[partnerCode];
  if (!rawPartnerConfig) {
    throw new Error(`Unknown partnerCode: ${partnerCode}`);
  }
  if (typeof offerPrice !== 'number' || !Number.isFinite(offerPrice) || offerPrice <= 0) {
    throw new RangeError('offerPrice must be a positive finite number');
  }

  const resolution = resolvePartnerVersion(rawPartnerConfig, dealDate);
  if (resolution.status === 'PROVISIONAL') {
    const warnings = [...(rawPartnerConfig.alwaysEmitWarnings ?? []), resolution.warning];
    return {
      status: 'PROVISIONAL',
      partnerCode,
      depositAmount: null,
      ruleMatched: resolution.ruleMatched,
      breakdown: [],
      warnings,
      dealPolicies: rawPartnerConfig.dealPolicies ?? null,
    };
  }

  const partnerConfig = resolution.effectivePartnerConfig;
  const versionMeta = resolution.versionMeta;
  const depositRule = partnerConfig.bookingDeposit;
  const warnings = [...(partnerConfig.alwaysEmitWarnings ?? [])];

  if (!depositRule || depositRule.type === 'UNCONFIGURED') {
    warnings.push(depositRule?.warning ?? 'DEPOSIT_RULE_NOT_CONFIGURED');
    return {
      status: 'PROVISIONAL',
      partnerCode,
      depositAmount: null,
      ruleMatched: { ...(versionMeta ?? {}), type: 'UNCONFIGURED' },
      breakdown: [],
      warnings,
      dealPolicies: partnerConfig.dealPolicies,
    };
  }

  if (depositRule.type === 'FLAT_PERCENT') {
    const depositAmount = roundCurrency(offerPrice * depositRule.value);
    return {
      status: 'COMPLETE',
      partnerCode,
      depositAmount,
      ruleMatched: {
        ...(versionMeta ?? {}),
        type: 'FLAT_PERCENT',
        id: depositRule.id,
        label: depositRule.label,
        rate: depositRule.value,
      },
      breakdown: [
        {
          step: 'BOOKING_DEPOSIT',
          label: depositRule.label,
          formula: `${fmtMoney(offerPrice)} × ${fmtPct(depositRule.value)}`,
          amount: depositAmount,
        },
      ],
      warnings,
      dealPolicies: partnerConfig.dealPolicies,
    };
  }

  if (depositRule.type === 'TIERED') {
    const tier = depositRule.tiers.find((t) => matchesRange(offerPrice, t));
    if (!tier) {
      throw new Error(`No booking deposit tier matched offerPrice ${offerPrice} for ${partnerCode}`);
    }

    const depositAmount =
      tier.mode === 'FIXED' ? roundCurrency(tier.value) : roundCurrency(offerPrice * tier.value);

    const formula =
      tier.mode === 'FIXED'
        ? `ตามช่วงราคา (${tier.label}) = ${fmtMoney(depositAmount)}`
        : `${fmtMoney(offerPrice)} × ${fmtPct(tier.value)}`;

    return {
      status: 'COMPLETE',
      partnerCode,
      depositAmount,
      ruleMatched: {
        type: 'TIERED',
        tierId: tier.id,
        label: tier.label,
        mode: tier.mode,
        value: tier.value,
      },
      breakdown: [
        {
          step: 'BOOKING_DEPOSIT',
          label: `เงินวางจอง (${tier.label})`,
          formula,
          amount: depositAmount,
        },
      ],
      warnings,
      dealPolicies: partnerConfig.dealPolicies,
    };
  }

  throw new Error(`Unsupported booking deposit type: ${depositRule.type}`);
}
