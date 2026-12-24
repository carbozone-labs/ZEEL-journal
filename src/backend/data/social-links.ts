/** Official social / messaging links of the journal (footer + contact page). */
export interface SocialLink {
  key: "facebook" | "instagram" | "whatsapp-channel" | "whatsapp-group";
  label: string;
  href: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  {
    key: "facebook",
    label: "Facebook",
    href: "https://www.facebook.com/profile.php?id=61581012112879",
  },
  {
    key: "instagram",
    label: "Instagram",
    href: "https://www.instagram.com/bjdd_journal/",
  },
  {
    key: "whatsapp-channel",
    label: "WhatsApp Channel",
    href: "https://whatsapp.com/channel/0029Vb6IASSDZ4LZurhPte04",
  },
  {
    key: "whatsapp-group",
    label: "WhatsApp Group",
    href: "https://chat.whatsapp.com/KBeW5fB7m8mIEgt23aCNb9",
  },
];
