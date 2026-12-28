# Confirming a guest's phone number with a WhatsApp code

**Why:** stays the owner books for someone are matched to their account by phone number, but no account has one. So those stays never count towards a loyalty level. A typed number can't be trusted: someone could type another person's and take their discount.

**Agreed with the owner on 2026-12-28.** [Call] marks choices made while building.

## Approaches

| Approach | Trade-off | Result |
|---|---|---|
| Code by WhatsApp, straight from Meta | One Meta setup shared with the planned inbox, lowest price. Guests without WhatsApp can't use it | **[Owner] picked** |
| Code by SMS (MSG91) | Reaches every phone. Needs DLT registration | Dropped |
| Twilio Verify | Least to build, far higher price | Dropped |
| The owner confirms each number in the panel | Free, but a click for every guest | Dropped |

## What it does

- "My bookings" has an optional box for a phone number. Sign-up doesn't change.
- The guest gets a six-digit code on WhatsApp. It works for 10 minutes and five tries, and a newer code replaces it. Only a slow, salted hash is stored.
- Once confirmed, the number is saved on the account, and stays booked for it count from then on. `profiles.phone` only ever holds a confirmed number.
- One account per number, kept by a unique index. A number that's taken is refused only after the right code, so nobody can find out whose number has an account.
- Indian mobile numbers only. Stays are matched by the last ten digits, which isn't safe for other countries.
- A guest can change their number by confirming another. The old one stays until then.
- The box is hidden when codes can't be sent, or loyalty levels are off, unless there's already a number. [Call]

## Limits

One code a minute and five a day for each account, five a day for each number, 200 a day in all. A failed send counts too. They're kept in the database, so a restart doesn't clear them.

## Sending

- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_CODE_TEMPLATE` in `api/.env` turn on real sending. `WHATSAPP_CODE_LANGUAGE` is `en` unless set. With only some of them, the API doesn't start and says what's missing.
- **Practice mode** (`--practice`, which `npm run dev` uses) prints the code in the API's window. It's never on in production, and real settings win over it.
- With neither, codes are off and the box is hidden.
- Phone numbers, codes and tokens are never logged, apart from the practice code.

## Not included

SMS as a second way, foreign numbers, removing a number, logging in by phone, and showing stays the owner booked in "My bookings".
