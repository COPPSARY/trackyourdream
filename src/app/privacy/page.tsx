import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="December 3, 2026">
      <p>trackyourdream is a to-do app with a calendar, notes and an AI assistant called Hiro. This page explains what data the app uses and where it goes.</p>

      <h2>What we use</h2>
      <ul>
        <li><b>Account:</b> when you sign in with Google, we receive your name, email address and profile picture. Our authentication provider, Supabase, stores them.</li>
        <li><b>To-dos, notes, chat and settings:</b> these are saved in your browser on your device. They stay there after you sign out until you clear your browser&apos;s site data.</li>
        <li><b>Google Calendar and Google Tasks:</b> with your permission, we read your calendar list, events and tasks to show them, and create, change or delete events and tasks when you ask. We do not keep a copy of them in our database.</li>
        <li><b>Google access tokens:</b> kept encrypted in a cookie in your browser (for up to 180 days) so the calendar keeps working. Signing out removes it.</li>
      </ul>

      <h2>AI features</h2>
      <p>When you use Hiro, the text needed for your request is sent to Google&apos;s Gemini API. This can include your message, recent chat messages, your open to-dos and project names, notes you ask Hiro to read, images and files you attach, and your Hiro settings. Titles of to-dos added through chat are also sent for spelling correction. Google handles this data under the <a href="https://ai.google.dev/gemini-api/terms">Gemini API terms</a>, which may allow Google to use it to improve its products. Do not send sensitive information to Hiro.</p>
      <p>When you ask Hiro something about your schedule, the titles, times and calendar names of your Google Calendar events and Google Tasks (from the past week to about six weeks ahead) are sent to the Gemini API to answer you. Files you save with a note are kept in your browser and in a private folder for your account in Supabase Storage, until you delete the note. Large PDFs are also copied to Google&apos;s Gemini file service while Hiro reads them, then deleted.</p>

      <h2>Google user data</h2>
      <p>Our use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. We use it only to provide the calendar and task features you see. We do not sell it, use it for advertising, or use it to train AI models, and no person reads it unless you ask us to for support, or the law or security requires it.</p>

      <h2>Sharing</h2>
      <p>We do not sell your data. It is processed only by the services that run the app: Supabase (sign-in and database), Vercel (hosting, including standard server logs) and Google (sign-in, Calendar, Tasks and Gemini).</p>

      <h2>Your choices</h2>
      <ul>
        <li>Remove the app&apos;s access to your Google account at any time at <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</li>
        <li>Delete your to-dos, notes and chat by clearing this site&apos;s data in your browser.</li>
        <li>Ask us to delete your account.</li>
      </ul>

      <h2>Changes and contact</h2>
      <p>If this policy changes, we will update this page. For questions or deletion requests, contact us through <Contact />. Do not post personal information in a public issue.</p>
    </LegalPage>
  );
}
