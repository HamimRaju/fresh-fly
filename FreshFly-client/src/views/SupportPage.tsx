"use client";

import { useMemo, useState } from "react";
import { CustomerShell } from "../components/customer/CustomerSidebar";
import { SupportHero } from "../components/support/SupportHero";
import { SupportTopics } from "../components/support/SupportTopics";
import { SupportFaqs } from "../components/support/SupportFaqs";
import { SupportForm } from "../components/support/SupportForm";
import { SupportSidebar } from "../components/support/SupportSidebar";
import { useSession } from "../lib/auth-client";
import {
  FAQS, SAMPLE_TICKETS, type SupportCategory, type SupportTicket,
} from "../lib/support-data";

/**
 * Help & Support Center — converted from
 * stitch/freshfly_customer_support_help_center.html, composed inside the
 * existing customer account shell (CustomerSidebar) like Dashboard/Orders.
 * Search + topic selection both filter the FAQ list; the form pre-selects
 * the chosen category and prepends the new ticket to “My Support Requests”.
 */
export function SupportPage() {
  const { data: session } = useSession();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SupportCategory>("Orders & Delivery");
  const [categoryFilter, setCategoryFilter] = useState<SupportCategory | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>(SAMPLE_TICKETS);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Topic cards map onto the FAQ group labels used in the Stitch answers.
    const allowed: Record<string, string[]> = {
      "Products & Availability": ["Products & Availability", "Products & Shopping"],
      "Account & Security": ["Account & Security", "Account"],
    };
    const allowedCategories = categoryFilter ? (allowed[categoryFilter] ?? [categoryFilter]) : null;
    return FAQS.filter((f) => {
      if (allowedCategories && !allowedCategories.includes(f.category)) return false;
      if (q && !`${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, categoryFilter]);

  function selectCategory(next: SupportCategory, question?: string) {
    setCategory(next);
    setCategoryFilter(next);
    if (question) setQuery(question.replace(/^(How|Why|What|Which|Can|Ask about a?\s*)/i, "").trim());
    document.getElementById("support-faqs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function clearFilters() {
    setQuery("");
    setCategoryFilter(null);
  }

  return (
    <CustomerShell>
      <div className="flex flex-col gap-10">
        <SupportHero query={query} onQueryChange={setQuery} onSelectCategory={(c) => selectCategory(c)} />

        <SupportTopics onSelect={selectCategory} />

        <SupportFaqs faqs={filteredFaqs} totalCount={FAQS.length} onClearFilters={clearFilters} />

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <SupportForm
            category={category}
            onCategoryChange={(c) => { setCategory(c); setCategoryFilter(c); }}
            defaultEmail={session?.user?.email}
            onSubmitted={(ticket) => setTickets((prev) => [ticket, ...prev])}
          />
          <SupportSidebar tickets={tickets} />
        </div>
      </div>
    </CustomerShell>
  );
}
