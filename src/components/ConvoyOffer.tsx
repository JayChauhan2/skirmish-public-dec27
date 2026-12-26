import { useState } from "react";
import {
  initialCognitionFor,
  opponentProfile,
  type OpponentId,
} from "../../server/rival-profiles";
import { answerSeal } from "../royalLetters";
import { portraits } from "../rulerPortraits";
import type { ChatLine } from "../../server/ruby-mind";
import "./convoy-offer.css";

type Route = {
  name: string;
  label: string;
  capacity: number;
  preview: () => void;
  accept: () => void;
};
export type Invitation = {
  donor: OpponentId;
  turn: number;
  route: string;
  reason: string;
  choices: Route[];
  decline: () => void;
};

const paths = {
  accept: "M3 12l6 6L21 5",
  reject: "M5 5l14 14M19 5 5 19",
  terms: "M5 2h14v20H5zM8 7h8M8 12h8M8 17h5",
  ask: "M3 4h18v13H9l-6 5ZM8 10h8",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function convoyFact(
  raw: string,
  site: string,
  rival: string,
  capacity: number,
  reason: string,
) {
  const q = raw.toLowerCase();
  if (/reject|decline|refuse|\bpass\b|say no|ignore/.test(q))
    return "If you reject the offer, I’ll turn back. You keep your move.";
  if (
    /lose|lost|enemy|other side|steal|takes? it|gets? them|captur|risk|fall|who gets/.test(
      q,
    ) ||
    q.includes(rival.toLowerCase())
  )
    return (
      "If " +
      rival +
      " holds " +
      site +
      " when my men arrive, they’ll join " +
      rival +
      "."
    );
  if (
    /cost|pay|owe|price|free|gems?|my turn|use a turn|in return|catch|strings/.test(
      q,
    )
  )
    return (
      "You owe me nothing. You still have your move. Just make sure you hold " +
      site +
      "."
    );
  if (/why|benefit|motive|help me/.test(q))
    return (
      reason +
      "I want the road through " +
      site +
      " kept open. My men will defend whoever holds it."
    );
  if (/where|route|change|redirect|switch|instead|else/.test(q))
    return (
      "I’m headed for " +
      site +
      ". Check the routes under Review terms before you accept."
    );
  if (/how many|room|full|fit|capacity|number|amount/.test(q))
    return (
      "I can send up to three pikemen. Right now " +
      site +
      " has room for " +
      capacity +
      "."
    );
  if (/\b(accept|deal|agree|yes)\b|^send|^no\b/.test(q))
    return "My men will wait until you press Accept or Reject.";
  if (
    /when|how|what|who|explain|turn|arrive|troop|pikem|reinforce|cart|soldier|\?/.test(
      q,
    )
  )
    return (
      "Up to three pikemen arrive next turn. Hold " +
      site +
      " then and they’re yours."
    );
}
export function ConvoyOffer({
  offer,
  rival,
  blocked,
  back,
}: {
  offer: Invitation;
  rival: string;
  blocked: boolean;
  back: () => void;
}) {
  const [index, select] = useState(0);
  const [tab, open] = useState<"terms" | "ask">();
  const [draft, edit] = useState("");
  const [waiting, wait] = useState(false);
  const [history, record] = useState<ChatLine[]>([]);
  const [mood, update] = useState(() => initialCognitionFor(offer.donor));
  const route = offer.choices[index];
  const risk = "Otherwise " + rival + " gets them.";
  async function ask() {
    const text = draft.trim();
    if (!text || blocked || waiting) return;
    wait(true);
    const fact = convoyFact(
      text,
      route.name,
      rival,
      route.capacity,
      offer.reason,
    );
    let reply = fact;
    if (!reply) {
      const response = await answerSeal(
        opponentProfile(offer.donor),
        text,
        "personal",
        offer.turn,
        mood,
        history,
        [],
        0,
        undefined,
        "You are a neighboring ruler offering up to three pikemen at " +
          route.name +
          " next turn. No deal signed. You must hold the site to get the troops. Otherwise " +
          rival +
          " gets them.",
        true,
      ).catch(() => undefined);
      if (response) {
        update(response.mood);
        reply = response.letter.reply;
      }
    }
    record([
      ...history.slice(-6),
      { from: "player", text },
      {
        from: "ruby",
        text:
          reply || "My men are waiting. Ask about the route, cost or arrival.",
      },
    ]);
    edit("");
    wait(false);
  }
  return (
    <section className="ruby-convoy-invite" aria-label="Reinforcement offer">
      <div className="convoy-sender">
        <img src={portraits[offer.donor]} alt={offer.donor} />
        <div>
          <h3>{offer.donor}</h3>
          <strong>Up to 3 pikemen next turn</strong>
          <p>
            {route.label}. {risk}
          </p>
        </div>
      </div>
      <div className="convoy-actions">
        <button
          type="button"
          disabled={blocked || waiting}
          onClick={route.accept}
        >
          <Icon name="accept" />
          Accept
        </button>
        <button
          type="button"
          disabled={blocked || waiting}
          onClick={offer.decline}
        >
          <Icon name="reject" />
          Reject
        </button>
        <button
          type="button"
          aria-expanded={tab === "terms"}
          onClick={() => open(tab === "terms" ? undefined : "terms")}
        >
          <Icon name="terms" />
          Review terms
        </button>
        <button
          type="button"
          aria-expanded={tab === "ask"}
          onClick={() => open(tab === "ask" ? undefined : "ask")}
        >
          <Icon name="ask" />
          Ask a question
        </button>
      </div>
      {tab === "terms" && (
        <div className="convoy-terms">
          <p>Free. You keep your turn. The site needs room.</p>
          {offer.choices.map((choice, i) => (
            <button
              type="button"
              key={choice.name}
              disabled={blocked || waiting}
              aria-pressed={index === i}
              onClick={() => {
                if (index !== i) record([]);
                select(i);
                choice.preview();
              }}
            >
              {choice.label} {index === i ? "· Selected" : ""}
            </button>
          ))}
          <p>Pick a site. Only Accept sends the cart.</p>
        </div>
      )}
      {tab === "ask" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask();
          }}
        >
          <input
            autoFocus
            maxLength={180}
            aria-label={"Ask " + offer.donor}
            placeholder="What if I lose the site?"
            value={draft}
            disabled={waiting}
            onChange={(e) => edit(e.target.value)}
          />
          <button type="submit" disabled={!draft.trim() || blocked || waiting}>
            Ask
          </button>
          <p role="status">
            {waiting
              ? "Waiting for a reply…"
              : history.at(-1)?.text || "Asking keeps the offer open."}
          </p>
        </form>
      )}
      <button type="button" className="convoy-back" onClick={back}>
        ‹ Diplomacy
      </button>
    </section>
  );
}
