"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Sprout } from "lucide-react";
import styles from "./Footer.module.css";

const currentYear = new Date().getFullYear();

const shopLinks = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/#categories", label: "Categories" },
];

const supportLinks = [
  { href: "/support", label: "Help Center" },
  { href: "/contact#faq", label: "FAQs" },
  { href: "/about", label: "Delivery Information" },
  { href: "/support", label: "Returns & Refunds" },
  { href: "/contact", label: "Contact Support" },
];

const accountLinks = [
  { href: "/profile", label: "My Account" },
  { href: "/orders", label: "My Orders" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/cart", label: "Shopping Cart" },
];

type SocialIconName = "facebook" | "instagram" | "youtube" | "linkedin";

const socialLinks: { href: string; label: string; icon: SocialIconName }[] = [
  { href: "#facebook", label: "FreshFly on Facebook", icon: "facebook" },
  { href: "#instagram", label: "FreshFly on Instagram", icon: "instagram" },
  { href: "#youtube", label: "FreshFly on YouTube", icon: "youtube" },
  { href: "#linkedin", label: "FreshFly on LinkedIn", icon: "linkedin" },
];

function SocialIcon({ name }: { name: SocialIconName }) {
  const iconProps = {
    width: 15,
    height: 15,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "facebook":
      return <svg {...iconProps}><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>;
    case "instagram":
      return (
        <svg {...iconProps}>
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...iconProps}>
          <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
          <path d="m10 15 5-3-5-3v6Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...iconProps}>
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect width="4" height="12" x="2" y="9" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
  }
}

function FooterLinkList({
  links,
  featured = false,
}: {
  links: { href: string; label: string }[];
  featured?: boolean;
}) {
  return (
    <ul className={styles.linkList}>
      {links.map(({ href, label }) => (
        <li key={label}>
          <Link href={href} className={featured ? styles.shopLink : styles.navLink}>
            <span>{label}</span>
            <ArrowRight
              className={styles.linkArrow}
              size={featured ? 14 : 12}
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Footer() {
  const pathname = usePathname();

  // The Store Manager and Admin segments have their own full app shells.
  if (pathname.startsWith("/store-manager") || pathname.startsWith("/admin")) return null;

  return (
    <footer className={styles.footer} aria-label="Site footer">
      <div className={styles.backdrop} aria-hidden="true" />
      <div className={styles.scrim} aria-hidden="true" />

      <div className={styles.container}>
        <div className={styles.mainGrid}>
          <div className={styles.brandColumn}>
            <div>
              <Link href="/" className={styles.brandLink} aria-label="FreshFly Home">
                <span className={styles.brandLogoWrap}>
                  <Image
                    src="/images/freshfly-logo-transparent-78f67c.png"
                    alt=""
                    width={38}
                    height={38}
                    className={styles.brandLogo}
                  />
                </span>
                <span className={styles.brandName}>FreshFly</span>
              </Link>
              <p className={styles.brandDescription}>
                Fresh groceries, thoughtfully delivered to your doorstep.
              </p>
            </div>

            <nav className={styles.socials} aria-label="Social media">
              {socialLinks.map(({ href, label, icon }) => (
                <a key={label} href={href} className={styles.socialLink} aria-label={label}>
                  <SocialIcon name={icon} />
                </a>
              ))}
            </nav>
          </div>

          <nav aria-label="Shop Navigation">
            <h2 className={styles.columnTitle}>Shop</h2>
            <FooterLinkList links={shopLinks} featured />
          </nav>

          <nav aria-label="Customer Support">
            <h2 className={styles.columnTitle}>Customer Support</h2>
            <FooterLinkList links={supportLinks} />
          </nav>

          <nav aria-label="Account">
            <h2 className={styles.columnTitle}>Account</h2>
            <FooterLinkList links={accountLinks} />
          </nav>
        </div>

        <div className={styles.bottomBar}>
          <div className={styles.bottomLeft}>
            <span>© {currentYear} FreshFly. All rights reserved.</span>
            <span className={styles.madeIn}>
              <Sprout size={13} strokeWidth={2} aria-hidden="true" />
              Made with care in Bangladesh.
            </span>
          </div>

          <nav className={styles.bottomLinks} aria-label="Legal">
            <a href="#privacy" className={styles.legalLink}>Privacy Policy</a>
            <a href="#terms" className={styles.legalLink}>Terms &amp; Conditions</a>
            <a href="#cookies" className={styles.legalLink}>Cookie Policy</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
