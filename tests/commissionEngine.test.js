import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  calculateDealCommission,
  calculateBookingDeposit,
  roundCurrency,
  resolveBankPartnerCode,
} from '../js/commission_engine.js';

const partnerRules = JSON.parse(
  readFileSync(new URL('../data/bank_commission_rules.json', import.meta.url), 'utf8')
);

describe('Currency Rounding & Property Partner Resolution', () => {
  it('handles classic IEEE-754 midpoint cases accurately', () => {
    assert.equal(roundCurrency(35.855), 35.86);
    assert.equal(roundCurrency(1.005), 1.01);
    assert.equal(roundCurrency(48953.27 * 0.35), 17133.64);
    assert.equal(roundCurrency(48953.27 * 0.03), 1468.60);
  });

  it('resolves bank_source cleanly and excludes internal Siwasup properties', () => {
    assert.equal(resolveBankPartnerCode({ bank_source: 'SCB' }), 'SCB');
    assert.equal(resolveBankPartnerCode({ bank_source: 'ALPHA' }), 'ALPHA');
    assert.equal(resolveBankPartnerCode({ bank_source: 'J ASSET' }), 'J_ASSET');
    assert.equal(resolveBankPartnerCode({ bank_source: 'Siwasup' }), null);
    assert.equal(resolveBankPartnerCode({ bank_source: '' }), null);
  });
});

describe('Tax Mode 1 (VAT_INCLUDED) & Payout Split Spec Verification', () => {
  it('matches exact accounting figures for 2,700,000 @ 2% (SCB ratio <= 0.80) + 35% Sales + 3% Bua Lead', () => {
    const res = calculateDealCommission(partnerRules, {
      partnerCode: 'SCB',
      askingPrice: 3500000,
      offerPrice: 2700000,
      splitPreset: 'SALES_35',
      leadShareMode: 'SELF_POSTED',
    });

    assert.equal(res.status, 'COMPLETE');
    assert.equal(res.ruleMatched.rate, 0.02);
    assert.equal(res.ruleMatched.columnId, 'SCB_R1_C3');

    assert.equal(res.summary.grossCommission, 54000.00);
    assert.equal(res.summary.preVatCommission, 50467.29);
    assert.equal(res.summary.vatAmount, 3532.71);
    assert.equal(res.summary.corporateWhtAmount, 1514.02);
    assert.equal(res.summary.companyCashReceived, 52485.98);
    assert.equal(res.summary.netDistributableBase, 48953.27);

    const salesPayout = res.payouts.items.find((p) => p.role === 'SALES');
    const leadPayout = res.payouts.items.find((p) => p.role === 'ROLE_LEAD');

    assert.equal(salesPayout.recipientGross, 17133.64);
    assert.equal(salesPayout.recipientWht3, 514.01);
    assert.equal(salesPayout.recipientNetTransfer, 16619.63);

    assert.equal(leadPayout.recipientGross, 1468.60);
    assert.equal(leadPayout.recipientWht3, 44.06);
    assert.equal(leadPayout.recipientNetTransfer, 1424.54);
  });

  it('supports office sales 10% (SALES_10) and forces 0% lead share on INVESTOR_50', () => {
    const officeRes = calculateDealCommission(partnerRules, {
      partnerCode: 'TTB',
      offerPrice: 2000000,
      splitPreset: 'SALES_10',
      leadShareMode: 'TEAM_POSTED',
    });
    assert.equal(officeRes.status, 'COMPLETE');
    const officeSales = officeRes.payouts.items.find((p) => p.role === 'SALES');
    const buaLead = officeRes.payouts.items.find((p) => p.role === 'ROLE_LEAD');
    assert.equal(officeSales.sharePct, 0.10);
    assert.equal(buaLead.sharePct, 0.01);

    const investorRes = calculateDealCommission(partnerRules, {
      partnerCode: 'TTB',
      offerPrice: 2000000,
      splitPreset: 'INVESTOR_50',
      leadShareMode: 'SELF_POSTED',
    });
    assert.equal(investorRes.status, 'COMPLETE');
    assert.equal(investorRes.payouts.leadShareModeUsed, 'NONE');
    assert.equal(investorRes.payouts.items.length, 1);
    assert.equal(investorRes.payouts.items[0].sharePct, 0.50);
  });
});

describe('Tax Mode 2 (LAND_TAX_DEDUCTED_VAT_ADDED) & ALPHA Guardrails', () => {
  it('matches exact accounting figures for ALPHA (offer=2,400,000, landTax=103,400)', () => {
    const res = calculateDealCommission(partnerRules, {
      partnerCode: 'ALPHA',
      offerPrice: 2400000,
      estimatedLandTax: 103400,
      splitPreset: 'SALES_50',
      leadShareMode: 'TEAM_POSTED',
    });

    assert.equal(res.status, 'COMPLETE');
    assert.equal(res.breakdown[0].amount, 2296600.00);
    assert.equal(res.summary.preVatCommission, 68898.00);
    assert.equal(res.summary.vatAmount, 4822.86);
    assert.equal(res.summary.grossCommission, 73720.86);
    assert.equal(res.summary.corporateWhtAmount, 2066.94);
    assert.equal(res.summary.companyCashReceived, 71653.92);
    assert.equal(res.summary.netDistributableBase, 69586.98);
  });

  it('emits PENDING_LAND_TAX and returns PROVISIONAL when estimatedLandTax is null', () => {
    const res = calculateDealCommission(partnerRules, {
      partnerCode: 'ALPHA',
      offerPrice: 2400000,
      estimatedLandTax: null,
    });

    assert.equal(res.status, 'PROVISIONAL');
    assert.ok(res.warnings.includes('PENDING_LAND_TAX'));
    assert.equal(res.summary, null);
    assert.equal(res.payouts, null);
  });
});

describe('Partner Commission Rate Patterns & Boundary Conditions', () => {
  it('evaluates TTB (3%) and J_ASSET (2.5%) flat rates', () => {
    const resT = calculateDealCommission(partnerRules, {
      partnerCode: 'TTB',
      offerPrice: 4000000,
    });
    assert.equal(resT.summary.grossCommission, 120000.00);

    const resJ = calculateDealCommission(partnerRules, {
      partnerCode: 'J_ASSET',
      offerPrice: 4000000,
    });
    assert.equal(resJ.summary.grossCommission, 100000.00);
  });

  it('evaluates GSB whole-price tiers and DISCOUNT_REQUIRES_BANK_APPROVAL guardrail', () => {
    const exact5M = calculateDealCommission(partnerRules, {
      partnerCode: 'GSB',
      askingPrice: 5000000,
      offerPrice: 5000000,
    });
    assert.equal(exact5M.ruleMatched.rate, 0.03);
    assert.equal(exact5M.warnings.length, 0);

    const discounted = calculateDealCommission(partnerRules, {
      partnerCode: 'GSB',
      askingPrice: 12000000,
      offerPrice: 10000000,
    });
    assert.equal(discounted.ruleMatched.rate, 0.025);
    assert.ok(discounted.warnings.includes('DISCOUNT_REQUIRES_BANK_APPROVAL'));

    const over100M = calculateDealCommission(partnerRules, {
      partnerCode: 'GSB',
      askingPrice: 120000000,
      offerPrice: 120000000,
    });
    assert.equal(over100M.ruleMatched.rate, 0.015);
  });

  it('evaluates SAM progressive marginal slabs and itemizes each slice in breakdown', () => {
    const res = calculateDealCommission(partnerRules, {
      partnerCode: 'SAM',
      offerPrice: 25000000,
    });

    assert.equal(res.status, 'COMPLETE');
    assert.equal(res.summary.grossCommission, 500000.00);
    assert.equal(res.ruleMatched.bracketsUsed.length, 3);
  });

  it('evaluates KBANK 2D (Price x Grade) matrix and always emits REQUIRES_CALL_VERIFICATION', () => {
    const gold5M = calculateDealCommission(partnerRules, {
      partnerCode: 'KBANK',
      offerPrice: 5000000,
      grade: 'gold',
    });
    assert.equal(gold5M.ruleMatched.rate, 0.03);
    assert.ok(gold5M.warnings.includes('REQUIRES_CALL_VERIFICATION'));

    const silver60M = calculateDealCommission(partnerRules, {
      partnerCode: 'KBANK',
      offerPrice: 60000000,
      grade: 'SILVER',
    });
    assert.equal(silver60M.ruleMatched.rate, 0.0075);

    const missingGrade = calculateDealCommission(partnerRules, {
      partnerCode: 'KBANK',
      offerPrice: 5000000,
    });
    assert.equal(missingGrade.status, 'PROVISIONAL');
    assert.ok(missingGrade.warnings.includes('INVALID_OR_MISSING_ASSET_GRADE'));
  });

  it('evaluates KTB 2D (Price x Discount) boundaries without float drift and guards null askingPrice', () => {
    const exact10Pct = calculateDealCommission(partnerRules, {
      partnerCode: 'KTB',
      askingPrice: 3000000,
      offerPrice: 2700000,
    });
    assert.equal(exact10Pct.ruleMatched.rate, 0.03);
    assert.equal(exact10Pct.ruleMatched.columnId, 'KTB_R1_C1');

    const jumboDeepDiscount = calculateDealCommission(partnerRules, {
      partnerCode: 'KTB',
      askingPrice: 160000000,
      offerPrice: 120000000,
    });
    assert.equal(jumboDeepDiscount.ruleMatched.rate, 0.005);

    const nullAsking = calculateDealCommission(partnerRules, {
      partnerCode: 'KTB',
      askingPrice: null,
      offerPrice: 10000000,
    });
    assert.equal(nullAsking.status, 'PROVISIONAL');
    assert.ok(nullAsking.warnings.includes('MISSING_ASKING_PRICE'));
  });

  it('handles KKP override-only partner and manual overrides', () => {
    const unconfigured = calculateDealCommission(partnerRules, {
      partnerCode: 'KKP',
      offerPrice: 8000000,
    });
    assert.equal(unconfigured.status, 'PROVISIONAL');
    assert.ok(unconfigured.warnings.includes('RATE_NOT_CONFIGURED'));

    const withRateOverride = calculateDealCommission(partnerRules, {
      partnerCode: 'KKP',
      offerPrice: 8000000,
      overrideRate: 0.02,
      splitPreset: 'SALES_35_ASSISTANT_5',
    });
    assert.equal(withRateOverride.status, 'COMPLETE');
    assert.ok(withRateOverride.warnings.includes('MANUAL_OVERRIDE_ACTIVE'));
    assert.equal(withRateOverride.summary.grossCommission, 160000.00);
    assert.equal(withRateOverride.payouts.items.length, 2);

    const withGrossOverride = calculateDealCommission(partnerRules, {
      partnerCode: 'TTB',
      offerPrice: 8000000,
      overrideGross: 54000,
    });
    assert.equal(withGrossOverride.status, 'COMPLETE');
    assert.equal(withGrossOverride.summary.netDistributableBase, 48953.27);
  });
});

describe('Booking Deposit Calculator & Boundary Checks', () => {
  it('evaluates tiered, flat-percent, and unconfigured booking deposits accurately', () => {
    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'SCB', offerPrice: 4999999 }).depositAmount, 10000);
    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'SCB', offerPrice: 5000000 }).depositAmount, 50000);
    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'SCB', offerPrice: 10000000 }).depositAmount, 1000000);

    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'TTB', offerPrice: 1000000 }).depositAmount, 10000);
    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'TTB', offerPrice: 10000000 }).depositAmount, 50000);
    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'TTB', offerPrice: 12000000 }).depositAmount, 600000);

    const depK = calculateBookingDeposit(partnerRules, { partnerCode: 'KBANK', offerPrice: 7500000 });
    assert.equal(depK.depositAmount, 75000);
    assert.ok(depK.warnings.includes('REQUIRES_CALL_VERIFICATION'));

    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'GSB', offerPrice: 500000 }).depositAmount, 5000);
    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'GSB', offerPrice: 10000000 }).depositAmount, 100000);
    assert.equal(calculateBookingDeposit(partnerRules, { partnerCode: 'J_ASSET', offerPrice: 20000000 }).depositAmount, 50000);

    const depKKP = calculateBookingDeposit(partnerRules, { partnerCode: 'KKP', offerPrice: 5000000 });
    assert.equal(depKKP.status, 'PROVISIONAL');
    assert.equal(depKKP.depositAmount, null);
  });
});
