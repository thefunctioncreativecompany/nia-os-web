import { redirect } from "next/navigation";

// The year-ahead view opens in step P3; until then Intelligence opens on its events.
export default function Page() {
  redirect("/pr/intelligence/events");
}
