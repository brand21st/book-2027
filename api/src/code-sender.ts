/** Gets a code to a phone, or throws. The error never holds the number, the code or a password. */
export type SendCode = (phone: string, code: string) => Promise<void>;

const META = "https://graph.facebook.com/v25.0";
const NEEDED = ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_CODE_TEMPLATE"];

/** WhatsApp when it's set up, or the API's own window in practice mode. Undefined when codes can't be sent. */
export function codeSender(env: Record<string, string | undefined>, practice: boolean, ask: typeof fetch = fetch): SendCode | undefined {
  const missing = NEEDED.filter((name) => !env[name]);
  if (!missing.length) return whatsapp(env, ask);
  if (missing.length < NEEDED.length) throw new Error(`WhatsApp codes are only half set up. Add ${missing.join(", ")}. See api/.env.example.`);
  return practice ? async (phone, code) => console.log(`Practice mode: the code for the number ending ${phone.slice(-2)} is ${code}`) : undefined;
}

/** Meta's authentication template with a "Copy code" button. It wants the code twice: once for the text, once for the button. */
const whatsapp = (env: Record<string, string | undefined>, ask: typeof fetch): SendCode => async (phone, code) => {
  const text = [{ type: "text", text: code }];
  const res = await ask(`${META}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual", to: phone.slice(1), type: "template",
      template: {
        name: env.WHATSAPP_CODE_TEMPLATE, language: { code: env.WHATSAPP_CODE_LANGUAGE || "en" },
        components: [{ type: "body", parameters: text }, { type: "button", sub_type: "url", index: "0", parameters: text }],
      },
    }),
  });
  if (res.ok) return;
  // Meta's own message can repeat the number, so only its error number is kept.
  const reason = ((await res.json().catch(() => null)) as { error?: { code?: unknown } } | null)?.error?.code;
  throw new Error(`WhatsApp refused it: status ${res.status}, Meta error ${Number(reason) || "unknown"}`);
};
