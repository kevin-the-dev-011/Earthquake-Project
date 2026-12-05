// Cross-check of src/science/gmpe.ts against OpenQuake hazardlib (reference values in oq_reference.json,
// regenerate with tests/oq_reference.py inside an openquake environment).
import { readFileSync } from 'node:fs'
import { bssa14PGA, ab06PGA, type Mechanism } from '../src/science/gmpe.ts'

const ref = JSON.parse(readFileSync(new URL('./oq_reference.json', import.meta.url), 'utf8'))
let worst = 0, n = 0
function check(label: string, rows: any[], f: (r: any) => number) {
  let w = 0, wr: any = null
  for (const r of rows) {
    const mine = f(r)
    const rel = Math.abs(mine - r.pga) / r.pga
    if (rel > w) { w = rel; wr = r }
    n++
  }
  worst = Math.max(worst, w)
  console.log(`${label.padEnd(10)} max relative difference vs OpenQuake: ${(w * 100).toExponential(2)} %  (worst case: ${JSON.stringify(wr)})`)
}
for (const m of ['SS', 'RS', 'NS'] as Mechanism[])
  check('BSSA14 ' + m, ref['bssa_' + m], r => bssa14PGA(r.M, r.R, r.V, m))
check("AB06'", ref.ab06p, r => ab06PGA(r.M, r.R, r.V))
console.log(`\n${n} comparisons; worst = ${(worst * 100).toExponential(2)} %`)
if (worst > 1e-6) { console.error('MISMATCH vs OpenQuake'); process.exit(1) }
console.log('PASS: TypeScript GMPE ports reproduce OpenQuake to <1e-6 relative error')
