import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { PRIVACY_CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Rules for using QuizPH accounts, quizzes, Premium Mode and credits.",
};

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      description="These draft terms govern access to and use of QuizPH by teachers, students, schools and administrators."
    >
      <section>
        <h2>1. Agreement and eligibility</h2>
        <p>
          QuizPH is operated by Linang QuizPH Information Technology Services. By creating an account or using QuizPH, you agree to these terms and the <Link href="/privacy">Privacy Policy</Link>. If you use QuizPH for a school or organization, you confirm that you are authorized to do so. A parent, guardian, teacher or institution is responsible where a minor or institutional account is used.
        </p>
      </section>

      <section>
        <h2>2. Accounts</h2>
        <p>
          Provide accurate information, keep your password secure and promptly correct unauthorized use of your account. Do not share teacher or administrator credentials, impersonate another person or create accounts to evade a suspension or restriction.
        </p>
      </section>

      <section>
        <h2>3. Quizzes and classroom responsibility</h2>
        <p>
          Teachers are responsible for the accuracy, fairness and lawful use of quiz content, answer keys, timers and scoring settings. Teachers and schools must provide appropriate notices to students and determine whether the assessment complies with school rules and applicable law.
        </p>
        <p>
          QuizPH provides tools; it does not decide a student&apos;s grade, disciplinary consequence or academic standing. Only the responsible teacher or institution should make those decisions after reviewing the complete circumstances.
        </p>
      </section>

      <section>
        <h2>4. Premium Mode</h2>
        <p>
          Premium Mode records selected browser events, including leaving fullscreen, switching tabs or windows, and copy-paste actions during an active premium session. The feature is a monitoring aid and does not prove cheating. Browser and device limitations may cause missed or incorrect events.
        </p>
        <p>
          Users must not bypass technical controls, manipulate quiz traffic, interfere with another participant or use QuizPH to harass or falsely accuse a student.
        </p>
      </section>

      <section>
        <h2>5. Content and intellectual property</h2>
        <p>
          You retain rights to content that you submit, such as quiz questions, answers and support uploads. You grant QuizPH the limited permission needed to host, process, back up and display that content to authorized users so the service can operate.
        </p>
        <p>
          Do not upload content that you cannot legally use, confidential records that are not needed, malware, hateful or unlawful material, or personal information collected without an appropriate basis. QuizPH&apos;s software, brand and interface remain owned by QuizPH and its licensors.
        </p>
      </section>

      <section>
        <h2>6. Paid credits and future subscriptions</h2>
        <p>
          QuizPH may offer virtual credits for Premium Mode. Credits have no cash value outside QuizPH, cannot be withdrawn or transferred, and may be used only according to the current pricing shown in the app. Eligible teachers may receive free credits subject to verification and the stated monthly limit.
        </p>
        <p>
          Credit purchases are processed through PayMongo. QuizPH may record transaction status and refund information, but does not receive or store your card number or wallet PIN. Refunds are subject to applicable law, confirmed payment failures, duplicate charges and any written refund rules published at checkout. Your payment channel may also have its own terms.
        </p>
        <p>
          Individual and Institutional subscriptions are planned and are not yet available for purchase. When offered, “unlimited” Premium Mode will mean unlimited normal teaching and academic use. It does not include automated traffic, bots, simulated participants, reselling, shared access outside an authorized institution, or unusually high-volume use that may affect service reliability. QuizPH will first review and, where practical, contact an affected account before applying a reasonable safety restriction for confirmed abusive use.
        </p>
      </section>

      <section>
        <h2>7. Availability and changes</h2>
        <p>
          We may change, suspend or discontinue parts of QuizPH, including features, limits, fees and integrations. Where practical, we will provide notice of a material change before it takes effect. We may restrict access to protect users, investigate abuse or comply with law.
        </p>
        <p>
          QuizPH is provided with reasonable care but not guaranteed to be uninterrupted, error-free or suitable for every assessment. Keep an independent backup of important teaching materials and results.
        </p>
      </section>

      <section>
        <h2>8. Termination</h2>
        <p>
          You may stop using QuizPH and request account deletion. QuizPH may suspend or terminate accounts that violate these terms or create security, legal or operational risk. Provisions that naturally survive termination include ownership, payment disputes, record retention and legal limitations.
        </p>
      </section>

      <section>
        <h2>9. Liability and disputes</h2>
        <p>
          To the extent allowed by Philippine law, QuizPH is not responsible for indirect or consequential losses caused by an interruption, grading configuration, user error, inaccurate secure-mode event or third-party service failure. Nothing in these terms removes rights or remedies that cannot lawfully be excluded.
        </p>
        <p>
          Please contact QuizPH first through the signed-in <Link href="/report-bug">support area</Link> so a billing, privacy or service dispute can be reviewed. Privacy questions and data protection requests may be sent to <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`}>{PRIVACY_CONTACT_EMAIL}</a>. A dedicated business address must be confirmed before this draft is published.
        </p>
      </section>

      <section>
        <h2>10. Philippine law and updates</h2>
        <p>
          These terms are governed by the laws of the Republic of the Philippines, without limiting any mandatory consumer or privacy protection. We may revise these terms. Continued use after a material revision takes effect means the revised terms apply, subject to applicable notice and consent requirements.
        </p>
      </section>
    </LegalPage>
  );
}
