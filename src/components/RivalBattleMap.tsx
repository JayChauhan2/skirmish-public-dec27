import { portraits, type Rival } from '../rulerPortraits'
export type { Rival }
import { RubyBattleMap } from './RubyBattleMap'
export const RivalBattleMap = ({
  rival, ...battle
}: Omit<Parameters<typeof RubyBattleMap>[0], 'opponent' | 'portrait'> & { rival: Rival }) => (
  <RubyBattleMap
    {...battle}
    opponent={rival}
    portrait={portraits[rival]}
    returnToKingdom
  />
)
