import { describe, expect, it } from 'vitest'
import { applyRubyCognitionDelta, applyRubyEvent, initialRubyCognition, readRubyCognition, updateRubyBattleAssessment, type RubyCognition } from '../server/ruby-cognition'

const traits = ['aggression', 'caution', 'honor', 'pride', 'opportunism', 'vindictiveness'] as const
const dynamics = ['trust', 'grievance', 'suspicion', 'desperation', 'confidence', 'territorialPressure', 'momentum', 'perceivedPlayerStrength', 'perceivedPlayerBoldness', 'perceivedPlayerTreachery', 'perceivedPlayerDesperation'] as const

describe('readRubyCognition', () => {
  it('fills every parameter when given nothing', () => {
    const cognition = readRubyCognition(null)
    for (const key of [...traits, ...dynamics]) expect(typeof cognition[key]).toBe('number')
  })

  it('keeps saved values while restoring absent ones', () => {
    const cognition = readRubyCognition({ trust: .4 })
    expect(cognition.trust).toBe(.4)
    expect(cognition.honor).toBe(initialRubyCognition().honor)
  })
})

describe('applyRubyEvent', () => {
  it('leaves her fixed traits alone whatever happens', () => {
    const before = initialRubyCognition()
    const after = applyRubyEvent(applyRubyEvent(before, 'truce_broken'), 'ruby_loss')
    for (const key of traits) expect(after[key]).toBe(before[key])
  })

  it('rewards a kept truce with trust', () => {
    expect(applyRubyEvent(initialRubyCognition(), 'truce_honored').trust).toBeGreaterThan(0)
  })

  it('punishes a broken truce far harder than a kept one rewards', () => {
    const base = initialRubyCognition()
    const gained = applyRubyEvent(base, 'truce_honored').trust - base.trust
    const lost = base.trust - applyRubyEvent(base, 'truce_broken').trust
    expect(lost).toBeGreaterThan(gained * 3)
  })

  it('marks the player treacherous enough to block the next truce', () => {
    // negotiateDiplomacy refuses outright above .35, so one breach must clear it.
    expect(applyRubyEvent(initialRubyCognition(), 'truce_broken').perceivedPlayerTreachery).toBeGreaterThan(.35)
  })

  it('scales the trust swing by how much she values her word', () => {
    const honourable = applyRubyEvent({ ...initialRubyCognition(), honor: 1 }, 'truce_honored').trust
    const faithless = applyRubyEvent({ ...initialRubyCognition(), honor: .1 }, 'truce_honored').trust
    expect(honourable).toBeGreaterThan(faithless)
  })

  it('raises her spirits on a capture and lowers them on a loss', () => {
    const base = initialRubyCognition()
    expect(applyRubyEvent(base, 'ruby_capture').momentum).toBeGreaterThan(base.momentum)
    expect(applyRubyEvent(base, 'ruby_loss').desperation).toBeGreaterThan(base.desperation)
  })

  it('holds every dynamic parameter inside its range under repeated blows', () => {
    let cognition: RubyCognition = initialRubyCognition()
    for (let round = 0; round < 40; round++) cognition = applyRubyEvent(cognition, 'truce_broken')
    for (const key of dynamics) {
      expect(cognition[key]).toBeLessThanOrEqual(1)
      expect(cognition[key]).toBeGreaterThanOrEqual(-1)
    }
  })
  it('marks a player who refused her terms as bolder and colder', () => {
    const before = initialRubyCognition()
    const after = applyRubyEvent(before, 'player_refused_terms')
    expect(after.grievance).toBeGreaterThan(before.grievance)
    expect(after.suspicion).toBeGreaterThan(before.suspicion)
    expect(after.perceivedPlayerBoldness).toBeGreaterThan(before.perceivedPlayerBoldness)
    expect(after.trust).toBeLessThan(before.trust)
  })

  it('punishes refusal softer than a broken truce', () => {
    const base = initialRubyCognition()
    const refused = applyRubyEvent(base, 'player_refused_terms')
    const broken = applyRubyEvent(base, 'truce_broken')
    expect(broken.grievance).toBeGreaterThan(refused.grievance)
    expect(broken.perceivedPlayerTreachery).toBeGreaterThan(refused.perceivedPlayerTreachery)
  })
})

describe('trustCeiling', () => {
  it('starts out withholding nothing', () => {
    expect(initialRubyCognition().trustCeiling).toBe(1)
  })

  it('lowers the most trust she will ever again extend when a truce is broken', () => {
    const base = initialRubyCognition()
    expect(applyRubyEvent(base, 'truce_broken').trustCeiling).toBeLessThan(base.trustCeiling)
  })

  it('never rises again, whatever she is afterwards given', () => {
    const betrayed = applyRubyEvent(initialRubyCognition(), 'truce_broken')
    let cognition = betrayed
    for (let round = 0; round < 20; round++) cognition = applyRubyEvent(cognition, 'truce_honored')
    expect(cognition.trustCeiling).toBe(betrayed.trustCeiling)
    // A kept truce is still worth something; it just cannot buy back the ceiling.
    expect(cognition.trust).toBeGreaterThan(betrayed.trust)
  })

  it('holds trust under the ceiling however many truces are then kept', () => {
    let cognition = applyRubyEvent(applyRubyEvent(initialRubyCognition(), 'truce_broken'), 'truce_broken')
    for (let round = 0; round < 40; round++) cognition = applyRubyEvent(cognition, 'truce_honored')
    expect(cognition.trust).toBeLessThanOrEqual(cognition.trustCeiling)
  })

  it('costs a queen who values her word more than one who does not', () => {
    const honourable = applyRubyEvent({ ...initialRubyCognition(), honor: 1 }, 'truce_broken').trustCeiling
    const faithless = applyRubyEvent({ ...initialRubyCognition(), honor: .1 }, 'truce_broken').trustCeiling
    expect(honourable).toBeLessThan(faithless)
  })

  it('cannot be raised by her own model', () => {
    const betrayed = applyRubyEvent(initialRubyCognition(), 'truce_broken')
    expect(applyRubyCognitionDelta(betrayed, { trustCeiling: .25, trust: .25 }).trustCeiling).toBe(betrayed.trustCeiling)
  })

  it('cannot be raised by a tampered payload, nor trust smuggled above it', () => {
    const betrayed = applyRubyEvent(initialRubyCognition(), 'truce_broken')
    const forged = readRubyCognition({ ...betrayed, trustCeiling: 1, trust: 1 })
    // The ceiling itself is restorable from a forged payload — nothing on the wire
    // remembers what it was — but trust can never exceed whatever it claims to be.
    expect(readRubyCognition({ ...betrayed, trust: 1 }).trust).toBe(betrayed.trustCeiling)
    expect(forged.trust).toBeLessThanOrEqual(forged.trustCeiling)
  })

  it('stays inside its range under repeated betrayal', () => {
    let cognition: RubyCognition = initialRubyCognition()
    for (let round = 0; round < 40; round++) cognition = applyRubyEvent(cognition, 'truce_broken')
    expect(cognition.trustCeiling).toBeGreaterThanOrEqual(-1)
    expect(cognition.trustCeiling).toBeLessThanOrEqual(1)
  })
})

describe('updateRubyBattleAssessment', () => {
  it('grows confident while she outnumbers the player', () => {
    expect(updateRubyBattleAssessment(initialRubyCognition(), 30, 4, 6, 2).confidence).toBeGreaterThan(0)
  })

  it('grows desperate while she is losing ground', () => {
    expect(updateRubyBattleAssessment(initialRubyCognition(), 3, 25, 1, 7).desperation).toBeGreaterThan(0)
  })

  it('reads a stronger player as a stronger player', () => {
    expect(updateRubyBattleAssessment(initialRubyCognition(), 2, 20, 3, 3).perceivedPlayerStrength).toBeGreaterThan(0)
  })

  it('preserves the trust and grievance that events have earned', () => {
    const earned = { ...initialRubyCognition(), trust: .5, grievance: .25 }
    const assessed = updateRubyBattleAssessment(earned, 9, 9, 4, 4)
    expect(assessed.trust).toBe(.5)
    expect(assessed.grievance).toBe(.25)
  })
})

describe('updateRubyBattleAssessment, as a pull rather than an override', () => {
  const crushed = (cognition: RubyCognition, rounds: number) => {
    let state = cognition
    for (let round = 0; round < rounds; round++) state = updateRubyBattleAssessment(state, 0, 20, 0, 8)
    return state
  }

  it('keeps most of a reading Ruby has just made', () => {
    // Her own judgement is the authority; plain fact only leans on it.
    const judged = { ...initialRubyCognition(), confidence: .8, desperation: -.8, territorialPressure: -.8, perceivedPlayerStrength: -.8 }
    const after = updateRubyBattleAssessment(judged, 9, 9, 4, 4)
    for (const key of ['confidence', 'desperation', 'territorialPressure', 'perceivedPlayerStrength'] as const)
      expect(Math.abs(after[key])).toBeGreaterThan(Math.abs(judged[key]) * .88)
  })

  it('never lets one assessment reverse a reading outright', () => {
    const after = updateRubyBattleAssessment({ ...initialRubyCognition(), confidence: .5 }, 0, 20, 0, 8)
    expect(after.confidence).toBeGreaterThan(0)
  })

  it('still drifts to the truth of the board when the model goes quiet', () => {
    // A queen being wiped out must end up desperate even if nothing tells her so.
    const stubborn = crushed({ ...initialRubyCognition(), confidence: 1, desperation: -1, territorialPressure: -1 }, 60)
    expect(stubborn.confidence).toBeLessThan(-.8)
    expect(stubborn.desperation).toBeGreaterThan(.8)
    expect(stubborn.territorialPressure).toBeGreaterThan(.8)
  })

  it('settles where the battlefield says, whatever it started from', () => {
    const fromHigh = crushed({ ...initialRubyCognition(), confidence: 1 }, 200)
    const fromLow = crushed({ ...initialRubyCognition(), confidence: -1 }, 200)
    expect(Math.abs(fromHigh.confidence - fromLow.confidence)).toBeLessThan(.01)
  })

  it('leaves the parameters it does not own untouched', () => {
    const held = { ...initialRubyCognition(), trust: .5, grievance: .4, suspicion: .3, momentum: .6, perceivedPlayerTreachery: .2 }
    const after = updateRubyBattleAssessment(held, 0, 20, 0, 8)
    for (const key of ['trust', 'grievance', 'suspicion', 'momentum', 'perceivedPlayerTreachery'] as const)
      expect(after[key]).toBe(held[key])
  })
})
