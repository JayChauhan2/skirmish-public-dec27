import { useEffect, useRef, useState } from 'react'
import { savePlayerProfile } from '../playerProfile'
import { CourtProgress } from './CourtProgress'
import './identity-setup.css'
import './feedback-corner.css'

export const IdentitySetup = ({
  onDone,
  ready = true,
  playtest = false,
  practice = false,
}: {
  onDone: (profile: { username: string; kingdomName: string }) => void
  ready?: boolean
  playtest?: boolean
  practice?: boolean
}) => {
  const [username, setUsername] = useState('')
  const [kingdomName, setKingdomName] = useState('')
  const [error, setError] = useState('')

  // The entry curtain makes the form inert during the reveal. Focus only after it lifts.
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ready) nameInput.current?.focus()
  }, [ready])

  const submit = () => {
    const u = username.trim()
    const k = kingdomName.trim()
    if (u.length < 2) {
      setError('Pick a username (at least 2 letters).')
      return
    }
    if (k.length < 2) {
      setError('Name your kingdom (at least 2 letters).')
      return
    }
    const saved = savePlayerProfile({ username: u, kingdomName: k })
    onDone(saved)
  }

  return (
    <aside className="identity-setup" role="dialog" aria-label="Welcome to Soverin">
      <form className="identity-setup-card" onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}>
        <p>Soverin</p>
        <h2>Who rules this realm?</h2>
        <p className="playtest-feedback-nudge">Playtest build: please fill out the 1-minute feedback form after your match (or anytime via the Feedback button on the right).</p>
        <label>
          Your name
          <input
            disabled={!ready}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={24}
            placeholder="e.g. Jay"
            ref={nameInput}
          />
        </label>
        <label>
          Kingdom name
          <input
            disabled={!ready}
            value={kingdomName}
            onChange={(e) => setKingdomName(e.target.value)}
            maxLength={32}
            placeholder="e.g. Embervale"
          />
        </label>
        {error && <small className="identity-setup-error" role="alert">{error}</small>}
        <button disabled={!ready} type="submit" className="primary">
          {practice ? 'ENTER ROWAN’S VALE' : playtest ? 'SAVE AND PLAY RUBY' : 'ENTER YOUR KINGDOM'}
        </button>
        {ready && <CourtProgress />}
      </form>
    </aside>
  )
}
