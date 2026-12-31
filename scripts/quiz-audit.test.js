const { test } = require('node:test')
const assert = require('node:assert/strict')
const questions = require('../data/questions')
const results = require('../data/mbti')
const { computeType } = require('../utils/quiz')
const { audit } = require('./quiz-audit')

test('four ties use INFP and a single vote can break the EI tie', () => {
  const votes = [...'EEIISSNNTTFFJJPP']
  assert.equal(computeType(votes), 'INFP')
  votes[2] = 'E'
  assert.equal(computeType(votes), 'ENFP')
})

test('reject incomplete banks, duplicate IDs and invalid options', () => {
  const rest = questions.slice(1)
  assert.throws(() => audit(rest), /16 questions/)
  assert.throws(() => audit([rest[0], ...rest]), /Duplicate/)
  assert.throws(() => audit([{ ...questions[0], options: [] }, ...rest]), /Invalid options/)
})

const report = audit()
test('all types have result cards and match the independent counting formula', () => {
  assert.equal(report.total, 65536)
  assert.deepEqual(report.extra, [10000, 24000, 21600, 8640, 1296])
  assert.equal(Object.keys(report.current).length, 16)
  assert.deepEqual(Object.keys(report.current).sort(), Object.keys(results).sort())
  for (const [type, count] of Object.entries(report.current)) {
    const defaults = [...type].filter(c => 'INFP'.includes(c)).length
    assert.equal(count, 11 ** defaults * 5 ** (4 - defaults), type)
  }
})

test('adaptive questions match all 20-question outcomes, including changed types', () => {
  const fixed = {}
  let changed = 0
  for (let mask = 0; mask < 65536; mask++) {
    const votes = questions.map((q, i) => q.options[(mask >> i) & 1].value)
    const original = computeType(votes)
    for (let bits = 0; bits < 16; bits++) {
      const extra = ['EI', 'SN', 'TF', 'JP'].map((pair, i) => pair[(bits >> i) & 1])
      const type = computeType(votes.concat(extra))
      fixed[type] = (fixed[type] || 0) + 1 / 16
      if (type !== original) changed += 1 / 16
    }
  }
  assert.deepEqual(fixed, report.adaptive)
  assert.equal(changed, report.changed)
  assert.equal(changed, 65536 - 13 ** 4)
  for (const type of Object.keys(results)) assert.equal(fixed[type], 4096)
})
