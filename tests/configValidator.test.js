import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validatePartnerRulesConfig,
  assertValidPartnerRulesConfig,
} from '../js/config_validator.js';

const baseRules = JSON.parse(
  readFileSync(new URL('../data/bank_commission_rules.json', import.meta.url), 'utf8')
);

describe('Baseline bank_commission_rules.json Integrity', () => {
  it('validates all 9 partners in production bank_commission_rules.json with zero errors', () => {
    const res = validatePartnerRulesConfig(baseRules);
    assert.equal(res.valid, true);
    assert.deepEqual(res.errors, []);
    assert.ok(res.warnings.some((w) => w.code === 'UNSORTED_TIERS' && w.partnerCode === 'SCB'));
    assert.doesNotThrow(() => assertValidPartnerRulesConfig(baseRules));
  });
});

describe('1D & 2D Tier Gap and Overlap Detection', () => {
  it('catches exact BOUNDARY_GAP when adjacent tiers both exclude 5,000,000', () => {
    const mutated = structuredClone(baseRules);
    mutated.partners.GSB.commissionRule.tiers[0].maxInclusive = false;

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    const gapErr = res.errors.find((e) => e.code === 'BOUNDARY_GAP');
    assert.ok(gapErr);
    assert.equal(gapErr.partnerCode, 'GSB');
    assert.equal(gapErr.details.boundary, 5000000);
  });

  it('catches exact BOUNDARY_OVERLAP when adjacent tiers both include 5,000,000', () => {
    const mutated = structuredClone(baseRules);
    mutated.partners.GSB.commissionRule.tiers[1].minInclusive = true;

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    const overlapErr = res.errors.find((e) => e.code === 'BOUNDARY_OVERLAP');
    assert.ok(overlapErr);
    assert.equal(overlapErr.details.boundary, 5000000);
  });

  it('catches TIER_GAP across an uncovered price band (5M to 6M)', () => {
    const mutated = structuredClone(baseRules);
    mutated.partners.GSB.commissionRule.tiers[1].min = 6000000;

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'TIER_GAP'));
  });

  it('catches TIER_OVERLAP in booking deposit tiers', () => {
    const mutated = structuredClone(baseRules);
    mutated.partners.TTB.bookingDeposit.tiers[0].max = 2500000;

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'TIER_OVERLAP' && e.partnerCode === 'TTB'));
  });
});

describe('Domain Coverage & Matrix Column Guardrails', () => {
  it('catches DOMAIN_UPPER_GAP when highest price tier is capped instead of max: null', () => {
    const mutated = structuredClone(baseRules);
    mutated.partners.GSB.commissionRule.tiers[3].max = 500000000;
    mutated.partners.GSB.commissionRule.tiers[3].maxInclusive = true;

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'DOMAIN_UPPER_GAP' && e.partnerCode === 'GSB'));
  });

  it('catches DOMAIN_LOWER_GAP on DISCOUNT_RATIO if min is set to 0', () => {
    const mutated = structuredClone(baseRules);
    mutated.partners.KTB.commissionRule.rows[0].columns[0].min = 0;
    mutated.partners.KTB.commissionRule.rows[0].columns[0].minInclusive = true;

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'DOMAIN_LOWER_GAP' && e.partnerCode === 'KTB'));
  });

  it('catches MISSING_GRADE_RATE in 2D Price x Grade matrices (KBANK)', () => {
    const mutated = structuredClone(baseRules);
    delete mutated.partners.KBANK.commissionRule.rows[1].ratesByGrade.SILVER;

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'MISSING_GRADE_RATE' && e.details.missingGrade === 'SILVER'));
  });
});

describe('Progressive Slab & Admin Entry Guardrails', () => {
  it('catches SLAB_GAP, SLAB_OVERLAP, and missing open top bracket in PROGRESSIVE_SLAB (SAM)', () => {
    const gapped = structuredClone(baseRules);
    gapped.partners.SAM.commissionRule.brackets[1].from = 12000000;
    assert.ok(validatePartnerRulesConfig(gapped).errors.some((e) => e.code === 'SLAB_GAP'));

    const overlapped = structuredClone(baseRules);
    overlapped.partners.SAM.commissionRule.brackets[1].from = 8000000;
    assert.ok(validatePartnerRulesConfig(overlapped).errors.some((e) => e.code === 'SLAB_OVERLAP'));

    const cappedTop = structuredClone(baseRules);
    cappedTop.partners.SAM.commissionRule.brackets[2].upTo = 50000000;
    assert.ok(validatePartnerRulesConfig(cappedTop).errors.some((e) => e.code === 'SLAB_TOP_UNBOUNDED_REQUIRED'));
  });

  it('catches whole-number rate typos (3 instead of 0.03) and >100% split combinations', () => {
    const mutated = structuredClone(baseRules);
    mutated.partners.TTB.commissionRule.rate = 3;
    mutated.payoutPolicies.splitPresets.OVER_ALLOCATED = [{ role: 'SALES', sharePct: 0.98 }];

    const res = validatePartnerRulesConfig(mutated);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'RATE_OUT_OF_RANGE' && e.partnerCode === 'TTB'));
    assert.ok(res.errors.some((e) => e.code === 'PAYOUT_SPLIT_EXCEEDS_100_PCT'));
  });
});
