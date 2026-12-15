import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { FREE_LIMIT, PRO_PRICE, PRO_PERIOD, WHATSAPP_DISPLAY, whatsappLink } from "../config";

const FREE_FEATURES = [
  `${FREE_LIMIT} notes per day`,
  "Illustrated notes, mind map, key terms & exam tips",
  "Topic, text or PDF input",
  "4 languages",
  "PDF export",
];

const PRO_FEATURES = [
  "Unlimited notes, every day",
  "Everything in Free",
  "Priority when servers are busy",
  "Early access to new features",
  "Direct support on WhatsApp",
];

const FAQ = [
  ["How do I pay?", "Tap “Subscribe on WhatsApp”. We'll reply with the payment details (Pix works). As soon as it's confirmed, your account is upgraded to Pro."],
  ["How fast is the upgrade?", "Usually within a few hours of payment. Refresh the page if the PRO badge doesn't appear."],
  ["Can I cancel?", "Yes, any time. Just send us a message and you won't be charged next month."],
  ["Do I need an account first?", "Yes. Create a free account so we know which email to upgrade."],
];

export default function Pricing() {
  const { user } = useAuth();

  const message = user
    ? `Hi! I'd like to subscribe to Studium AI Pro (${PRO_PRICE}${PRO_PERIOD}). My account email is ${user.email}.`
    : "Hi! I'd like to subscribe to Studium AI Pro.";

  return (
    <div className="wrap pricing-page">
      <div className="section-head center fade-up">
        <span className="eyebrow">Pricing</span>
        <h1 className="display small">Priced for a <span className="hl">student budget</span>.</h1>
        <p className="lead">Start free. Upgrade when exam season hits.</p>
      </div>

      <div className="plans">
        <div className="plan card fade-up">
          <h3>Free</h3>
          <div className="price"><span className="amount">R$ 0</span><span className="per">forever</span></div>
          <ul className="check-list">{FREE_FEATURES.map(f => <li key={f}>{f}</li>)}</ul>
          {user
            ? <Link to="/app" className="btn btn-ghost btn-lg btn-block">{user.is_pro ? "Open Studio" : "Your current plan"}</Link>
            : <Link to="/signup" className="btn btn-ghost btn-lg btn-block">Create free account</Link>}
        </div>

        <div className="plan plan-pro card fade-up delay-1">
          <span className="plan-badge">Most popular</span>
          <h3>Pro</h3>
          <div className="price"><span className="amount">{PRO_PRICE}</span><span className="per">{PRO_PERIOD}</span></div>
          <ul className="check-list">{PRO_FEATURES.map(f => <li key={f}>{f}</li>)}</ul>
          {user?.is_pro ? (
            <div className="alert alert-success">You're Pro. Thanks for supporting us!</div>
          ) : (
            <a className="btn btn-whatsapp btn-lg btn-block" href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> Subscribe on WhatsApp
            </a>
          )}
          <p className="micro center">Opens WhatsApp · {WHATSAPP_DISPLAY}</p>
          {!user && <p className="micro center"><Link to="/signup?next=/pricing">Create an account first</Link> so we know who to upgrade.</p>}
        </div>
      </div>

      <div className="faq">
        <h2 className="h2 center">Questions</h2>
        {FAQ.map(([q, a]) => (
          <details key={q} className="faq-item">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3z" />
    </svg>
  );
}
