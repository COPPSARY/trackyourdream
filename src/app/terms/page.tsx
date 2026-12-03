import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <LegalPage title="Terms of Service" updated="December 3, 2026">
      <p>By using trackyourdream you agree to these terms.</p>

      <h2>The service</h2>
      <p>trackyourdream is an early-stage to-do app with a calendar, notes and an AI assistant. Features may change, break or be removed, and the service may stop at any time.</p>

      <h2>Your account and content</h2>
      <p>You sign in with Google and are responsible for activity on your account. Your content stays yours. To-dos and notes are saved to your account, but keep your own copy of anything important.</p>

      <h2>AI assistant</h2>
      <p>Hiro can make mistakes, including wrong dates or changes you did not mean. Check anything that matters.</p>

      <h2>Acceptable use</h2>
      <p>Do not break the law, abuse or overload the service, try to access other people&apos;s data, or upload content you have no right to use.</p>

      <h2>No warranty</h2>
      <p>The service is provided &quot;as is&quot;, without warranties. To the extent the law allows, we are not liable for lost data, missed deadlines or other damages from using it.</p>

      <h2>Ending use</h2>
      <p>You can stop at any time and remove the app&apos;s access from your Google account. We may suspend accounts that break these terms.</p>

      <h2>Contact</h2>
      <p>Questions: contact us through <Contact />.</p>
    </LegalPage>
  );
}
