import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="December 3, 2026">
      <p>trackyourdream is a to-do app with a calendar, notes and an AI assistant called Hiro. This page explains what data the app uses and where it goes.</p>

      <h2>Google user data</h2>
      <p>When you sign in with Google, we receive your <b>name, email address and profile picture</b>. We do not ask for access to your Gmail, Calendar, Drive, Tasks or contacts.</p>
      <ul>
        <li><b>How we use it:</b> only to create your account, sign you in and show who is signed in.</li>
        <li><b>Where it is stored:</b> with our authentication provider, Supabase, and in sign-in cookies in your browser.</li>
        <li><b>Sharing:</b> we do not sell it, use it for advertising, use it to train AI models or send it to our AI features.</li>
        <li><b>Deletion:</b> ask us to delete your account and this information is removed.</li>
      </ul>
      <p>Our use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>

      <h2>Content you create</h2>
      <ul>
        <li><b>To-dos, projects, notes, recent chat and settings</b> are saved to your account in our Supabase database, so they follow you between devices. Each account can reach only its own. A copy is kept in your browser so the app opens quickly and works through a dropped connection; it stays after you sign out until you clear your browser&apos;s site data or another account signs in.</li>
        <li><b>Files and images you save with a note</b> are kept in your browser and in a private folder for your account in Supabase Storage, until you delete the note.</li>
      </ul>

      <h2>Analytics</h2>
      <p>We use Vercel Web Analytics to count visits and page views. It records things such as the page address, referring site, country, browser and device type, without using cookies. We do not send it your to-dos, notes, chat or Google account details.</p>

      <h2>AI features</h2>
      <p>When you use Hiro, what is needed for your request is sent to Google&apos;s Gemini API. This can include your message, recent chat messages, your open to-dos and project names, notes you ask Hiro to read, images and files you attach, and your Hiro settings. Titles of to-dos added through chat are also sent for spelling correction. Large PDFs are copied to Gemini&apos;s file service while Hiro reads them, then deleted. Google handles this data under the <a href="https://ai.google.dev/gemini-api/terms">Gemini API terms</a>, which may allow Google to use it to improve its products. Do not send sensitive information to Hiro.</p>

      <h2>Sharing</h2>
      <p>We do not sell your data. It is processed only by the services that run the app: Supabase (sign-in, database and file storage), Vercel (hosting, including standard server logs) and Google (sign-in and Gemini).</p>

      <h2>Security and retention</h2>
      <p>Data travels over encrypted connections (HTTPS). Stored files are private, and each account can reach only its own folder. We keep account information until you ask us to delete your account.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Remove the app&apos;s access to your Google account at any time at <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</li>
        <li>Delete a note to delete its saved files.</li>
        <li>Delete to-dos and notes, or clear the chat, in the app. Clearing this site&apos;s data removes only the copy in your browser.</li>
        <li>Ask us to delete your account and everything saved with it.</li>
      </ul>

      <h2>Changes and contact</h2>
      <p>If this policy changes, we will update this page. For questions or deletion requests, contact us through <Contact />. Do not post personal information in a public issue.</p>
    </LegalPage>
  );
}
