"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import { LiquidReveal } from "@frontend/components/ui/LiquidMotion";

interface SubjectAreaItem {
  id: string;
  name: string;
  code: string;
  description: string;
}

interface SubjectAreasGridProps {
  areas: SubjectAreaItem[];
}

export function SubjectAreasGrid({ areas }: SubjectAreasGridProps) {
  const [expanded, setExpanded] = useState(false);
  const visibleAreas = expanded ? areas : areas.slice(0, 6);

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleAreas.map((area, idx) => (
          <LiquidReveal key={area.id} delayMs={(idx % 6) * 60}>
            <div className="liquid-glass-card rounded-2xl p-5 h-full">
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="liquid-pill inline-flex items-center gap-1.5 text-xs font-bold text-gold-700 bg-gold-50/90 px-2.5 py-0.5 rounded-full border border-gold-100">
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    {area.code}
                  </span>
                </div>
                <h3 className="text-base font-serif font-bold text-navy">
                  {area.name}
                </h3>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                  {area.description}
                </p>
              </div>
            </div>
          </LiquidReveal>
        ))}
      </div>

      {areas.length > 6 && (
        <div className="mt-7 text-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="liquid-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-navy text-white text-sm font-semibold hover:bg-navy-600"
          >
            <span>
              {expanded
                ? "Show Fewer Subject Areas"
                : `View More (${areas.length - 6} More Subject Areas)`}
            </span>
            {expanded ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
