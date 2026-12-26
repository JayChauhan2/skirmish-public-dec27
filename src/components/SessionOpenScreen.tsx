import { frontierPortraits } from "../frontierPortraits"
import { resolveSessionOpen } from "../../server/session-open";
import { opponentProfile, type OpponentId } from "../../server/rival-profiles";
import { loadStoredRivalry } from "../rivalryStorage";
import { readBattleArmy } from "../battleArmySession";
import { readDoctrineDrift } from "../campaignProgress";
import { playLobbySfx } from "../sfx";
import emberforgePortrait from "../assets/emberforge-clean.png";
import frostpinePortrait from "../assets/frostpine-clean.png";
import rubyPortrait from "../assets/ruby-clean.png";
import sunstonePortrait from "../assets/sunstone-clean.png";
import "./session-open.css";

const portraits: Record<OpponentId, string> = {
  "Empress Ruby": rubyPortrait,
  "Queen Marigold": sunstonePortrait,
  "Duke Bramble": frostpinePortrait,
  "Lord Cinder": emberforgePortrait, ...frontierPortraits,
};

type SessionOpenScreenProps = {
  opponent: OpponentId;
  onCommit: () => void;
  onBack: () => void;
};

export const SessionOpenScreen = ({
  opponent,
  onCommit,
  onBack,
}: SessionOpenScreenProps) => {
  const stakes = resolveSessionOpen({
    opponent,
    army: readBattleArmy(),
    rivalry: loadStoredRivalry(opponent),
    doctrine: readDoctrineDrift(opponent),
  });
  const profile = opponentProfile(opponent);

  return (
    <section className="session-open" aria-label="Confirm battle stakes">
      <header className="session-open-chrome">
        <button
          type="button"
          className="session-open-back"
          onClick={() => {
            playLobbySfx("cancel");
            onBack();
          }}
        >
          ← BACK
        </button>
        <div>
          <p>BEFORE THE CLOCK</p>
          <h1>CONFIRM THE MARCH</h1>
        </div>
      </header>

      <div className="session-open-body">
        <figure className="session-open-rival">
          <img src={portraits[opponent]} alt="" />
          <figcaption>
            <small>{stakes.realm}</small>
            <b>{stakes.rivalName}</b>
          </figcaption>
        </figure>

        <blockquote className="session-open-doctrine">
          <span>DOCTRINE</span>
          <p>{stakes.doctrine}</p>
        </blockquote>

        <section className="session-open-mix" aria-label="Your troop mix">
          <header>
            <span>YOUR HOST</span>
            <b>{stakes.troopTotal} TROOPS</b>
          </header>
          <ul>
            {stakes.troopMix.map((line) => (
              <li key={line.id}>
                <b>{line.count}</b>
                <span>{line.name}</span>
                <small>{line.role}</small>
              </li>
            ))}
          </ul>
          {stakes.usingDefaultGarrison && (
            <p className="session-open-note">
              Empty barracks — castle fills with a default pikeman garrison.
            </p>
          )}
        </section>

        <aside
          className={`session-open-carry kind-${stakes.carry.kind}`}
          aria-label="Carried stake"
        >
          <span>{stakes.carry.label}</span>
          <p>{stakes.carry.detail}</p>
        </aside>
      </div>

      <footer className="session-open-actions">
        <button
          type="button"
          className="session-open-commit"
          onClick={() => {
            playLobbySfx("click");
            onCommit();
          }}
        >
          BEGIN MATCH
        </button>
        <small>Clock starts when you commit. {profile.shortName} is waiting.</small>
      </footer>
    </section>
  );
};
