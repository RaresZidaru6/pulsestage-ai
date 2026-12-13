// Testele regulilor insignei Explorer. Rulare: node --experimental-strip-types --test src/lib/badges.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CHOICE_WINDOW_MS,
  EMPTY_STATE,
  levelOf,
  nextLevel,
  parseState,
  recordChoice,
  recordRecommendation,
} from './badges.ts'

const T0 = 1_000_000

test('alegerea zonei recomandate în 15 min aduce progres', () => {
  let s = recordRecommendation(EMPTY_STATE, 'food_north', T0)
  s = recordChoice(s, 'food_north', T0 + CHOICE_WINDOW_MS)
  assert.equal(s.choices, 1)
  assert.equal(s.pending, null)
})

test('după 15 min alegerea nu mai contează', () => {
  let s = recordRecommendation(EMPTY_STATE, 'food_north', T0)
  s = recordChoice(s, 'food_north', T0 + CHOICE_WINDOW_MS + 1)
  assert.equal(s.choices, 0)
  assert.equal(s.pending, null)
})

test('alegerea altei zone decât cea recomandată nu aduce progres', () => {
  let s = recordRecommendation(EMPTY_STATE, 'food_north', T0)
  s = recordChoice(s, 'bar_south', T0 + 60_000)
  assert.equal(s.choices, 0)
  assert.deepEqual(s.pending, { zoneId: 'food_north', at: T0 })
})

test('fără recomandare în așteptare, alegerea nu contează', () => {
  assert.deepEqual(recordChoice(EMPTY_STATE, 'food_north', T0), EMPTY_STATE)
})

test('o recomandare se consumă o singură dată', () => {
  let s = recordRecommendation(EMPTY_STATE, 'food_north', T0)
  s = recordChoice(s, 'food_north', T0 + 1000)
  s = recordChoice(s, 'food_north', T0 + 2000)
  assert.equal(s.choices, 1)
})

test('o recomandare nouă repornește fereastra de 15 min', () => {
  let s = recordRecommendation(EMPTY_STATE, 'food_north', T0)
  s = recordRecommendation(s, 'food_north', T0 + 10 * 60_000)
  s = recordChoice(s, 'food_north', T0 + 20 * 60_000)
  assert.equal(s.choices, 1)
})

test('cele trei niveluri: 1, 3 și 6 alegeri', () => {
  assert.equal(levelOf(0), 0)
  assert.equal(levelOf(1), 1)
  assert.equal(levelOf(2), 1)
  assert.equal(levelOf(3), 2)
  assert.equal(levelOf(5), 2)
  assert.equal(levelOf(6), 3)
  assert.equal(levelOf(50), 3)
})

test('nivelul următor și nivelul maxim', () => {
  assert.equal(nextLevel(0)?.min, 1)
  assert.equal(nextLevel(1)?.min, 3)
  assert.equal(nextLevel(6), null)
})

test('citirea din localStorage tolerează valori stricate', () => {
  assert.deepEqual(parseState(null), EMPTY_STATE)
  assert.deepEqual(parseState('nu e obiect'), EMPTY_STATE)
  assert.deepEqual(parseState({ choices: -3, pending: { zoneId: 5 } }), EMPTY_STATE)
  assert.deepEqual(parseState({ choices: 2.5, pending: null }), EMPTY_STATE)
  assert.deepEqual(parseState({ choices: 4, pending: { zoneId: 'x', at: T0 } }), { choices: 4, pending: { zoneId: 'x', at: T0 } })
})
