import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/router";
import { signOut } from "next-auth/react";
import { MessageCircle, X, Send, Sparkles, Mic, MicOff, Volume2, VolumeX } from "lucide-react";

// Every real page in this project, with a broad synonym/keyword set so
// Leo can match natural phrasing, not just an exact command.
const PAGE_COMMANDS = [
    {
        path: "/", name: "Home",
        words: ["home", "homepage", "main page", "landing page", "start"],
    },
    {
        path: "/about", name: "About Us",
        words: ["about", "about us", "who are you", "company info", "about the company"],
    },
    {
        path: "/properties", name: "Properties",
        words: ["properties", "browse", "listings", "search properties", "find a property", "rentals", "houses", "rooms"],
    },
    {
        path: "/add-property", name: "Add Property",
        words: ["add property", "list property", "list my hotel", "list my property", "become a landlord", "post a listing", "new listing", "list a room"],
    },
    {
        path: "/contact", name: "Contact Us",
        words: ["contact", "contact us", "get in touch", "reach out", "service provider", "talk to someone", "contact the service provider", "contact support"],
    },
    {
        path: "/help-center", name: "Help Center",
        words: ["help center", "help page", "faq", "frequently asked questions", "support page", "how it works"],
    },
    {
        path: "/resolution-center", name: "Resolution Center",
        words: ["resolution center", "dispute", "disputes", "support ticket", "raise a ticket", "complaint", "report an issue", "issue with a booking"],
    },
    {
        path: "/dashboard", name: "Dashboard",
        words: ["dashboard", "my dashboard", "overview", "main dashboard"],
    },
    {
        path: "/profile", name: "Profile",
        words: ["profile", "my profile", "account", "my account", "account settings", "edit profile", "my details", "personal info"],
    },
    {
        path: "/login", name: "Login",
        words: ["login", "log in", "sign in"],
    },
    {
        path: "/signup", name: "Sign Up",
        words: ["signup", "sign up", "register", "create account", "new account", "join"],
    },
    {
        path: "/forgot-password", name: "Forgot Password",
        words: ["forgot password", "reset password", "recover password", "cant login", "can't log in"],
    },
    {
        path: "/privacy", name: "Privacy Policy",
        words: ["privacy", "privacy policy", "data policy"],
    },
    {
        path: "/terms", name: "Terms & Conditions",
        words: ["terms", "terms and conditions", "terms of service", "legal terms"],
    },
];

// Dashboard tabs — navigated to /dashboard?tab=X then switched live.
const DASHBOARD_TABS = [
    { tab: "bookings", name: "My Bookings", words: ["my bookings", "bookings tab", "my reservations", "show my bookings"] },
    { tab: "received_bookings", name: "Received Bookings", words: ["received bookings", "bookings i received", "incoming bookings", "renter requests"] },
    { tab: "properties", name: "My Properties", words: ["my properties", "my listings", "properties i listed", "show my properties", "my hotels"] },
];

const NOTIFICATION_WORDS = ["notification", "notifications", "any updates", "any alerts", "show notifications"];
const OPEN_PHRASES = ["open", "go to", "take me to", "show me", "navigate to", "i want to", "i want", "switch to", "display"];
const CLOSE_PHRASES = ["close this", "close the chat", "hide leo", "close leo", "minimize"];
const SIGNOUT_WORDS = ["sign out", "log out", "logout", "signout"];
const CONFIRM_YES = ["yes", "yeah", "yep", "confirm", "sure", "do it", "correct"];
const CONFIRM_NO = ["no", "nope", "cancel", "don't", "dont", "negative"];
const HELP_WORDS = ["what can you do", "help me", "your features", "capabilities", "what do you do"];

const FILLER_WORDS = new Set([
    "i", "want", "to", "the", "a", "an", "please", "can", "you", "could",
    "would", "like", "me", "my", "is", "are", "for", "of", "on", "in",
    "with", "and", "just", "some", "it", "this", "that", "do", "does",
]);

function tokenize(text) {
    return text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .split(/\s+/)
        .filter((w) => w && !FILLER_WORDS.has(w));
}

// Fuzzy match: score each candidate by token overlap with the user's phrase,
// so "I want to contact the service provider" matches "Contact Us" via
// shared tokens like "contact" and "service" and "provider", not just an
// exact phrase.
function bestFuzzyMatch(text, candidates, getWords) {
    const userTokens = new Set(tokenize(text));
    if (userTokens.size === 0) return null;

    let best = null;
    let bestScore = 0;

    for (const candidate of candidates) {
        let score = 0;
        for (const phrase of getWords(candidate)) {
            const phraseTokens = tokenize(phrase);
            const overlap = phraseTokens.filter((t) => userTokens.has(t)).length;
            if (text.toLowerCase().includes(phrase)) score += phraseTokens.length * 2;
            score += overlap;
        }
        if (score > bestScore) {
            bestScore = score;
            best = candidate;
        }
    }

    return bestScore >= 2 ? best : null;
}

const QUESTION_STARTERS = ["what if", "what is", "what are", "what does", "how do", "how can", "how much", "how does", "why", "when", "is there", "are there", "can i", "do i", "does"];

function looksLikeQuestion(lower) {
    const trimmed = lower.trim();
    if (trimmed.endsWith("?")) return true;
    return QUESTION_STARTERS.some((q) => trimmed.startsWith(q));
}

function hasExplicitOpenIntent(lower) {
    return OPEN_PHRASES.some((p) => lower.includes(p));
}

export default function Leo() {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            content: "Hi, I'm Leo. Tap the mic and talk to me, or type below. Try \"open my profile\" or \"I want to contact the service provider.\"",
        },
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [voiceEnabled, setVoiceEnabled] = useState(true);
    const [voiceSupported, setVoiceSupported] = useState(false);
    const [pendingSignOut, setPendingSignOut] = useState(false);
    const [easterEgg, setEasterEgg] = useState(null);
    const [position, setPosition] = useState(null);
    const bottomRef = useRef(null);
    const recognitionRef = useRef(null);
    const dragInfo = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });

    useEffect(() => {
        const SpeechRecognition =
            typeof window !== "undefined" &&
            (window.SpeechRecognition || window.webkitSpeechRecognition);
        setVoiceSupported(!!SpeechRecognition);

        try {
            const saved = typeof window !== "undefined" && window.localStorage.getItem("leo_widget_position");
            if (saved) setPosition(JSON.parse(saved));
        } catch (e) {
            /* ignore malformed storage */
        }
    }, []);

    useEffect(() => {
        if (isOpen) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isOpen]);

    const speak = useCallback(
        (text) => {
            if (!voiceEnabled) return;
            if (typeof window === "undefined" || !window.speechSynthesis) return;
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 1;
            utterance.pitch = 1;
            window.speechSynthesis.speak(utterance);
        },
        [voiceEnabled]
    );

    const addAssistantReply = useCallback(
        (text) => {
            setMessages((prev) => [...prev, { role: "assistant", content: text }]);
            speak(text);
        },
        [speak]
    );

    const triggerEasterEgg = useCallback(
        (type) => {
            setEasterEgg(type);
            const line =
                type === "pirate"
                    ? "Adventure's calling, and I never say no to it. Let's set sail!"
                    : "Strength isn't given, it's earned one battle at a time. I'll keep getting stronger.";
            addAssistantReply(line);
            setTimeout(() => setEasterEgg(null), 2600);
        },
        [addAssistantReply]
    );

    const handleSignOutFlow = useCallback(
        (text) => {
            const lower = text.toLowerCase().trim();
            if (pendingSignOut) {
                if (CONFIRM_YES.some((w) => lower === w || lower.startsWith(w))) {
                    setPendingSignOut(false);
                    addAssistantReply("Signing you out now. See you next time!");
                    setTimeout(() => signOut(), 800);
                    return true;
                }
                if (CONFIRM_NO.some((w) => lower === w || lower.startsWith(w))) {
                    setPendingSignOut(false);
                    addAssistantReply("Okay, staying signed in.");
                    return true;
                }
                addAssistantReply("Sorry, just to confirm — do you want to sign out? Say yes or no.");
                return true;
            }

            if (SIGNOUT_WORDS.some((p) => lower.includes(p))) {
                setPendingSignOut(true);
                addAssistantReply("Are you sure you want to sign out of your session?");
                return true;
            }

            return false;
        },
        [pendingSignOut, addAssistantReply]
    );

    const handleUtilityFlow = useCallback(
        (text) => {
            const lower = text.toLowerCase();

            if (HELP_WORDS.some((p) => lower.includes(p))) {
                addAssistantReply("I can open any page for you, switch dashboard tabs, check notifications, calculate the service fee, check property availability by city, answer questions about renting or listing, and sign you out with a confirmation. Just tell me what you need.");
                return true;
            }

            if (CLOSE_PHRASES.some((p) => lower.includes(p))) {
                addAssistantReply("Sure, closing this up.");
                setTimeout(() => setIsOpen(false), 600);
                return true;
            }

            if (lower.includes("scroll to top") || lower.includes("scroll up")) {
                window.scrollTo({ top: 0, behavior: "smooth" });
                addAssistantReply("Scrolled to the top.");
                return true;
            }

            if (lower.includes("scroll to bottom") || lower.includes("scroll down")) {
                window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
                addAssistantReply("Scrolled to the bottom.");
                return true;
            }

            if (lower.includes("refresh") || lower.includes("reload")) {
                addAssistantReply("Refreshing the page.");
                setTimeout(() => router.reload(), 500);
                return true;
            }

            if (NOTIFICATION_WORDS.some((w) => lower.includes(w))) {
                addAssistantReply("Here are your notifications.");
                window.dispatchEvent(new CustomEvent("leo:open-notifications"));
                return true;
            }

            return false;
        },
        [addAssistantReply, router]
    );

    const handleNavigationFlow = useCallback(
        (text) => {
            const tabMatch = bestFuzzyMatch(text, DASHBOARD_TABS, (t) => t.words);
            if (tabMatch) {
                addAssistantReply(`Here's your ${tabMatch.name}.`);
                if (router.pathname === "/dashboard") {
                    setTimeout(() => window.dispatchEvent(new CustomEvent("leo:set-dashboard-tab", { detail: { tab: tabMatch.tab } })), 300);
                } else {
                    setTimeout(() => router.push(`/dashboard?tab=${tabMatch.tab}`), 500);
                }
                return true;
            }

            const page = bestFuzzyMatch(text, PAGE_COMMANDS, (p) => p.words);
            if (page) {
                addAssistantReply(`Got it — here's your ${page.name} page. Let me know if you need anything else here.`);
                setTimeout(() => router.push(page.path), 500);
                return true;
            }

            return false;
        },
        [addAssistantReply, router]
    );

    const sendMessage = useCallback(
        async (overrideText) => {
            const trimmed = (overrideText ?? input).trim();
            if (!trimmed || loading) return;

            const lower = trimmed.toLowerCase();
            setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
            setInput("");

            if (lower.includes("pirate")) return triggerEasterEgg("pirate");
            if (lower.includes("zoro")) return triggerEasterEgg("zoro");

            if (handleSignOutFlow(trimmed)) return;
            if (handleUtilityFlow(trimmed)) return;

            const isQuestion = looksLikeQuestion(lower);
            const explicitOpen = hasExplicitOpenIntent(lower);

            // Questions (e.g. "what if I have an issue with a property") should
            // get a real answer, not be misrouted to a page just because they
            // share a word like "property" with a page name. Only skip straight
            // to navigation when the user clearly asked to open/go to something.
            if (explicitOpen || !isQuestion) {
                if (handleNavigationFlow(trimmed)) return;
            }

            setLoading(true);
            try {
                const res = await fetch("/api/leo", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ messages: [...messages, { role: "user", content: trimmed }] }),
                });
                const data = await res.json();
                addAssistantReply(res.ok ? data.reply : data.error || "Something went wrong.");
            } catch (err) {
                addAssistantReply("I couldn't connect just now — please try again.");
            } finally {
                setLoading(false);
            }
        },
        [input, loading, messages, triggerEasterEgg, handleSignOutFlow, handleUtilityFlow, handleNavigationFlow, addAssistantReply]
    );

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const toggleListening = () => {
        if (!voiceSupported) return;
        if (isListening) {
            recognitionRef.current?.stop();
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.lang = "en-US";
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => setIsListening(true);
        recognition.onerror = () => setIsListening(false);
        recognition.onend = () => setIsListening(false);
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            setInput(transcript);
            sendMessage(transcript);
        };

        recognitionRef.current = recognition;
        recognition.start();
    };

    useEffect(() => {
        if (!isOpen) {
            recognitionRef.current?.stop();
            if (typeof window !== "undefined" && window.speechSynthesis) {
                window.speechSynthesis.cancel();
            }
        }
    }, [isOpen]);

    const clampPosition = (x, y) => {
        const size = 56;
        const maxX = window.innerWidth - size - 8;
        const maxY = window.innerHeight - size - 8;
        return { x: Math.min(Math.max(x, 8), maxX), y: Math.min(Math.max(y, 8), maxY) };
    };

    const onPointerDown = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        dragInfo.current = {
            dragging: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: rect.left,
            origY: rect.top,
            moved: false,
        };
        e.currentTarget.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e) => {
        if (!dragInfo.current.dragging) return;
        const dx = e.clientX - dragInfo.current.startX;
        const dy = e.clientY - dragInfo.current.startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragInfo.current.moved = true;
        const next = clampPosition(dragInfo.current.origX + dx, dragInfo.current.origY + dy);
        setPosition(next);
    };

    const onPointerUp = () => {
        if (dragInfo.current.dragging && position) {
            try {
                window.localStorage.setItem("leo_widget_position", JSON.stringify(position));
            } catch (e) {
                /* storage unavailable, ignore */
            }
        }
        dragInfo.current.dragging = false;
    };

    const handleButtonClick = () => {
        if (dragInfo.current.moved) {
            dragInfo.current.moved = false;
            return;
        }
        setIsOpen((prev) => !prev);
    };

    const buttonPosStyle = position
        ? { left: position.x, top: position.y, right: "auto", bottom: "auto" }
        : { right: 24, bottom: 24 };

    const chatStyle = position
        ? {
              position: "fixed",
              left: Math.min(position.x, (typeof window !== "undefined" ? window.innerWidth : 1000) - 350),
              top: position.y > 300 ? Math.max(position.y - 540, 12) : position.y + 66,
              zIndex: 50,
          }
        : { position: "fixed", right: 24, bottom: 96, zIndex: 50 };

    return (
        <>
            <button
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onClick={handleButtonClick}
                className="fixed flex items-center justify-center w-14 h-14 rounded-full text-white shadow-2xl cursor-grab active:cursor-grabbing select-none"
                style={{
                    ...buttonPosStyle,
                    zIndex: 50,
                    background: "linear-gradient(135deg, #4f8ef7 0%, #7c5cff 55%, #ff7ad9 100%)",
                    boxShadow: isListening
                        ? "0 0 0 6px rgba(239,68,68,0.25), 0 8px 24px rgba(79,142,247,0.45)"
                        : "0 8px 24px rgba(79,142,247,0.45)",
                    transition: "box-shadow 0.3s ease",
                    touchAction: "none",
                }}
                aria-label="Open Leo voice assistant"
            >
                {isOpen ? (
                    <X className="w-6 h-6" />
                ) : (
                    <span className="relative flex items-center justify-center">
                        <Sparkles className="w-6 h-6" />
                        {isListening && (
                            <span
                                className="absolute inset-0 rounded-full border-2 border-white/70"
                                style={{ animation: "leoPulseRing 1.2s ease-out infinite" }}
                            />
                        )}
                    </span>
                )}
            </button>

            {isOpen && (
                <div
                    style={chatStyle}
                    className="w-[340px] max-w-[90vw] h-[540px] max-h-[75vh] bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden"
                >
                    <div
                        className="relative flex items-center justify-between gap-2 px-4 py-3 text-white overflow-hidden"
                        style={{ background: "linear-gradient(135deg, #4f8ef7 0%, #7c5cff 100%)" }}
                    >
                        <div className="flex items-center gap-2 z-10">
                            <span className="relative inline-block">
                                <Sparkles className="w-5 h-5" />
                                {easterEgg === "pirate" && (
                                    <span
                                        className="absolute -top-3 -left-1 text-lg"
                                        style={{ animation: "leoHatDrop 1.2s ease-out" }}
                                    >
                                        👒
                                    </span>
                                )}
                            </span>
                            <span className="font-semibold">Leo · JustRentIt Assistant</span>
                            {easterEgg === "zoro" && (
                                <span className="absolute right-16 top-1/2 -translate-y-1/2 text-lg" style={{ animation: "leoSwordSpin 1.4s ease-in-out" }}>
                                    ⚔️
                                </span>
                            )}
                        </div>
                        <button
                            onClick={() => setVoiceEnabled((v) => !v)}
                            aria-label={voiceEnabled ? "Mute Leo's voice" : "Unmute Leo's voice"}
                            title={voiceEnabled ? "Mute Leo's voice" : "Unmute Leo's voice"}
                            className="opacity-90 hover:opacity-100 z-10"
                        >
                            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-gray-50">
                        {messages.map((m, i) => (
                            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                                <div
                                    className={`max-w-[80%] px-3 py-2 rounded-xl text-sm whitespace-pre-wrap ${
                                        m.role === "user"
                                            ? "text-white rounded-br-sm"
                                            : "bg-white text-gray-800 border border-gray-200 rounded-bl-sm"
                                    }`}
                                    style={m.role === "user" ? { background: "linear-gradient(135deg, #4f8ef7, #7c5cff)" } : undefined}
                                >
                                    {m.content}
                                </div>
                            </div>
                        ))}
                        {loading && (
                            <div className="flex justify-start">
                                <div className="bg-white text-gray-400 border border-gray-200 px-3 py-2 rounded-xl rounded-bl-sm text-sm">
                                    Leo is thinking…
                                </div>
                            </div>
                        )}
                        {isListening && (
                            <div className="flex justify-end">
                                <div className="bg-red-50 text-red-500 border border-red-200 px-3 py-2 rounded-xl rounded-br-sm text-sm animate-pulse">
                                    Listening…
                                </div>
                            </div>
                        )}
                        <div ref={bottomRef} />
                    </div>

                    <div className="flex items-center gap-2 p-2 border-t border-gray-100">
                        {voiceSupported && (
                            <button
                                onClick={toggleListening}
                                disabled={loading}
                                aria-label={isListening ? "Stop listening" : "Speak to Leo"}
                                title={isListening ? "Stop listening" : "Speak to Leo"}
                                className={`w-9 h-9 flex items-center justify-center rounded-lg disabled:opacity-40 ${
                                    isListening ? "bg-red-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                }`}
                            >
                                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                            </button>
                        )}
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder={voiceSupported ? "Type or tap the mic…" : "Ask Leo something…"}
                            className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                        />
                        <button
                            onClick={() => sendMessage()}
                            disabled={loading || !input.trim()}
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-white disabled:opacity-40"
                            style={{ background: "linear-gradient(135deg, #4f8ef7, #7c5cff)" }}
                            aria-label="Send message"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </div>
                    {!voiceSupported && (
                        <p className="text-[11px] text-gray-400 text-center pb-2">
                            Voice input isn't supported in this browser — try Chrome or Edge.
                        </p>
                    )}
                </div>
            )}

            <style jsx global>{`
                @keyframes leoHatDrop {
                    0% { transform: translateY(-24px) rotate(-25deg); opacity: 0; }
                    60% { transform: translateY(2px) rotate(8deg); opacity: 1; }
                    100% { transform: translateY(0) rotate(0deg); opacity: 1; }
                }
                @keyframes leoSwordSpin {
                    0% { transform: translateY(-50%) rotate(0deg) scale(0.6); opacity: 0; }
                    40% { opacity: 1; }
                    100% { transform: translateY(-50%) rotate(360deg) scale(1.1); opacity: 0; }
                }
                @keyframes leoPulseRing {
                    0% { transform: scale(1); opacity: 0.8; }
                    100% { transform: scale(1.6); opacity: 0; }
                }
            `}</style>
        </>
    );
}
