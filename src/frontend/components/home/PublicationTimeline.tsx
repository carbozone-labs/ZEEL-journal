import { Clock, FileSearch, CheckCircle2, Globe } from "lucide-react";
import { LiquidReveal } from "@frontend/components/ui/LiquidMotion";

const STEPS = [
  {
    step: "01",
    duration: "3–5 Days",
    title: "Submission to First Decision",
    description:
      "Initial editorial screening for scope, .doc/.docx formatting, and originality check.",
    icon: Clock,
  },
  {
    step: "02",
    duration: "7–15 Days",
    title: "Peer Review & Editorial Decision",
    description:
      "Double-blind peer review by subject-matter experts and editorial evaluation.",
    icon: FileSearch,
  },
  {
    step: "03",
    duration: "15–25 Days",
    title: "Submission to Final Acceptance",
    description:
      "Author revisions, galley proof verification, and formal acceptance notification.",
    icon: CheckCircle2,
  },
  {
    step: "04",
    duration: "2–5 Days",
    title: "Acceptance to Online Publication",
    description:
      "Final typesetting, online issue release, and publication E-certificate issuance.",
    icon: Globe,
  },
];

export function PublicationTimeline() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {STEPS.map((item, idx) => {
        const Icon = item.icon;
        return (
          <LiquidReveal key={item.step} delayMs={idx * 80}>
            <div className="liquid-glass-card rounded-2xl p-5 h-full flex flex-col justify-between">
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <span className="w-10 h-10 rounded-xl bg-navy/90 text-gold flex items-center justify-center shadow-sm">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="liquid-pill text-xs font-bold px-2.5 py-1 rounded-full bg-emeraldAction-50 text-emeraldAction-700 border border-emeraldAction-100">
                    {item.duration}
                  </span>
                </div>
                <p className="text-xs font-bold text-gold-700 uppercase tracking-wider">
                  Step {item.step}
                </p>
                <h3 className="text-lg font-serif font-bold text-navy mt-0.5">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          </LiquidReveal>
        );
      })}
    </div>
  );
}
