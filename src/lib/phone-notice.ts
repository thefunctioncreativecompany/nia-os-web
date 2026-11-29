// The phone notice (src/components/nia/phone-notice.tsx) remembers on each phone that someone
// chose to continue, like the theme choice in theme.ts.
export const PHONE_NOTICE_KEY = "nia-phone-notice-seen";

/** Runs in <head> before anything draws: marks the page if this phone already continued. */
export const PHONE_NOTICE_SCRIPT = `try{if(localStorage.getItem("${PHONE_NOTICE_KEY}"))document.documentElement.dataset.phoneOk=""}catch(e){}`;
