// "Get started with AI on Nia" (Ika, 2026-12-15): the one-page setup guide for connecting a
// workspace's own AI account and trying it on a project. One source for the help page
// (/help/ai) and its PDF download (guide-pdf.ts), so the two never drift apart.

export type GuideLink = { label: string; href: string };

export type GuideBlock =
  | { kind: "text"; text: string }
  | { kind: "steps"; items: string[] }
  | { kind: "points"; items: { label: string; text: string }[] }
  | { kind: "table"; header: string[]; rows: { cells: string[]; link?: GuideLink }[] }
  | { kind: "sample"; title: string; text: string };

export type GuideSection = { id: string; title: string; blocks: GuideBlock[] };

export const AI_GUIDE = {
  title: "Get started with AI on Nia",
  lead: "Nia's AI runs on your own AI account, so you pay your AI provider directly and only for what you use. Setup takes about five minutes.",
  file: "get-started-with-ai-on-nia.pdf",
  sections: [
    {
      id: "what-you-need",
      title: "What you need",
      blocks: [
        {
          kind: "points",
          items: [
            { label: "An API key", text: "from Claude, OpenAI or Gemini. Pick one." },
            { label: "Credit on that account", text: "Claude and OpenAI ask you to add a few dollars first. Gemini has a free tier." },
            { label: "To own your Nia workspace", text: "Everyone in the workspace then uses the account you connect." },
          ],
        },
        { kind: "text", text: "A Claude Pro or Max plan, a ChatGPT plan or a Google AI Pro plan isn't an API key and can't be connected." },
      ],
    },
    {
      id: "get-a-key",
      title: "Step 1: Get an API key",
      blocks: [
        {
          kind: "table",
          header: ["Provider", "Where", "What to do"],
          rows: [
            { cells: ["Claude", "Claude Console", "Open Billing and add credit. Then go to API keys, choose Create key, name it Nia and copy it."], link: { label: "Claude Console", href: "https://console.anthropic.com/settings/keys" } },
            { cells: ["OpenAI", "OpenAI platform", "Add credit under Billing. Then choose Create new secret key, name it Nia and copy it."], link: { label: "OpenAI platform", href: "https://platform.openai.com/api-keys" } },
            {
              cells: ["Gemini", "Google AI Studio", "Choose Create API key and copy it. The free tier needs no card but has daily limits, and Google may use what you send to improve its products. Turn on billing for client work."],
              link: { label: "Google AI Studio", href: "https://aistudio.google.com/app/apikey" },
            },
          ],
        },
        { kind: "text", text: "A key is shown once. Keep it private: don't email it, post it or paste it into a chat." },
      ],
    },
    {
      id: "connect",
      title: "Step 2: Connect it to Nia",
      blocks: [
        {
          kind: "steps",
          items: [
            "In Nia, open your profile picture, then Settings, then Integrations.",
            "Under AI account, pick Claude, OpenAI or Gemini.",
            "Paste your key and choose Test and connect. Nia checks the key with your provider before saving it.",
            "Once it's connected, choose another model if you like. The one Nia picks is a good everyday choice.",
          ],
        },
        { kind: "text", text: "If Nia says the key wasn't accepted, copy it again in full. You can change the key or disconnect it at any time." },
      ],
    },
    {
      id: "try-it",
      title: "Step 3: Try it on a project",
      blocks: [
        { kind: "text", text: "Nia reads your meeting notes and suggests what to add to the project: actions, milestones, people and dates." },
        {
          kind: "steps",
          items: [
            "Open a project. On Overview, go to Meetings and choose Add meeting.",
            "Add your notes, or a summary of the call. Notes from a recording app work too.",
            "Open the meeting, go to Changes and choose Suggest changes.",
            "Untick anything you don't want, then choose Apply.",
          ],
        },
        { kind: "text", text: "Nothing changes in your project until you choose Apply." },
      ],
    },
    {
      id: "samples",
      title: "Sample notes to start with",
      blocks: [
        { kind: "text", text: "Paste one of these as a meeting's notes, then choose Suggest changes. Change the names and dates to your own. Nia does best with who does what, and by when." },
        {
          kind: "sample",
          title: "A short film, pre-production",
          text: "Production meeting, Monday. Thandi (producer), Sipho (director), Lerato (DP).\nWe're shooting over two days, 14 and 15 March, at the warehouse in Newtown.\nLerato books the camera package and the generator by Friday.\nSipho sends the final shot list by 7 March.\nWe still need a gaffer. Thandi will ask Kabelo.\nClient review of the edit is on 2 April.",
        },
        {
          kind: "sample",
          title: "A brand campaign shoot",
          text: "Kick-off call with the client, Ayanda from Lumi Skincare.\nThree hero stills and two 15-second videos for Instagram.\nShoot day is 20 February. Delivery is due 6 March.\nNaledi styles. Zinhle does hair and make-up.\nI'll send the moodboard to Ayanda by Wednesday. The location recce is on Friday.",
        },
        {
          kind: "sample",
          title: "A YouTube series",
          text: "Planning chat for episodes 4 to 6.\nWe film on the 9th and edit the same week. Each episode goes live on a Thursday, starting on the 19th.\nMpho edits. Kgosi does thumbnails, due the day before each episode goes live.\nBook the studio for the 9th and confirm the guest by next Tuesday.",
        },
        { kind: "text", text: "To tidy rough notes or a voice-note transcript first, paste this into Claude, ChatGPT or Gemini with your notes:" },
        {
          kind: "sample",
          title: "Turn messy notes into Nia-ready ones",
          text: "Rewrite these meeting notes for my production team. Keep only what was decided.\nUnder each point, list who does what and by when, with real dates.\nList anyone new joining the crew, with their role.\nDon't add anything that isn't in the notes.\n\n[paste your notes here]",
        },
      ],
    },
    {
      id: "good-to-know",
      title: "Good to know",
      blocks: [
        {
          kind: "points",
          items: [
            { label: "Cost", text: "Each suggestion is one request to your AI account. Reading a page of notes usually costs a few cents. Your provider bills you, not Nia." },
            { label: "Your key stays private", text: "Nia stores it encrypted and only uses it for your workspace. Your team sees which account is connected, never the key." },
            { label: "If something goes wrong", text: "Nia tells you when the key stops working or the account runs out of credit. Fix it with your provider, or connect a new key in Settings > Integrations." },
          ],
        },
      ],
    },
  ] satisfies GuideSection[],
};
