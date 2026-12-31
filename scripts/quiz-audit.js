const assert = require('node:assert/strict')
const questions = require('../data/questions')
const { computeType } = require('../utils/quiz')

const dimensions = ['EI', 'SN', 'TF', 'JP']

function audit(bank = questions) {
  assert.equal(bank.length, 16, 'Expected 16 questions')
  assert.equal(new Set(bank.map(q => q.id)).size, 16, 'Duplicate question ID')
  for (const pair of dimensions) {
    const group = bank.filter(q => q.dimension === pair)
    assert.equal(group.length, 4, 'Expected four questions for ' + pair)
    for (const q of group) {
      assert.deepEqual(q.options.map(o => o.value).sort(), [...pair].sort(),
        'Invalid options for question ' + q.id)
    }
  }

  const total = 2 ** bank.length
  const current = {}
  const adaptive = {}
  const extra = [0, 0, 0, 0, 0]
  let changed = 0
  for (let mask = 0; mask < total; mask++) {
    const answers = bank.map((q, i) => q.options[(mask >> i) & 1].value)
    const type = computeType(answers)
    current[type] = (current[type] || 0) + 1
    const ties = dimensions.filter(pair => answers.filter(v => v === pair[0]).length === 2)
    extra[ties.length]++

    // Each original response pattern carries one unit, however many follow-ups it needs.
    const branches = 2 ** ties.length
    for (let bits = 0; bits < branches; bits++) {
      const followUps = ties.map((pair, i) => pair[(bits >> i) & 1])
      const next = computeType(answers.concat(followUps))
      adaptive[next] = (adaptive[next] || 0) + 1 / branches
      if (next !== type) changed += 1 / branches
    }
  }
  return { total, current, adaptive, extra, changed }
}

if (require.main === module) {
  const { total, current, adaptive, extra, changed } = audit()
  const pct = n => (100 * n / total).toFixed(2) + '%'
  console.table(Object.keys(current).sort().map(type => ({
    type, current: current[type], share: pct(current[type]),
    adaptiveWeight: adaptive[type], adaptiveShare: pct(adaptive[type])
  })))
  console.table(extra.map((count, added) => ({ added, count, share: pct(count) })))
  console.log('Any tie:', pct(total - extra[0]), 'Changed type:', pct(changed))
  console.log('Mean questions:', 16 + extra.reduce((s, n, i) => s + n * i, 0) / total)
}

module.exports = { audit }
