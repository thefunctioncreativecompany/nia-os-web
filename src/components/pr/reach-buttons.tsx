"use client";

import { Mail, MessageCircle, Phone } from "lucide-react";

import { cn } from "@/lib/utils";

// Email, Call and Text for a contact, the Cast & crew directory's buttons (Ika, 2026-12-02): each
// shows only when the contact has that address, and opens the mail app, the phone or Messages.
// Clicks stop here, so pressing one in a list row doesn't also open the contact.

const digits = (phone: string) => phone.replace(/[^\d+]/g, "");

export function ReachButtons({ name, email, phone, className }: { name: string; email: string | null; phone: string | null; className?: string }) {
  if (!email && !phone) return null;
  const link = "flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors duration-fast hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <span className={cn("flex items-center gap-0.5", className)} onClick={stop} onKeyDown={stop}>
      {email && (
        <a href={`mailto:${email}`} aria-label={`Email ${name}`} title={email} className={link}>
          <Mail aria-hidden className="size-4" />
        </a>
      )}
      {phone && (
        <>
          <a href={`tel:${digits(phone)}`} aria-label={`Call ${name}`} title={phone} className={link}>
            <Phone aria-hidden className="size-4" />
          </a>
          <a href={`sms:${digits(phone)}`} aria-label={`Text ${name}`} title={phone} className={link}>
            <MessageCircle aria-hidden className="size-4" />
          </a>
        </>
      )}
    </span>
  );
}
