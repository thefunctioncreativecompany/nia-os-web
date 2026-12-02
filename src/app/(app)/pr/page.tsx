import { redirect } from "next/navigation";

// Today (follow-ups, replies, deadlines) opens in step P2; until then PR opens on Media.
export default function Page() {
  redirect("/pr/media");
}
