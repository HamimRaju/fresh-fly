import { Hero } from "../src/components/home/Hero";
import { CategoryMarquee } from "../src/components/home/CategoryMarquee";
import { FlashSale } from "../src/components/home/FlashSale";
import { FreshPicks } from "../src/components/home/FreshPicks";
import { PromoBanner } from "../src/components/home/PromoBanner";
import { WhyFreshFly } from "../src/components/home/WhyFreshFly";
import { Journey } from "../src/components/home/Journey";
import { Testimonials } from "../src/components/home/Testimonials";
import { Newsletter } from "../src/components/home/Newsletter";
import { PromotionalCampaignPopup } from "../src/components/home/promo/PromotionalCampaignPopup";

/** FreshFly homepage — assembled from the converted Stitch sections (src/components/home/). */
export default function Page() {
  return (
    <>
      <Hero />
      <CategoryMarquee />
      <FlashSale />
      <FreshPicks />
      <PromoBanner />
      <WhyFreshFly />
      <Journey />
      <Testimonials />
      <Newsletter />
      <PromotionalCampaignPopup />
    </>
  );
}
