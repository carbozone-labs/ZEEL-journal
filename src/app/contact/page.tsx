import { PUBLISHERS } from "@backend/data/publishers";
import { Mail, MapPin, Phone, Clock } from "lucide-react";
import { getJournalConfig } from "@backend/data/journal-data";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";
import { ContactForm } from "@frontend/components/ui/ContactForm";
import { SocialLinks } from "@frontend/components/layout/SocialLinks";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const config = await getJournalConfig();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SectionHeading
        eyebrow="Get in Touch"
        title="Contact Editorial Office"
        subtitle="Reach out for manuscript status, special issue proposals, or editorial board applications."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <div className="liquid-glass-card rounded-2xl p-5 flex items-start gap-3.5">
            <MapPin className="w-5 h-5 text-gold shrink-0 mt-0.5 relative z-10" aria-hidden="true" />
            <div className="relative z-10">
              <h3 className="text-base font-serif font-bold text-navy">
                Editorial Office Address
              </h3>
              {PUBLISHERS.map((publisher) => (
                <p key={publisher.name} className="text-sm text-slate-600 mt-2 leading-relaxed">
                  <strong className="block text-navy">{publisher.name}</strong>
                  {publisher.address}
                </p>
              ))}
            </div>
          </div>

          <div className="liquid-glass-card rounded-2xl p-5 flex items-start gap-3.5">
            <Mail className="w-5 h-5 text-gold shrink-0 mt-0.5 relative z-10" aria-hidden="true" />
            <div className="relative z-10">
              <h3 className="text-base font-serif font-bold text-navy">
                Email Support
              </h3>
              <a
                href={`mailto:${config.contactEmail}`}
                className="text-sm text-emeraldAction font-semibold hover:underline mt-1 inline-block"
              >
                {config.contactEmail}
              </a>
            </div>
          </div>

          <div className="liquid-glass-card rounded-2xl p-5 flex items-start gap-3.5">
            <Phone className="w-5 h-5 text-gold shrink-0 mt-0.5 relative z-10" aria-hidden="true" />
            <div className="relative z-10">
              <h3 className="text-base font-serif font-bold text-navy">
                Phone / Editorial Desk
              </h3>
              <p className="text-sm text-slate-600 mt-1">{config.contactPhone}</p>
            </div>
          </div>

          <div className="liquid-glass-card rounded-2xl p-5 flex items-start gap-3.5">
            <Clock className="w-5 h-5 text-gold shrink-0 mt-0.5 relative z-10" aria-hidden="true" />
            <div className="relative z-10">
              <h3 className="text-base font-serif font-bold text-navy">
                Office Hours
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Monday – Saturday, 10:00 AM – 6:00 PM IST
              </p>
            </div>
          </div>

          <div className="liquid-glass-card rounded-2xl p-5">
            <div className="relative z-10 space-y-3">
              <h3 className="text-base font-serif font-bold text-navy">
                Follow &amp; Connect
              </h3>
              <SocialLinks variant="light" />
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 liquid-glass rounded-2xl p-6 sm:p-8">
          <h3 className="text-xl font-serif font-bold text-navy mb-2">
            Send an Inquiry
          </h3>
          <p className="text-sm text-slate-600 mb-6">
            All inquiries are logged directly with the Editorial Office.
          </p>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
