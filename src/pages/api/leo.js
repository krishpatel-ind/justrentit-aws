import dbConnect from "../../utils/db";
import Property from "../../models/Property";

// API route for "Leo" - the JustRentIt voice assistant.
// Free: no external AI API. Uses real database lookups and the project's
// actual Help Center content for accurate, grounded answers, plus a
// synonym-aware keyword matcher as a fallback.

const SERVICE_FEE_RATE = 0.08; // matches the real fee applied at checkout

// Pulled directly from src/pages/help-center.js so Leo's answers match
// what's actually shown on the Help Center page.
const FAQS = [
    {
        keywords: ["create account", "sign up", "signup", "register", "new account", "how do i create an account"],
        answer:
            "To create an account, click Sign Up in the top right corner. Register with your email and a password, then complete your profile to start renting or listing properties.",
    },
    {
        keywords: ["free", "is it free", "cost to use", "does it cost"],
        answer:
            "Browsing properties is completely free for renters. Landlords can list their first property for free too, with premium options for multiple listings or featured placement.",
    },
    {
        keywords: ["how do i rent", "how to book", "book a property", "renting", "how do i book"],
        answer:
            "Find a property you like, select your dates, and click Book Now. You'll be guided through payment, and your booking is confirmed once the landlord accepts it.",
    },
    {
        keywords: ["payment method", "how do i pay", "accepted payments", "razorpay", "upi", "card", "netbanking"],
        answer:
            "We accept all major credit and debit cards, UPI, and net banking, processed securely through our payment partner.",
    },
    {
        keywords: ["cancellation", "cancel", "refund policy", "refund"],
        answer:
            "Our cancellation policy: more than 30 days before check-in gets a full refund, 7 to 30 days gets 70 percent, 3 to 7 days gets 50 percent, and less than 3 days before check-in isn't refundable.",
    },
    {
        keywords: ["verify", "verification", "how does justrentit verify", "trust", "id proof", "government id"],
        answer:
            "We verify users through email and phone OTPs. Landlords must submit a government ID and property ownership proof to get verified.",
    },
    {
        keywords: ["issue with a property", "problem", "dispute", "complaint", "support team", "24/7"],
        answer:
            "If you have an issue, contact our support team or open a ticket in the Resolution Center. We offer support to help resolve disputes and keep things safe.",
    },
    {
        keywords: ["list", "listing", "add property", "landlord", "become a landlord", "post property", "list my hotel", "list my property"],
        answer:
            "To list a property, sign up as a landlord, or switch your account type, then go to Add Property and fill in your details, photos, and pricing. You may also need to verify your location for a verified badge.",
    },
    {
        keywords: ["deposit", "security deposit"],
        answer:
            "For long-term rentals, a security deposit is collected along with the first month's rent at booking.",
    },
    {
        keywords: ["otp", "verification code", "code not received", "email code"],
        answer:
            "Your OTP is sent to your email during signup or password reset. If you don't see it, please check your Spam folder.",
    },
];

// ---- Real, DB-backed answer: property availability by city ----
async function tryAvailabilityAnswer(text) {
    const match = text.match(/(?:available|availability|rooms?|properties?).*?\bin\s+([a-zA-Z\s]+?)(?:\?|$)/i);
    if (!match) return null;

    const city = match[1].trim();
    if (!city || city.length < 2) return null;

    try {
        await dbConnect();
        const count = await Property.countDocuments({
            status: "available",
            city: { $regex: city, $options: "i" },
        });

        if (count === 0) {
            return `I couldn't find any available properties in ${city} right now. Try browsing the Properties page for nearby options.`;
        }
        return `Yes, there ${count === 1 ? "is" : "are"} ${count} available propert${count === 1 ? "y" : "ies"} in ${city} right now. Want me to open the Properties page filtered for you?`;
    } catch (err) {
        console.error("Leo availability lookup failed:", err);
        return null;
    }
}

// ---- Real, calculated answer: service fee / tax on an amount ----
function tryTaxAnswer(text) {
    const lower = text.toLowerCase();
    const mentionsFeeOrTax = /(service tax|service fee|platform fee|\btax\b)/i.test(lower);
    if (!mentionsFeeOrTax) return null;

    const numberMatch = lower.match(/(\d[\d,]*)/);
    if (numberMatch) {
        const amount = parseInt(numberMatch[1].replace(/,/g, ""), 10);
        if (!isNaN(amount) && amount > 0) {
            const fee = Math.round(amount * SERVICE_FEE_RATE);
            const total = amount + fee;
            return `On a rent of ${amount}, the service fee is 8 percent, which comes to ${fee}. So your total would be ${total}.`;
        }
    }

    return "The platform charges an 8 percent service fee on the rent amount for renters. Tell me the rent amount and I can calculate the exact fee.";
}

function findFAQMatch(text) {
    const lower = text.toLowerCase();
    let bestMatch = null;
    let bestScore = 0;

    for (const faq of FAQS) {
        let score = 0;
        for (const keyword of faq.keywords) {
            if (lower.includes(keyword)) score += keyword.split(" ").length;
        }
        if (score > bestScore) {
            bestScore = score;
            bestMatch = faq;
        }
    }

    return bestMatch?.answer || null;
}

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "messages array is required" });
    }

    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMessage) {
        return res.status(400).json({ error: "No user message found" });
    }

    const text = lastUserMessage.content;

    // Security guard: only trigger on explicit credential words, never on
    // numbers alone (numbers are needed for legitimate rent/tax questions).
    const sensitivePattern = /\b(password|passcode|otp\s*(code|is)?|card number|cvv|pin\s*code)\b/i;
    if (sensitivePattern.test(text)) {
        return res.status(200).json({
            reply:
                "For your security, I can't help with passwords, OTP codes, or card details here. You can reset your password from the Login page if needed.",
        });
    }

    let reply =
        (await tryAvailabilityAnswer(text)) ||
        tryTaxAnswer(text) ||
        findFAQMatch(text);

    if (!reply) {
        const greetings = ["hi", "hello", "hey", "hii", "hlo"];
        const lower = text.toLowerCase().trim();
        if (greetings.some((g) => lower === g || lower.startsWith(g + " "))) {
            reply = "Hey, I'm Leo. Ask me to open a page, check availability in a city, calculate a fee, or ask about renting, listing, or payments.";
        } else if (/what can you do|help me|your feature|capabilities/i.test(lower)) {
            reply = "I can open any page for you by voice, check property availability by city, calculate the service fee on a rent amount, answer questions about renting, listing, payments, cancellations, and verification, and sign you out with a confirmation. Just ask.";
        } else {
            reply = "I'm not sure about that one yet. Try asking about renting, listing a property, payments, cancellations, availability in a city, or service fees.";
        }
    }

    return res.status(200).json({ reply });
}
