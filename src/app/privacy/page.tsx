import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { PRIVACY_CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How QuizPH handles account, quiz, monitoring and payment information.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="Privacy Policy"
      description="This draft explains how QuizPH collects, uses, shares, stores and protects personal information when you use the website and related services."
    >
      <section>
        <h2>1. About this policy and QuizPH</h2>
        <p>
          QuizPH is operated by Linang QuizPH Information Technology Services and provides an online quiz and assessment service for teachers and students in the Philippines. For account information and the general operation of QuizPH, QuizPH is responsible for deciding why and how personal information is processed. Teachers and schools may separately decide how quiz content, student answers and assessment results are used in their class.
        </p>
      </section>

      <section>
        <h2>2. Information we collect</h2>
        <p>Depending on how you use QuizPH, we may collect:</p>
        <ul>
          <li>Account details: name, email address, password hash, role, avatar selection and university or institution.</li>
          <li>Verification and activity details: email-verification status, account status, account dates and last activity.</li>
          <li>Quiz records: quizzes created by teachers, questions, settings, session codes, participant records, answers, scores, completion times and results.</li>
          <li>Premium Mode records: fullscreen exits, tab or window switches and copy-paste attempts detected while Premium Mode is active, including their timestamps.</li>
          <li>Support information: bug reports, messages and screenshots that you submit.</li>
          <li>Payment and wallet records: package, amount, currency, payment status, reference, payment method supplied by the payment provider, refunds and QuizPH credit movements. QuizPH does not store your card number or wallet PIN.</li>
          <li>Technical and security information: limited request, device/browser, error, rate-limit and service logs used to operate and protect the service.</li>
        </ul>
      </section>

      <section>
        <h2>3. Why we use information</h2>
        <ul>
          <li>To create and secure accounts, verify email addresses and provide access to the correct student, teacher or administrator area.</li>
          <li>To run quiz sessions, save progress, grade answers, display results and let authorized teachers review class records.</li>
          <li>To operate optional Premium Mode and show detected events to the responsible teacher for review. A detection is not proof of misconduct.</li>
          <li>To process paid credits, prevent duplicate payments, investigate disputes and provide refunds where required or approved.</li>
          <li>To answer support requests, improve reliability, prevent abuse and maintain the security of QuizPH.</li>
          <li>To comply with law and respond to valid legal or regulatory requests.</li>
        </ul>
      </section>

      <section>
        <h2>4. Who can access information</h2>
        <p>
          Access is limited by role. Students can access their own account and quiz records. The teacher who owns a quiz and authorized administrators may access session participants, answers, scores and secure-mode events. Administrators may access account, billing and support records when needed to operate the service.
        </p>
        <p>
          We may share information with service providers that support hosting, database storage, real-time updates, email delivery and payment processing. Current providers may include Vercel, Neon PostgreSQL, Pusher, the configured email provider and PayMongo. These providers process information under their own contracts and privacy notices.
        </p>
      </section>

      <section>
        <h2>5. Children and students</h2>
        <p>
          Schools and teachers are responsible for using QuizPH with an appropriate lawful basis and for obtaining any consent or authorization required for their students, including any requirement involving minors. Teachers should avoid entering information that is not needed for the assessment and should tell students when Premium Mode is enabled.
        </p>
      </section>

      <section>
        <h2>6. Retention</h2>
        <p>
          Account, quiz and assessment records are retained while they are needed to provide the service, maintain legitimate records, resolve disputes and meet legal obligations. Expired verification and password-reset records are deleted through an automated retention process. Aggregated operational logs are retained for a shorter period where possible.
        </p>
        <p>
          Users may request deletion of an account or correction of information, subject to records that must be kept for payment, security, legal or legitimate dispute-resolution purposes. A teacher or school remains responsible for retention of classroom records it chooses to keep.
        </p>
      </section>

      <section>
        <h2>7. Security and transfers</h2>
        <p>
          QuizPH uses access controls, password hashing, secure connections, scoped authorization and operational safeguards designed to protect information. No online system is completely risk-free. Some service providers may process information outside the Philippines; when this occurs, we should use contractual and organizational safeguards appropriate to the transfer.
        </p>
      </section>

      <section>
        <h2>8. Your choices and rights</h2>
        <p>
          Subject to applicable law, you may request access to, correction of, or deletion or blocking of your personal information; object to processing in appropriate cases; and ask for a summary of available records. We may verify your identity before acting and explain any legal limit on the request.
        </p>
        <p>
          Signed-in users may submit a privacy request through the <Link href="/report-bug">support area</Link> and clearly identify it as a privacy request. You may also contact the QuizPH Data Protection Officer at <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`}>{PRIVACY_CONTACT_EMAIL}</a>.
        </p>
      </section>

      <section>
        <h2>9. Cookies and local browser storage</h2>
        <p>
          QuizPH uses an authenticated session cookie to keep you signed in. The website may also use local or session storage for settings, draft answers, timers and interface preferences. These are used to provide the service, not for third-party advertising.
        </p>
      </section>

      <section>
        <h2>10. Changes and complaints</h2>
        <p>
          We may update this policy as QuizPH changes. Material changes should be announced before they take effect. You may complain to QuizPH using the support area or to the National Privacy Commission in the Philippines if you believe your data privacy rights have been violated.
        </p>
      </section>
    </LegalPage>
  );
}
