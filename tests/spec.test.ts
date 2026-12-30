/** La spec (docs/SPEC.md) reste liée au code : identifiants, tests et constantes. */
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as rules from '../src/core/rules'

const spec = readFileSync('docs/SPEC.md', 'utf8')
const defined = [...spec.matchAll(/^- \*\*([A-Z]+-\d{2})\*\*/gm)].map((m) => m[1]!)

describe('spec', () => {
  it("ne définit chaque identifiant qu'une fois", () => {
    expect(defined.length).toBeGreaterThan(0)
    expect(defined.filter((id, i) => defined.indexOf(id) !== i)).toEqual([])
  })

  it('ne cite, ici et dans les tests, que des identifiants définis', () => {
    const tests = ['tests', 'server/test'].flatMap((dir) =>
      readdirSync(dir)
        .filter((f) => f.endsWith('.test.ts'))
        .map((f) => readFileSync(`${dir}/${f}`, 'utf8')),
    )
    const families = new Set(defined.map((id) => id.split('-')[0]))
    const cited = [spec, ...tests]
      .flatMap((text) => text.match(/\b[A-Z]+-\d{2}\b/g) ?? [])
      .filter((id) => families.has(id.split('-')[0]!))
    expect([...new Set(cited)].filter((id) => !defined.includes(id))).toEqual([])
  })

  it('annonce les mêmes constantes que le code', () => {
    const rows = [...spec.matchAll(/^\| `([A-Z_]+)(?:\.(\w+))?` \| ([\d.]+) \|$/gm)]
    expect(rows.length).toBeGreaterThan(30)
    const values = rules as unknown as Record<string, any>
    const wrong = rows.flatMap(([, name, key, value]) => {
      const actual = key ? values[name!]?.[key] : values[name!]
      return actual === Number(value) ? [] : [`${name}${key ? `.${key}` : ''} : spec ${value}, code ${actual}`]
    })
    expect(wrong).toEqual([])
  })
})
