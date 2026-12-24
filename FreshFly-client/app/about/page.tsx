import type { Metadata } from "next";
import { AboutHero } from "../../src/components/about/AboutHero";
import { OurStory } from "../../src/components/about/OurStory";
import { MissionVision } from "../../src/components/about/MissionVision";
import { CoreValues } from "../../src/components/about/CoreValues";
import { GroceryJourney } from "../../src/components/about/GroceryJourney";
import { FreshFlyStatistics } from "../../src/components/about/FreshFlyStatistics";
import { WhyChooseFreshFly } from "../../src/components/about/WhyChooseFreshFly";
import { AboutCta } from "../../src/components/about/AboutCta";

/** FreshFly About Us — converted from stitch/freshfly_about_us.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "FreshFly — About Us",
  description:
    "FreshFly connects customers with fresh products, trusted grocery stores, and convenient doorstep delivery — bringing freshness closer to every home.",
};

export default function AboutPage() {
  return (
    <>
      <AboutHero />
      <OurStory />
      <MissionVision />
      <CoreValues />
      <GroceryJourney />
      <FreshFlyStatistics />
      <WhyChooseFreshFly />
      <AboutCta />
    </>
  );
}
