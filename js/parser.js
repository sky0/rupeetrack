(function (global) {
  "use strict";

  const PAYMENT_METHODS = ["UPI", "Credit Card", "Cash"];

  const PM_META = {
    "UPI":         { color: "var(--chart-1)", tintClass: "tint-c1" },
    "Credit Card": { color: "var(--chart-2)", tintClass: "tint-c2" },
    "Cash":        { color: "var(--chart-3)", tintClass: "tint-c3" }
  };

  const CATEGORIES = [
    { id: "Food",          label: "Food & Dining",    color: "var(--chart-1)", icon: "M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" },
    { id: "Groceries",     label: "Groceries",        color: "var(--chart-3)", icon: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0" },
    { id: "Transport",     label: "Transport & Fuel", color: "var(--chart-4)", icon: "M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2-4H8L6 10l-2.5 1.1C2.7 11.3 2 12.1 2 13v3c0 .6.4 1 1 1h2m4 0h6m-7.5 1a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm9 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" },
    { id: "Bills",         label: "Bills & Utilities",color: "var(--chart-2)", icon: "M13 2 3 14h9l-1 8 10-12h-9l1-8z" },
    { id: "Shopping",      label: "Shopping",         color: "var(--chart-5)", icon: "M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82ZM7 7h.01" },
    { id: "Health",        label: "Health",           color: "var(--chart-6)", icon: "M22 12h-4l-3 9L9 3l-3 9H2" },
    { id: "Entertainment", label: "Entertainment",    color: "var(--chart-2)", icon: "M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" },
    { id: "Personal",      label: "Personal Care",    color: "var(--chart-5)", icon: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" },
    { id: "Travel",        label: "Travel",           color: "var(--chart-4)", icon: "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" },
    { id: "Other",         label: "Other",            color: "var(--muted)",   icon: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 14v-4m0-4h.01" }
  ];

  const CAT_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

  const CAT_KEYWORDS = {
    Food: [
      "food", "lunch", "dinner", "breakfast", "brunch", "snack", "snacks", "chai", "tea", "coffee",
      "cafe", "swiggy", "zomato", "restaurant", "hotel", "biryani", "dosa", "idli", "pizza", "burger",
      "tiffin", "juice", "shake", "bakery", "sweets", "cake", "ice cream", "chocolate", "meal", "eat",
      "canteen", "dominos", "kfc", "mcdonalds", "starbucks", "paratha", "roti", "sabzi", "paneer",
      "chicken", "mutton", "maggi", "noodles", "momos", "chaat", "pani puri", "samosa", "vada", "poha"
    ],
    Groceries: [
      "grocery", "groceries", "grocer", "zepto", "blinkit", "instamart", "bigbasket", "dmart",
      "reliance smart", "spencer", "milk", "vegetables", "veggies", "fruits", "bread", "eggs", "egg",
      "rice", "dal", "atta", "flour", "oil", "sugar", "salt", "onion", "tomato", "potato",
      "supermarket", "kirana", "ration", "water can", "water", "curd", "butter", "cheese", "spices"
    ],
    Transport: [
      "uber", "ola", "rapido", "namma yatri", "auto", "rickshaw", "cab", "taxi", "metro", "bus",
      "train", "petrol", "diesel", "cng", "fuel", "parking", "toll", "fastag", "bike", "car",
      "commute", "ride", "puncture", "car wash", "bike wash", "service"
    ],
    Bills: [
      "bill", "electricity", "current bill", "power bill", "bescom", "power", "water bill", "gas",
      "lpg", "cylinder", "wifi", "broadband", "internet", "airtel", "jio", "bsnl", "recharge",
      "mobile", "phone bill", "sim", "data", "tata sky", "dth", "rent", "maintenance", "netflix",
      "spotify", "prime", "hotstar", "youtube", "subscription", "insurance", "emi", "society"
    ],
    Shopping: [
      "amazon", "flipkart", "myntra", "ajio", "meesho", "zudio", "westside", "clothes", "shirt",
      "tshirt", "jeans", "pants", "dress", "shoes", "slippers", "bag", "shopping", "mall",
      "electronics", "charger", "cable", "headphones", "earbuds", "phone", "gift", "watch", "decor",
      "furniture", "books", "book", "pen", "stationery", "bottle"
    ],
    Health: [
      "medicine", "medicines", "meds", "pharmacy", "apollo", "medplus", "doctor", "clinic",
      "hospital", "checkup", "lab", "test", "blood test", "dental", "dentist", "gym", "cult",
      "vitamin", "vitamins", "protein", "health", "tablet", "tablets", "syrup", "bandage"
    ],
    Entertainment: [
      "movie", "cinema", "pvr", "inox", "bookmyshow", "concert", "game", "gaming", "bowling",
      "party", "event", "show", "pub", "bar", "drinks", "beer", "outing", "netflix movie"
    ],
    Personal: [
      "salon", "haircut", "hair", "barber", "shave", "beard", "spa", "skincare", "cosmetics",
      "cream", "soap", "shampoo", "grooming", "laundry", "dry clean", "iron", "tailor", "nykaa"
    ],
    Travel: [
      "flight", "indigo", "air india", "vistara", "hotel", "airbnb", "trip", "vacation", "resort",
      "booking", "makemytrip", "goibibo", "redbus", "irctc", "ticket", "tickets", "luggage", "visa"
    ]
  };

  const SAMPLE_VOICE_PHRASES = [
    "₹100 was paid for auto, ₹250 was paid for a petrol pump, and ₹1,000 for food",
    "Okay, paid for 250",
    "Paid 1450 for petrol by credit card yesterday",
    "Cash 60 for auto rickshaw",
    "Two fifty for coffee cash"
  ];

  function toISODate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function addDays(dateObj, n) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    d.setDate(d.getDate() + n);
    return d;
  }
  function todayISO() { return toISODate(new Date()); }

  function detectCategory(text) {
    const lower = (text || "").toLowerCase();
    let bestCat = null;
    let bestScore = 0;
    for (const [cat, keywords] of Object.entries(CAT_KEYWORDS)) {
      let score = 0;
      for (const kw of keywords) {
        if (lower.includes(kw)) score += kw.includes(" ") ? 3 : (kw.length >= 5 ? 2 : 1);
      }
      if (score > bestScore) { bestScore = score; bestCat = cat; }
    }
    return bestCat || "Other";
  }

  function wordsToNumber(str) {
    const units = {
      zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
      ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
      seventeen: 17, eighteen: 18, nineteen: 19
    };
    const tens = {
      twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
    };
    const numWord = "(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh)";
    const pattern = new RegExp(`\\b${numWord}(?:\\s+(?:and\\s+)?${numWord})*\\b`, "gi");

    let match;
    while ((match = pattern.exec(str)) !== null) {
      const tokens = match[0].trim().toLowerCase().split(/\s+/).filter((t) => t !== "and");
      if (!tokens.length) continue;

      // Handle Indian shorthand like "two fifty" (250), "one twenty" (120), "five fifty" (550)
      if (
        tokens.length === 2 &&
        tokens[0] in units && units[tokens[0]] >= 1 && units[tokens[0]] <= 9 &&
        tokens[1] in tens
      ) {
        return { amount: units[tokens[0]] * 100 + tens[tokens[1]], raw: match[0].trim() };
      }
      if (
        tokens.length === 3 &&
        tokens[0] in units && units[tokens[0]] >= 1 && units[tokens[0]] <= 9 &&
        tokens[1] in tens &&
        tokens[2] in units && units[tokens[2]] >= 1 && units[tokens[2]] <= 9
      ) {
        return { amount: units[tokens[0]] * 100 + tens[tokens[1]] + units[tokens[2]], raw: match[0].trim() };
      }

      let total = 0, current = 0, hasNum = false;
      for (const t of tokens) {
        if (t in units) { current += units[t]; hasNum = true; }
        else if (t in tens) { current += tens[t]; hasNum = true; }
        else if (t === "hundred") { current = (current || 1) * 100; hasNum = true; }
        else if (t === "thousand") { current = (current || 1) * 1000; total += current; current = 0; hasNum = true; }
        else if (t === "lakh") { current = (current || 1) * 100000; total += current; current = 0; hasNum = true; }
      }
      total += current;
      if (hasNum && total > 0) return { amount: total, raw: match[0].trim() };
    }

    // Narrow fallback for common iOS dictation homophones at the end of a bare phrase, e.g. "paid for too"
    const homo = str.match(/(?:paid|spent|pay|for)\s+(too|won|tree)\s*(?:rupees?|rs\.?|bucks)?[.!?]*$/i);
    if (homo) {
      const map = { too: 2, won: 1, tree: 3 };
      return { amount: map[homo[1].toLowerCase()], raw: homo[1] };
    }
    return null;
  }

  function parseVoiceExpense(rawText, defaultPm = "UPI") {
    const original = (rawText || "").replace(/\s+/g, " ").trim();
    if (!original) return null;

    let working = original;
    let amount = null;

    // Normalize common spoken currency formatting before extracting numbers
    const amtPatterns = [
      /(?:₹|rs\.?|inr|rupees?)\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac)?/i,
      /(\d[\d,]*(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac)\b/i,
      /(\d[\d,]*(?:\.\d{1,2})?)\s*(?:\/-|₹|(?:rs\.?|inr|rupees?|rupee|bucks)\b)/i,
      /\b(\d[\d,]*(?:\.\d{1,2})?)\b/
    ];
    for (const re of amtPatterns) {
      const m = working.match(re);
      if (m) {
        let val = parseFloat(m[1].replace(/,/g, ""));
        if (m[2]) {
          const u = m[2].toLowerCase();
          if (u === "k" || u === "thousand") val *= 1000;
          else if (u === "lakh" || u === "lac") val *= 100000;
        }
        if (!isNaN(val) && val > 0 && val < 100000000) {
          amount = Math.round(val * 100) / 100;
          working = working.replace(m[0], " ");
          break;
        }
      }
    }
    if (amount === null) {
      const spoken = wordsToNumber(working);
      if (spoken) { amount = spoken.amount; working = working.replace(spoken.raw, " "); }
    }

    // Payment method
    let paymentMethod = null;
    const pmChecks = [
      { pm: "Credit Card", re: /\b(?:credit\s*cards?|creditcard|cc|visa|mastercard|hdfc\s*card|icici\s*card|axis\s*card|amex|sbi\s*card|card)\b/i },
      { pm: "UPI",         re: /\b(?:upi|g\s*pay|gpay|google\s*pay|googlepay|phone\s*pe|phonepe|pay\s*tm|paytm|bhim|qr\s*code|qr|scanner)\b/i },
      { pm: "Cash",        re: /\b(?:cash|notes?|wallet\s*cash)\b/i }
    ];
    for (const chk of pmChecks) {
      const m = working.match(chk.re);
      if (m) { paymentMethod = chk.pm; working = working.replace(m[0], " "); break; }
    }
    if (!paymentMethod) paymentMethod = defaultPm;

    // Relative dates
    let date = todayISO();
    const now = new Date();
    if (/\bday before yesterday\b/i.test(working)) {
      date = toISODate(addDays(now, -2));
      working = working.replace(/\bday before yesterday\b/i, " ");
    } else if (/\byesterday\b/i.test(working)) {
      date = toISODate(addDays(now, -1));
      working = working.replace(/\byesterday\b/i, " ");
    } else if (/\btoday\b/i.test(working)) {
      date = todayISO();
      working = working.replace(/\btoday\b/i, " ");
    } else {
      const dayNames = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
      const dm = working.match(new RegExp("\\b(?:last\\s+)?(" + dayNames.join("|") + ")\\b", "i"));
      if (dm) {
        const target = dayNames.indexOf(dm[1].toLowerCase());
        let diff = (now.getDay() - target + 7) % 7;
        if (diff === 0) diff = 7;
        date = toISODate(addDays(now, -diff));
        working = working.replace(dm[0], " ");
      }
    }

    const category = detectCategory(original);

    // Strip conversational filler words (e.g. "Okay, paid for 250" -> clean title)
    let title = working
      .replace(/[.,!?₹:;/"'()]+/g, " ")
      .replace(/\b(?:okay|ok|okey|hey|hi|hello|um+|uh+|hmm+|so|well|just|actually|please|plz|like|can|could|you|me|i|ive|i've|have|had)\b/gi, " ")
      .replace(/\b(?:spent|spend|spending|paid|pay|paying|bought|buy|buying|purchased|got|ordered|order|sent|send|gave|give|charged|cost|costs|made|added|add|enter|save|record|log|track|put|expense|payment|transaction|amount|total|only)\b/gi, " ")
      .replace(/\b(?:for|on|via|by|using|with|through|from|at|to|in|of|is|was|were|been|my|a|an|the|this|that|it|rupees?|rs|inr|bucks)\b/gi, " ")
      .replace(/^(?:and|then|also|plus)\s+/i, "")
      .replace(/\s+(?:and|then|also|plus)$/i, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!title || title.length < 2) {
      title = category !== "Other" ? (CAT_MAP[category]?.label || "Expense") : "Expense";
    } else {
      title = title.charAt(0).toUpperCase() + title.slice(1);
    }

    const explicitPm = /\b(?:credit\s*cards?|creditcard|cc|visa|mastercard|hdfc\s*card|icici\s*card|axis\s*card|amex|sbi\s*card|card|upi|g\s*pay|gpay|google\s*pay|googlepay|phone\s*pe|phonepe|pay\s*tm|paytm|bhim|qr\s*code|qr|scanner|cash|notes?|wallet\s*cash)\b/i.test(original);
    const explicitDate = /\b(?:day before yesterday|yesterday|today|(?:last\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/i.test(original);

    return { amount, title, paymentMethod, category, date, raw: original, explicitPm, explicitDate };
  }

  function hasSpokenAmount(chunk) {
    const p = parseVoiceExpense(chunk, "UPI");
    return Boolean(p && p.amount !== null && p.amount > 0);
  }

  function splitUnpunctuatedChunk(text) {
    // Splits e.g. "₹100 was paid for auto ₹250 for petrol pump ₹1,000 for food"
    // or "100 was paid for auto 250 for petrol pump 1000 for food"
    const re = /(?:₹|rs\.?\s*|inr\s*)?\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:k|thousand|lakh|lac|\/-|rupees?|rs\.?|inr|bucks)\b)?/gi;
    const matches = [];
    let m;
    while ((m = re.exec(text)) !== null) {
      matches.push({ start: m.index, end: m.index + m[0].length, raw: m[0] });
    }
    if (matches.length < 2) return [text];

    const cuts = [0];
    for (let i = 1; i < matches.length; i++) {
      const cur = matches[i];
      const before = text.slice(Math.max(0, cur.start - 18), cur.start);
      const after = text.slice(cur.end, cur.end + 28);
      const hasCurrency = /₹|rs\.?|inr|rupees?|k\b|thousand|lakh|\/-/i.test(cur.raw);
      const looksLikeCount = /\b(?:for|of|x|×)\s*$/i.test(before) && !hasCurrency;
      const followedByExpenseCue = /^\s*(?:was\b|paid\b|spent\b|for\b|on\b|to\b|at\b|rupees?|rs\.?|inr|via\b|by\b|[a-z]{3,})/i.test(after);
      const prevChunk = text.slice(cuts[cuts.length - 1], cur.start).trim();
      if (!looksLikeCount && (hasCurrency || (followedByExpenseCue && /[a-z]{3,}/i.test(prevChunk)))) {
        cuts.push(cur.start);
      }
    }
    if (cuts.length === 1) return [text];

    const out = [];
    for (let i = 0; i < cuts.length; i++) {
      const s = text.slice(cuts[i], i + 1 < cuts.length ? cuts[i + 1] : text.length).trim();
      if (s) out.push(s);
    }
    return out;
  }

  function parseVoiceExpenses(rawText, defaultPm = "UPI") {
    const original = (rawText || "").replace(/\s+/g, " ").trim();
    if (!original) return [];

    // 1. Protect decimal dots, Indian commas (1,000), and "Rs." before splitting on explicit separators
    let safe = original
      .replace(/(\d),(\d)/g, "$1\u0001$2")
      .replace(/(\d)\.(\d)/g, "$1\u0002$2")
      .replace(/\b(rs)\./gi, "$1\u0003");

    const rawParts = safe
      .split(/\s*(?:[\n;,]+|\.+|\b(?:and|then|also|plus)\b)\s*/i)
      .map((s) => s.replace(/\u0001/g, ",").replace(/\u0002/g, ".").replace(/\u0003/g, ".").trim())
      .filter(Boolean);

    // 2. Re-merge parts without amounts (keeps "coffee and snacks 120" as one expense!)
    const merged = [];
    for (const part of rawParts) {
      if (hasSpokenAmount(part)) {
        merged.push(part);
      } else if (merged.length) {
        merged[merged.length - 1] += " " + part;
      } else {
        merged.push(part);
      }
    }

    // 3. Handle unpunctuated multi-expense sentences
    const finalChunks = [];
    for (const chunk of merged) {
      const sub = splitUnpunctuatedChunk(chunk);
      for (const s of sub) finalChunks.push(s);
    }

    const parsed = finalChunks
      .map((c) => parseVoiceExpense(c, defaultPm))
      .filter(Boolean);

    // If multiple parsed entries exist, only keep those with a valid amount
    const withAmt = parsed.filter((p) => p.amount !== null && p.amount > 0);
    if (withAmt.length >= 2) {
      // Propagate a single shared payment method / date if only one chunk specified it
      const explicitPms = withAmt.filter((p) => p.explicitPm);
      if (explicitPms.length === 1) {
        const sharedPm = explicitPms[0].paymentMethod;
        withAmt.forEach((p) => { if (!p.explicitPm) p.paymentMethod = sharedPm; });
      }
      const explicitDates = withAmt.filter((p) => p.explicitDate);
      if (explicitDates.length === 1) {
        const sharedDate = explicitDates[0].date;
        withAmt.forEach((p) => { if (!p.explicitDate) p.date = sharedDate; });
      }
      return withAmt;
    }

    const single = parseVoiceExpense(original, defaultPm);
    return single ? [single] : [];
  }

  global.RupeeData = {
    PAYMENT_METHODS, PM_META, CATEGORIES, CAT_MAP, SAMPLE_VOICE_PHRASES,
    detectCategory, parseVoiceExpense, parseVoiceExpenses, toISODate, addDays, todayISO
  };
})(window);
