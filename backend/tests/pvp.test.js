#!/usr/bin/env node
/**
 * Tests PvP (formules, contraintes).
 * À exécuter : node --test tests/pvp.test.js
 *
 * Tests d'intégration (DB requise) à faire manuellement ou en CI :
 * - Lancer attaque valide (POST /api/pvp/attack)
 * - Cooldown 4h respecté (impossible de relancer avant 4h)
 * - Même cible bloquée 12h
 * - Protection défenseur 8h respectée
 * - Investissement recalcule probabilité (POST /api/pvp/attack/:id/invest)
 * - Résolution correcte (job résout après 30 min, succès/échec)
 * - Vol capé à 1h de prod défenseur
 * - Elo mis à jour (pvp_score)
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  powerHacking,
  powerDefense,
  scoreFromRow,
} from '../src/repositories/pvp.repository.js';

describe('PvP power formulas', () => {
  it('powerHacking(1) = 100', () => {
    assert.strictEqual(powerHacking(1), 100);
  });
  it('powerHacking(2) = 160', () => {
    assert.strictEqual(powerHacking(2), 160);
  });
  it('powerHacking(0) = 0', () => {
    assert.strictEqual(powerHacking(0), 0);
  });
  it('powerDefense(1) = 100', () => {
    assert.strictEqual(powerDefense(1), 100);
  });
  it('powerDefense(3) ≈ 256', () => {
    assert.ok(Math.abs(powerDefense(3) - 256) < 1e-6);
  });
});

describe('PvP scoreFromRow', () => {
  it('computes score from euros and skill', () => {
    const row = { total_euros_spent_cents: 100000, total_skill_spent: 5000 };
    const score = scoreFromRow(row);
    assert.strictEqual(score, (1000 + 5000) / 1000);
    assert.strictEqual(score, 6);
  });
  it('handles missing row', () => {
    assert.strictEqual(scoreFromRow(null), 0);
  });
});
