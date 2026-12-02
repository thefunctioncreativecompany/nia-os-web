import { redirect } from "next/navigation";

// Today (follow-ups, replies, deadlines) opens in step P2; until then PR opens on Contacts.
export default function Page() {
  redirect("/pr/contacts");
}
