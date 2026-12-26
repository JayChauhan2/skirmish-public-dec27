/** Speaker for the sound-effects control. Off drops the waves and takes a slash. */
export const SfxMark = ({ on }: { on: boolean }) => (
  <span className={on ? 'sfx-mark' : 'sfx-mark sfx-mark-off'} aria-hidden="true">
    <svg viewBox="0 0 24 24">
      <path d="M3 9.2h4.4L12 4.6v14.8l-4.6-4.6H3z" />
      <path className="sfx-waves" d="M15.6 9.2a4 4 0 0 1 0 5.6M18.4 6.6a7.2 7.2 0 0 1 0 10.8" />
    </svg>
  </span>
)
