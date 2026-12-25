import { describe, expect, it } from 'vitest'
import { CARDS } from '../../content/concepts'
import { QUESTIONS } from '../../content/questions'
import { evaluate } from '..'

describe('content', () => {
  it('every question has four explained choices and a unique id', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    for (const q of QUESTIONS) { expect(q.choices).toHaveLength(4); for (const c of q.choices) expect(c[1].length).toBeGreaterThan(15) }
  })
  it('every module has questions, and cards are unique', () => {
    expect(new Set(QUESTIONS.map((q) => q.module)).size).toBe(8)
    expect(new Set(CARDS.map((c) => c.term)).size).toBe(CARDS.length)
  })
})
describe('keypad', () => {
  it('evaluates', () => {
    expect(evaluate('1.03 × 1.05 × 1.01 × 1.09 − 1')).toBeCloseTo(0.19062335, 10)
    expect(evaluate('-2^2')).toBe(-4); expect(evaluate('2^-1')).toBe(0.5); expect(evaluate('100×(1+9%÷2)^2')).toBeCloseTo(109.2025, 9)
    expect(evaluate('sqrt(16)+ln(exp(2))')).toBeCloseTo(6, 12); expect(evaluate('Ans×2', 5)).toBe(10); expect(evaluate('2(3+4)')).toBe(14)
  })
  it('explains mistakes', () => { expect(() => evaluate('1÷0')).toThrow(/zero/); expect(() => evaluate('(1+2')).toThrow(/parenthesis/); expect(() => evaluate('alert(1)')).toThrow(/not a function/) })
})
