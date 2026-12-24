import { Resend } from "resend";
const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
  from: process.env.RESEND_FROM_EMAIL,
  to: process.argv[2],
  subject: "BJDD test mail",
  html: "<p>Mail chal raha hai.</p>",
});
console.log(r.error ?? "Sent: " + r.data.id);
