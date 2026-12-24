import type { Metadata } from "next";
import { ContactHero } from "../../src/components/contact/ContactHero";
import { ContactInfoCards } from "../../src/components/contact/ContactInfoCards";
import { ContactForm } from "../../src/components/contact/ContactForm";
import { ContactFaq } from "../../src/components/contact/ContactFaq";
import { LocationSection } from "../../src/components/contact/LocationSection";
import { SupportCta } from "../../src/components/contact/SupportCta";

/** FreshFly Contact Us — converted from stitch/freshfly_contact_us.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "FreshFly — Contact Us",
  description:
    "Questions about groceries, orders, or delivery? The FreshFly team is ready to help — send a message, browse FAQs, or find our Dhaka hub.",
};

export default function ContactPage() {
  return (
    <>
      <ContactHero />
      <ContactInfoCards />
      <ContactForm />
      <ContactFaq />
      <LocationSection />
      <SupportCta />
    </>
  );
}
