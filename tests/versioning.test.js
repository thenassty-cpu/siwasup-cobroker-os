import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateDealCommission, calculateBookingDeposit } from '../js/commission_engine.js';
import { validatePartnerRulesConfig } from '../js/config_validator.js';
import { parseCalendarDate, normalizeDealDate } from '../js/date_version_utils.js';

const baseRules = JSON.parse(
  readFileSync(new URL('../data/bank_commission_rules.json', import.meta.url), 'utf8')
);

function buildVersionedGSBRules() {
  const cfg = structuredClone(baseRules);
  const stdRule = structuredClone(cfg.partners.GSB.commissionRule);
  delete cfg.partners.GSB.commissionRule;

  const q4BoosterRule = structuredClone(stdRule);
  q4BoosterRule.tiers[0].rate = 0.035;
  q4BoosterRule.tiers[1].rate = 0.03;

  cfg.partners.GSB.ruleVersions = [
    {
      versionId: 'GSB_2026_STD',
      label: '2026 Standard Web Tiers',
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-10-31',
      commissionRule: stdRule,
    },
    {
      versionId: 'GSB_2026_Q4_BOOSTER',
      label: 'Q4 Booster Campaign',
      effectiveFrom: '2026-11-01',
      effectiveTo: '2026-12-31',
      dealPolicies: { transferFee: 'ธนาคารสนับสนุนค่าโอนพิเศษช่วง Q4' },
      commissionRule: q4BoosterRule,
    },
    {
      versionId: 'GSB_2027_MOU',
      label: '2027 Renewed MOU',
      effectiveFrom: '2027-01-01',
      effectiveTo: null,
      commissionRule: structuredClone(stdRule),
    },
  ];
  return cfg;
}

describe('Calendar Date Normalization & Leap-Year Safety', () => {
  it('validates real Gregorian dates and rejects impossible dates', () => {
    assert.ok(parseCalendarDate('2024-02-29'));
    assert.equal(parseCalendarDate('2026-02-29'), null);
    assert.equal(parseCalendarDate('2026-04-31'), null);
  });

  it('preserves local business date from ISO-8601 timestamps with timezone offsets', () => {
    const normalized = normalizeDealDate('2027-01-01T00:30:00+07:00');
    assert.equal(normalized.isoDate, '2027-01-01');
  });
});

describe('Engine Version Resolution & Boundary Handoffs', () => {
  const versionedRules = buildVersionedGSBRules();

  it('switches cleanly across exact midnight calendar handoffs (Oct 31 -> Nov 1 -> Jan 1)', () => {
    const oct31 = calculateDealCommission(versionedRules, {
      partnerCode: 'GSB',
      askingPrice: 4000000,
      offerPrice: 4000000,
      dealDate: '2026-10-31',
    });
    assert.equal(oct31.ruleMatched.versionId, 'GSB_2026_STD');
    assert.equal(oct31.ruleMatched.rate, 0.03);
    assert.equal(oct31.summary.grossCommission, 120000.00);

    const dec04 = calculateDealCommission(versionedRules, {
      partnerCode: 'GSB',
      askingPrice: 4000000,
      offerPrice: 4000000,
      dealDate: '2026-12-04T22:22:19+07:00',
    });
    assert.equal(dec04.ruleMatched.versionId, 'GSB_2026_Q4_BOOSTER');
    assert.equal(dec04.ruleMatched.dealDate, '2026-12-04');
    assert.equal(dec04.ruleMatched.rate, 0.035);
    assert.equal(dec04.summary.grossCommission, 140000.00);
    assert.equal(dec04.dealPolicies.transferFee, 'ธนาคารสนับสนุนค่าโอนพิเศษช่วง Q4');

    const jan01 = calculateDealCommission(versionedRules, {
      partnerCode: 'GSB',
      askingPrice: 4000000,
      offerPrice: 4000000,
      dealDate: '2027-01-01',
    });
    assert.equal(jan01.ruleMatched.versionId, 'GSB_2027_MOU');
    assert.equal(jan01.ruleMatched.rate, 0.03);
  });

  it('returns PROVISIONAL with MISSING_DEAL_DATE or NO_ACTIVE_RULE_FOR_DATE when appropriate', () => {
    const missingDate = calculateDealCommission(versionedRules, {
      partnerCode: 'GSB',
      offerPrice: 4000000,
    });
    assert.equal(missingDate.status, 'PROVISIONAL');
    assert.ok(missingDate.warnings.includes('MISSING_DEAL_DATE'));

    const beforeMou = calculateDealCommission(versionedRules, {
      partnerCode: 'GSB',
      offerPrice: 4000000,
      dealDate: '2025-12-31',
    });
    assert.equal(beforeMou.status, 'PROVISIONAL');
    assert.ok(beforeMou.warnings.includes('NO_ACTIVE_RULE_FOR_DATE'));

    const unversioned = calculateBookingDeposit(versionedRules, {
      partnerCode: 'TTB',
      offerPrice: 5000000,
    });
    assert.equal(unversioned.status, 'COMPLETE');
    assert.equal(unversioned.depositAmount, 50000);
  });
});

describe('Validator Timeline Continuity Checks', () => {
  it('passes valid contiguous ruleVersions with zero errors', () => {
    const validCfg = buildVersionedGSBRules();
    const res = validatePartnerRulesConfig(validCfg);
    assert.equal(res.valid, true);
    assert.deepEqual(res.errors, []);
  });

  it('catches 1-day VERSION_DATE_GAP (e.g. Oct 30 -> Nov 1 leaving Oct 31 uncovered)', () => {
    const gapped = buildVersionedGSBRules();
    gapped.partners.GSB.ruleVersions[0].effectiveTo = '2026-10-30';

    const res = validatePartnerRulesConfig(gapped);
    assert.equal(res.valid, false);
    const err = res.errors.find((e) => e.code === 'VERSION_DATE_GAP');
    assert.ok(err);
    assert.equal(err.details.missingDays, 1);
  });

  it('catches same-day VERSION_DATE_OVERLAP when two versions both claim Oct 31', () => {
    const overlapped = buildVersionedGSBRules();
    overlapped.partners.GSB.ruleVersions[1].effectiveFrom = '2026-10-31';

    const res = validatePartnerRulesConfig(overlapped);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'VERSION_DATE_OVERLAP'));
  });

  it('emits FINITE_LATEST_VERSION_EXPIRY warning when latest MOU has a sunset date', () => {
    const sunsetCfg = buildVersionedGSBRules();
    sunsetCfg.partners.GSB.ruleVersions[2].effectiveTo = '2027-12-31';

    const res = validatePartnerRulesConfig(sunsetCfg);
    assert.equal(res.valid, true);
    assert.ok(res.warnings.some((w) => w.code === 'FINITE_LATEST_VERSION_EXPIRY'));
  });
});
