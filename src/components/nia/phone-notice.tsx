"use client";

import { Button } from "@/components/ui/button";
import { PlainScreen, plainActionClass } from "@/components/nia/plain-screen";
import { PHONE_NOTICE_KEY } from "@/lib/phone-notice";

// Phones get a one-time note that Nia works best on a computer (Ika, 2026-11-29), then are let in.
// Phones only: it's hidden from tablet width up (`md`). It's drawn with the page and hidden by
// PHONE_NOTICE_SCRIPT (root layout <head>) once someone has continued on this phone, so it never
// flashes. Sign-in, share links and onboarding don't show it: it lives in the (app) layout.

export function PhoneNotice() {
  function carryOn() {
    try {
      localStorage.setItem(PHONE_NOTICE_KEY, "1");
    } catch {}
    document.documentElement.dataset.phoneOk = "";
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nia works best on a computer"
      className="fixed inset-0 z-50 flex flex-col overscroll-none bg-background md:hidden in-data-phone-ok:hidden"
    >
      <PlainScreen
        message="Nia OS works best on a computer for now. Open app.niatechnologies.co on a laptop or desktop."
        action={
          <Button type="button" variant="link" size="sm" className={plainActionClass} onClick={carryOn}>
            Continue anyway
          </Button>
        }
      />
    </div>
  );
}
