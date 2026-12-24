"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { LiquidAccordion } from "@frontend/components/ui/LiquidMotion";

interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

interface FaqAccordionProps {
  faqs: FaqItem[];
}

export function FaqAccordion({ faqs }: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  const categories = Array.from(new Set(faqs.map((f) => f.category)));

  return (
    <div className="space-y-8">
      {categories.map((category) => {
        const items = faqs.filter((f) => f.category === category);
        return (
          <section key={category} className="space-y-3">
            <h3 className="text-lg font-serif font-bold text-navy border-b border-slate-200/80 pb-2">
              {category}
            </h3>
            <div className="space-y-2.5">
              {items.map((item) => {
                const isOpen = openId === item.id;
                const panelId = `faq-panel-${item.id}`;
                const buttonId = `faq-btn-${item.id}`;

                return (
                  <div
                    key={item.id}
                    className="liquid-glass-card rounded-2xl overflow-hidden"
                  >
                    <div className="relative z-10">
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenId(isOpen ? null : item.id)}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-white/40 transition-colors"
                      >
                        <span className="font-semibold text-sm sm:text-base text-navy">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-gold shrink-0 transition-transform duration-300 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      <LiquidAccordion
                        open={isOpen}
                        id={panelId}
                        role="region"
                        ariaLabelledBy={buttonId}
                      >
                        <div className="px-5 pb-4 pt-1 text-sm sm:text-base text-slate-700 leading-relaxed border-t border-slate-200/60">
                          {item.answer}
                        </div>
                      </LiquidAccordion>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
