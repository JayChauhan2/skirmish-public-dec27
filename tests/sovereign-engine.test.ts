import { runQueenTurn } from "../server/queen-turn"
import { describe, expect, it } from 'vitest'
import { decideRubyMove, queenBriefing, readBattleState, readSpokenReply, readTemper, type BattleState, type Monument } from '../server/sovereign-engine'
import { initialRubyCognition } from '../server/ruby-cognition'
import { hexCenter } from '../server/hex-board'
import { neighbors } from '../server/conquest-map'

const monument = (name: string, owner: Monument['owner'], troops: number, kind: string): Monument => ({ name, owner, troops, kind })
const battlefield = (...monuments: Monument[]): BattleState => ({ monuments })

const palace = (troops: number) => monument('Empress Ruby Palace', 'ruby', troops, 'castle')
const rubyOutpost = (index: number, troops: number) => monument(`Ruby Outpost ${index}`, 'ruby', troops, 'outpost')
const rubyHome = (index: number, troops: number) => monument(`Ruby Home ${index}`, 'ruby', troops, 'home')
const playerCastle = (troops: number) => monument('Your Castle', 'player', troops, 'castle')
const playerOutpost = (index: number, troops: number) => monument(`Outpost ${index}`, 'player', troops, 'outpost')

describe('readBattleState', () => {
  it('drops monuments that are not owned by a recognised side', () => {
    const state = readBattleState({ monuments: [palace(4), { name: 'Neutral Ruin', owner: 'nobody', troops: 3 }] })
    expect(state.monuments).toHaveLength(1)
  })

  it('keeps unclaimed conquest grounds so Ruby can march onto them', () => {
    const state = readBattleState({
      monuments: [
        palace(4),
        { name: 'N-A', id: 'N-A', displayName: 'A', owner: 'neutral', troops: 1, kind: 'node', origin: 'neutral' },
      ],
    })
    expect(state.monuments).toHaveLength(2)
    expect(state.monuments?.[1]).toMatchObject({ owner: 'neutral', displayName: 'A' })
  })

  it('clamps troop counts and truncates long names', () => {
    const state = readBattleState({ monuments: [{ name: 'x'.repeat(200), owner: 'ruby', troops: -5 }, { name: 'y', owner: 'ruby', troops: 5000 }] })
    expect(state.monuments?.[0].name).toHaveLength(96)
    expect(state.monuments?.[0].troops).toBe(0)
    expect(state.monuments?.[1].troops).toBe(999)
  })

  it("preserves a monument's stable identifier and display label for Ruby", () => {
    const state = readBattleState({ monuments: [{ name: 'S3', id: 'S3', displayName: 'Ruby Station S3', owner: 'ruby', troops: 6, kind: 'outpost' }] })
    expect(state.monuments?.[0]).toMatchObject({ name: 'S3', id: 'S3', displayName: 'Ruby Station S3', troops: 6 })
  })

  it('survives input that is not a battlefield at all', () => {
    expect(readBattleState(null).monuments).toEqual([])
    expect(readBattleState({ monuments: 'lots' }).monuments).toEqual([])
  })

  it('carries remaining player turns into the briefing state', () => {
    expect(readBattleState({ monuments: [], playerTurnsLeft: 17 }).playerTurnsLeft).toBe(17)
    expect(readBattleState({ monuments: [], playerTurnsLeft: 1.9 }).playerTurnsLeft).toBe(1)
    expect(readBattleState({ monuments: [] }).playerTurnsLeft).toBeUndefined()
  })
})

describe('queenBriefing, match pace', () => {
  it('names remaining turns without a fixed finish allotment', () => {
    const briefing = queenBriefing({ mode: 'turn', monuments: [], playerTurnsLeft: 9 }, { action: 'wait', reason: 'Holding.' })
    expect(briefing).toMatch(/9 turns remain/)
    expect(briefing).not.toMatch(/twenty[- ]?five/i)
  })
})

describe('decideRubyMove, attacking', () => {
  it('attacks only out of an outpost, never out of the palace', () => {
    const decision = decideRubyMove(battlefield(palace(30), rubyOutpost(1, 8), playerOutpost(1, 1)))
    expect(decision.action).toBe('move_troops')
    expect(decision.from).toBe('Ruby Outpost 1')
  })

  it('waits when her only troops sit somewhere she cannot attack from', () => {
    expect(decideRubyMove(battlefield(palace(30), rubyOutpost(1, 0), playerCastle(2))).action).toBe('wait')
  })

  it('prefers the target it can actually take over a richer one it cannot', () => {
    const decision = decideRubyMove(battlefield(rubyOutpost(1, 10), playerCastle(40), playerOutpost(1, 1)))
    expect(decision.to).toBe('Outpost 1')
  })

  it('is deterministic for a given battlefield', () => {
    const board = battlefield(rubyOutpost(1, 9), rubyOutpost(2, 7), playerOutpost(1, 2), playerCastle(5))
    expect(decideRubyMove(board)).toEqual(decideRubyMove(board))
  })

  it('never sends more troops than the source holds', () => {
    const decision = decideRubyMove(battlefield(rubyOutpost(1, 6), playerOutpost(1, 1)))
    expect(decision.amount).toBeLessThanOrEqual(6)
  })

  it('on conquest, marches from the palace onto an adjacent neutral letter', () => {
    const near = neighbors('R-Castle')[0]!
    const decision = decideRubyMove(
      battlefield(
        { name: 'R-Castle', id: 'R-Castle', displayName: 'Palace', owner: 'ruby', troops: 12, kind: 'castle', origin: 'ruby' },
        { name: near, id: near, displayName: 'Z', owner: 'neutral', troops: 1, kind: 'node', origin: 'neutral' },
        { name: 'P-Castle', id: 'P-Castle', displayName: 'Castle', owner: 'player', troops: 12, kind: 'castle', origin: 'player' },
      ),
    )
    expect(decision.action).toBe('move_troops')
    expect(decision.from).toBe('R-Castle')
    expect(decision.to).toBe(near)
  })

  it('on conquest, refuses a non-adjacent leap from the palace', () => {
    const decision = decideRubyMove(
      battlefield(
        { name: 'R-Castle', id: 'R-Castle', displayName: 'Palace', owner: 'ruby', troops: 12, kind: 'castle', origin: 'ruby' },
        { name: 'N-A', id: 'N-A', displayName: 'A', owner: 'neutral', troops: 1, kind: 'node', origin: 'neutral' },
        { name: 'P-Castle', id: 'P-Castle', displayName: 'Castle', owner: 'player', troops: 12, kind: 'castle', origin: 'player' },
      ),
    )
    // N-A is on the player front — not adjacent to the palace.
    if (decision.action === 'move_troops') {
      expect(decision.to).not.toBe('N-A')
    }
  })
})

describe('decideRubyMove, reinforcing under a truce', () => {
  const truced = (board: BattleState) => decideRubyMove(board, true)

  it('stages within one march of an exposed site, respecting protection and position', () => {
    const at = (site: Monument, q: number, r: number) => ({ ...site, position: hexCenter({q,r}) })
    const keep = at(palace(12), -11, 0)
    const north = at(rubyOutpost(1,0), -6, -3)
    const south = at(rubyOutpost(2,0), -9, 3)
    const rear = at(rubyOutpost(3,0), -12, 4)
    const a = at(playerOutpost(1,0), -4, -6)
    const b = at(playerOutpost(2,0), -6, 5)
    const board = battlefield(keep, north, south, rear, a, b)
    expect(truced({...board, protectedFromRuby:[a.name]}).to).toBe(south.name)
    expect(truced({...board, protectedFromRuby:[b.name]}).to).toBe(north.name)
    a.troops = 8
    expect(truced(board).to).toBe(south.name)
  })

  it('never targets a monument the player holds', () => {
    const decision = truced(battlefield(palace(20), rubyOutpost(1, 0), playerCastle(1), playerOutpost(1, 0)))
    expect(decision.action).toBe('move_troops')
    expect(decision.to).toMatch(/^Ruby |^Empress/)
  })

  it('never draws from a monument the player holds', () => {
    const decision = truced(battlefield(palace(2), rubyOutpost(1, 0), playerCastle(40)))
    expect(decision.from).not.toBe('Your Castle')
  })

  it('stages troops forward into an empty outpost', () => {
    const decision = truced(battlefield(palace(9), rubyOutpost(1, 0), rubyHome(1, 6)))
    expect(decision.to).toBe('Ruby Outpost 1')
    expect(decision.amount).toBe(4)
  })

  it('favours an outpost over the keep when both are equally short', () => {
    expect(truced(battlefield(rubyHome(1, 12), palace(2), rubyOutpost(1, 2))).to).toBe('Ruby Outpost 1')
  })

  it('holds position when her forces are already level', () => {
    const decision = truced(battlefield(palace(3), rubyOutpost(1, 3), rubyOutpost(2, 3)))
    expect(decision.action).toBe('wait')
    expect(decision.reason).toMatch(/truce/i)
  })

  it('never strips a monument below the troops it keeps', () => {
    const board = battlefield(palace(9), rubyOutpost(1, 0))
    const decision = truced(board)
    expect(decision.amount).toBeLessThan(9)
  })

  it('is deterministic for a given battlefield', () => {
    const board = battlefield(palace(11), rubyOutpost(1, 1), rubyOutpost(2, 2), rubyHome(1, 5))
    expect(truced(board)).toEqual(truced(board))
  })

  it('waits rather than inventing a move when she holds nothing', () => {
    expect(truced(battlefield(playerCastle(9))).action).toBe('wait')
  })
})

describe('queenBriefing', () => {
  const chat = (message: string): BattleState => ({ mode: 'chat', message, monuments: [] })

  it('describes the shared lettered conquest field, not dual her-A alphabets', () => {
    const briefing = queenBriefing({ mode: 'turn', monuments: [] }, { action: 'wait', reason: 'Holding.' })
    expect(briefing).toMatch(/lettered grounds|unique/i)
    expect(briefing).toMatch(/Palace to A/i)
    expect(briefing).not.toMatch(/every player home/i)
    expect(briefing).not.toMatch(/North Outpost/i)
  })

  it('hands the settled verdict to the model rather than the question', () => {
    const briefing = queenBriefing(chat('truce for 3 turns'), undefined, { outcome: { kind: 'counter', duration: 1 }, reply: 'One turn, no more.' })
    expect(briefing).toContain('already settled')
    expect(briefing).toContain('counter')
    expect(briefing).toContain('One turn, no more.')
  })

  it('forbids the model from answering differently', () => {
    expect(queenBriefing(chat('truce'), undefined, { outcome: { kind: 'reject' }, reply: 'No.' })).toMatch(/do not accept, refuse, counter, or delay differently/i)
  })

  it('still refuses to let a battlefield reply choose an action', () => {
    expect(queenBriefing({ mode: 'turn', monuments: [] }, { action: 'wait', reason: 'Holding.' })).toMatch(/do not choose, change, or add an action/i)
  })

  it('says plainly when the player put no offer on the table', () => {
    expect(queenBriefing(chat('your walls look weak'), undefined, { reply: 'Speak plainly.' })).toContain('no offer on the table')
  })
})

describe('readSpokenReply', () => {
  it('keeps approved terms intact when a rewrite rambles', () => {
    const terms = 'Send 4 troops by turn 7 for 10 gems.'
    for (const rewrite of ['Wait. Hold. Listen.', 'Hold '.repeat(25)]) {
      expect(readSpokenReply(rewrite, terms)).toBe(terms)
    }
  })

  it('prefers the voiced line when there is one', () => {
    expect(readSpokenReply('  Then we have peace.  ', 'Accepted.')).toBe('Then we have peace.')
  })

  it('falls back to the approved wording when the model says nothing usable', () => {
    for (const spoken of ['', '   ', undefined, null, 42, {}]) expect(readSpokenReply(spoken, 'Accepted.')).toBe('Accepted.')
  })

  it('discards a rambling reply rather than letting it reach the player', () => {
    expect(readSpokenReply('x'.repeat(400), 'Accepted.')).toBe('Accepted.')
  })
})

describe('readTemper', () => {
  const calm = initialRubyCognition()

  it('throws more of a garrison at an attack when desperate', () => {
    expect(readTemper({ ...calm, desperation: .9 }).commitment).toBeGreaterThan(readTemper(calm).commitment)
  })

  it('holds troops back against a player who has shown teeth', () => {
    expect(readTemper({ ...calm, perceivedPlayerBoldness: .9 }).commitment).toBeLessThan(readTemper(calm).commitment)
  })

  it('never commits less than a third or more than everything', () => {
    for (const desperation of [-1, 0, 1]) for (const suspicion of [-1, 0, 1]) for (const momentum of [-1, 0, 1]) {
      const { commitment } = readTemper({ ...calm, desperation, suspicion, momentum })
      expect(commitment).toBeGreaterThanOrEqual(.3)
      expect(commitment).toBeLessThanOrEqual(1)
    }
  })

  it('takes worse odds when desperate and better ones when wary', () => {
    expect(readTemper({ ...calm, desperation: .9 }).threshold).toBeLessThan(readTemper(calm).threshold)
    expect(readTemper({ ...calm, perceivedPlayerStrength: .9 }).threshold).toBeGreaterThan(readTemper(calm).threshold)
  })

  it('presses harder on a player she reads as desperate', () => {
    expect(readTemper({ ...calm, perceivedPlayerDesperation: .9 }).threshold).toBeLessThan(readTemper(calm).threshold)
  })

  it('lets pride reach for the prize and opportunism for the easy mark', () => {
    expect(readTemper({ ...calm, pride: 1 }).valueWeight).toBeGreaterThan(readTemper({ ...calm, pride: 0 }).valueWeight)
    expect(readTemper({ ...calm, opportunism: 1 }).marginWeight).toBeGreaterThan(readTemper({ ...calm, opportunism: 0 }).marginWeight)
  })

  it('grows spiteful as grievance mounts', () => {
    expect(readTemper({ ...calm, grievance: .8 }).spite).toBeGreaterThan(readTemper(calm).spite)
  })
})

describe('decideRubyMove, driven by her state of mind', () => {
  // The ground she lost is the harder target of the two, so only spite can explain
  // choosing it. A queen weighing merit alone takes the softer one.
  const field = battlefield(
    rubyOutpost(1, 10),
    { ...monument('Ruby Outpost 2', 'player', 4, 'outpost'), origin: 'ruby' },
    { ...monument('Outpost 1', 'player', 2, 'outpost'), origin: 'player' },
  )
  const calm = initialRubyCognition()

  it('goes after ground that was hers even when it is the harder target', () => {
    expect(decideRubyMove(field, false, { ...calm, vindictiveness: 1, grievance: 1 }).to).toBe('Ruby Outpost 2')
  })

  it('lets a forgiving queen take the softer target instead', () => {
    expect(decideRubyMove(field, false, { ...calm, vindictiveness: 0, grievance: 0 }).to).toBe('Outpost 1')
  })

  it('names the grudge when she moves on ground she lost', () => {
    expect(decideRubyMove(field, false, { ...calm, vindictiveness: 1, grievance: 1 }).reason).toMatch(/trying to take back/i)
  })

  it('commits more troops when desperate than when composed', () => {
    const board = battlefield(rubyOutpost(1, 10), playerOutpost(1, 2))
    const composed = decideRubyMove(board, false, calm).amount ?? 0
    expect(decideRubyMove(board, false, { ...calm, desperation: 1 }).amount ?? 0).toBeGreaterThan(composed)
  })

  it('attacks on odds a composed queen refuses', () => {
    const board = battlefield(rubyOutpost(1, 4), playerOutpost(1, 5))
    expect(decideRubyMove(board, false, calm).action).toBe('wait')
    expect(decideRubyMove(board, false, { ...calm, desperation: 1, momentum: 1 }).action).toBe('move_troops')
  })

  it('still refuses to attack out of anything but an outpost, whatever her mood', () => {
    const board = battlefield(palace(40), playerCastle(1))
    for (const desperation of [0, 1]) expect(decideRubyMove(board, false, { ...calm, desperation }).action).toBe('wait')
  })

  it('is still deterministic for a given battlefield and state of mind', () => {
    const mind = { ...calm, desperation: .4, grievance: .3 }
    expect(decideRubyMove(field, false, mind)).toEqual(decideRubyMove(field, false, mind))
  })
})

describe('decideRubyMove, looking one move ahead', () => {
  const calm = initialRubyCognition()
  const prize = playerOutpost(1, 1)

  it('takes an easy capture when nothing can answer it', () => {
    expect(decideRubyMove(battlefield(rubyOutpost(1, 4), prize), false, calm).action).toBe('move_troops')
  })

  it('declines the same capture when it would leave her open to a heavy reply', () => {
    const wary = { ...calm, aggression: 0, caution: 1 }
    expect(decideRubyMove(battlefield(rubyOutpost(1, 4), prize, playerCastle(30)), false, wary).action).toBe('wait')
  })

  it('stops weighing the reply once she is cornered', () => {
    const exposed = battlefield(rubyOutpost(1, 4), prize, playerCastle(30))
    expect(decideRubyMove(exposed, false, { ...calm, desperation: 1 }).action).toBe('move_troops')
  })

  it('weighs the reply more heavily the warier she is', () => {
    expect(readTemper({ ...calm, caution: 1, aggression: 0 }).risk).toBeGreaterThan(readTemper(calm).risk)
    expect(readTemper({ ...calm, desperation: 1 }).risk).toBeLessThan(readTemper(calm).risk)
  })

  it('never lets risk fall outside its range', () => {
    for (const desperation of [-1, 0, 1]) for (const suspicion of [-1, 0, 1]) for (const momentum of [-1, 0, 1]) {
      const { risk } = readTemper({ ...calm, desperation, suspicion, momentum })
      expect(risk).toBeGreaterThanOrEqual(0)
      expect(risk).toBeLessThanOrEqual(1)
    }
  })

  it('does not credit the player with attacks out of a home', () => {
    // Homes may only feed their own side, so a wall of them is no threat at all.
    const homes = battlefield(rubyOutpost(1, 4), prize, monument('House 1', 'player', 40, 'home'))
    expect(decideRubyMove(homes, false, calm).action).toBe('move_troops')
  })
})

describe('decideRubyMove, retaliating after betrayal', () => {
  it('strikes when a calm queen would otherwise wait', () => {
    // Exposed prize: calm mind preserves strength; betrayal forces the answer.
    const prize = { ...playerOutpost(1, 3), origin: 'player' as const }
    const board = battlefield(rubyOutpost(1, 4), prize, playerCastle(30))
    const wary = { ...initialRubyCognition(), caution: 1, aggression: 0, suspicion: 1 }
    expect(decideRubyMove(board, false, wary).action).toBe('wait')
    const strike = decideRubyMove(board, false, wary, { retaliate: true })
    expect(strike.action).toBe('move_troops')
    expect(strike.reason).toMatch(/you broke our deal/i)
  })

  it('still needs a legal outpost to strike from', () => {
    expect(
      decideRubyMove(
        battlefield(palace(20), playerOutpost(1, 2)),
        false,
        initialRubyCognition(),
        { retaliate: true },
      ).action,
    ).toBe('wait')
  })

  it('distinguishes refusal from betrayal when the named site is protected', () => {
    const named = playerOutpost(2, 0)
    const open = playerOutpost(1, 0)
    const board = { ...battlefield(rubyOutpost(1, 6), named, open), protectedFromRuby: [named.name] }
    const strike = decideRubyMove(board, false, undefined, {retaliate:true, preferTarget:named.name})
    expect(strike.to).toBe(open.name)
    expect(strike.reason).toMatch(/you rejected my offer/i)
    expect(decideRubyMove(board, false, undefined, {retaliate:true}).reason).toMatch(/you broke our deal/i)
  })

  it('biases the strike toward the monument named in refused terms', () => {
    const named = { ...playerOutpost(2, 2), origin: 'player' as const }
    const richer = { ...playerOutpost(1, 1), origin: 'player' as const }
    const board = battlefield(rubyOutpost(1, 8), named, richer, playerCastle(20))
    const strike = decideRubyMove(board, false, initialRubyCognition(), {
      retaliate: true,
      preferTarget: named.name,
    })
    expect(strike.action).toBe('move_troops')
    expect(strike.to).toBe(named.name)
    expect(strike.reason).toMatch(/you rejected my offer/i)
  })
})

it("uses a reachable alternative during a closure and returns to the crossing once open", async () => {
  const state = {
    mode: "turn",
    bridgeClosures: [{ closedUntilTurn: -1 }, { closedUntilTurn: 6, by: "player" }],
    monuments: [
      { name: "R-M", displayName: "M", owner: "ruby", kind: "outpost", troops: 6, position: hexCenter({ q: -10, r: 5 }) },
      { name: "P-B", displayName: "B", owner: "player", kind: "outpost", troops: 0, position: hexCenter({ q: -5, r: 3 }) },
      { name: "R-N", displayName: "N", owner: "player", kind: "outpost", troops: 2, position: hexCenter({ q: -12, r: 4 }) },
    ],
  };
  const choose = (turn: number) => runQueenTurn({ ...state, diplomacy: { turn } });
  expect((await choose(5)).body).toMatchObject({ from: "R-M", to: "R-N", reply: expect.stringContaining("to Outpost N") });
  expect((await choose(6)).body).toMatchObject({ from: "R-M", to: "P-B", reply: expect.stringContaining("to Outpost B") });
});

it("redirects a volley when the tower would keep a castle defender alive", () => {
  const board = battlefield({...palace(2), troopKind:"archer"},
    monument("Keep", "player", 2, "castle"), monument("Village", "player", 2, "home"))
  expect(decideRubyMove(board)).toMatchObject({action:"arrow_attack", to:"Keep"})
  expect(decideRubyMove({...board,liveContext:{playerGuardTower:true}}))
    .toMatchObject({action:"arrow_attack", to:"Village"})
})
