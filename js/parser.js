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
    Food: ["food", "lunch", "dinner", "breakfast", "snack", "snacks", "chai", "tea", "coffee", "cafe", "swiggy", "zomato", "restaurant", "biryani", "dosa", "idli", "pizza", "burger", "tiffin", "juice", "bakery", "sweets", "meal", "eat", "canteen", "dominos", "starbucks"],
    Groceries: ["grocery", "groceries", "zepto", "blinkit", "instamart", "bigbasket", "dmart", "milk", "vegetables", "veggies", "fruits", "bread", "eggs", "rice", "dal", "oil", "supermarket", "kirana", "ration", "water can", "curd"],
    Transport: ["uber", "ola", "rapido", "auto", "rickshaw", "cab", "taxi", "metro", "bus", "train", "petrol", "diesel", "fuel", "parking", "toll", "fastag", "bike", "car", "commute", "ride"],
    Bills: ["bill", "electricity", "bescom", "power", "water bill", "gas", "cylinder", "wifi", "broadband", "internet", "airtel", "jio", "recharge", "mobile", "phone bill", "rent", "maintenance", "netflix", "spotify", "prime", "youtube", "subscription", "insurance", "emi"],
    Shopping: ["amazon", "flipkart", "myntra", "ajio", "meesho", "clothes", "shirt", "shoes", "bag", "shopping", "mall", "electronics", "charger", "headphones", "gift", "watch", "decor", "furniture", "books", "stationery"],
    Health: ["medicine", "medicines", "pharmacy", "apollo", "medplus", "doctor", "clinic", "hospital", "checkup", "lab", "test", "dental", "gym", "cult", "vitamin", "protein", "health", "tablets"],
    Entertainment: ["movie", "cinema", "pvr", "inox", "bookmyshow", "concert", "game", "gaming", "bowling", "party", "event", "show", "pub", "bar", "drinks", "outing"],
    Personal: ["salon", "haircut", "barber", "spa", "skincare", "cosmetics", "grooming", "laundry", "dry clean", "tailor", "nykaa"],
    Travel: ["flight", "indigo", "air india", "hotel", "airbnb", "trip", "vacation", "resort", "booking", "makemytrip", "redbus", "irctc", "ticket", "luggage"]
  };

  const SAMPLE_VOICE_PHRASES = [
    "Spent 250 on lunch via UPI",
    "Paid 1450 for petrol by credit card yesterday",
    "Cash 60 for auto rickshaw",
    "Groceries 820 on Blinkit with GPay",
    "Netflix 649 credit card",
    "120 for coffee and snacks cash"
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
    const units = { zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, thirteen:13, fourteen:14, fifteen:15, sixteen:16, seventeen:17, eighteen:18, nineteen:19 };
    const tens = { twenty:20, thirty:30, forty:40, fifty:50, sixty:60, seventy:70, eighty:80, ninety:90 };
    const pattern = /\b(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and)\s*)+\b/gi;
    let match;
    while ((match = pattern.exec(str)) !== null) {
      const tokens = match[0].trim().toLowerCase().split(/\s+/);
      let total = 0, current = 0, hasNum = false;
      for (const t of tokens) {
        if (t in units) { current += units[t]; hasNum = true; }
        else if (t in tens) { current += tens[t]; hasNum = true; }
        else if (t === "hundred") { current = (current || 1) * 100; hasNum = true; }
        else if (t === "thousand") { current = (current || 1) * 1000; total += current; current = 0; hasNum = true; }
      }
      total += current;
      if (hasNum && total > 0) return { amount: total, raw: match[0].trim() };
    }
    return null;
  }

  function parseVoiceExpense(rawText, defaultPm = "UPI") {
    const original = (rawText || "").trim();
    if (!original) return null;

    let working = original;
    let amount = null;

    const amtPatterns = [
      /(?:₹|rs\.?|inr|rupees?)\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(k|thousand)?/i,
      /(\d[\d,]*(?:\.\d{1,2})?)\s*(k|thousand)\b/i,
      /(\d[\d,]*(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr|rupees?|bucks)\b/i,
      /\b(\d[\d,]*(?:\.\d{1,2})?)\b/
    ];
    for (const re of amtPatterns) {
      const m = working.match(re);
      if (m) {
        let val = parseFloat(m[1].replace(/,/g, ""));
        if (m[2] && /k|thousand/i.test(m[2])) val *= 1000;
        if (!isNaN(val) && val > 0 && val < 10000000) {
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

    let paymentMethod = null;
    const pmChecks = [
      { pm: "Credit Card", re: /\b(?:credit\s*cards?|cc|visa|mastercard|hdfc\s*card|icici\s*card|axis\s*card|amex|sbi\s*card|card)\b/i },
      { pm: "UPI",         re: /\b(?:upi|gpay|google\s*pay|phone\s*pe|phonepe|paytm|bhim|qr\s*code|qr|scanner)\b/i },
      { pm: "Cash",        re: /\b(?:cash|notes?|wallet\s*cash)\b/i }
    ];
    for (const chk of pmChecks) {
      const m = working.match(chk.re);
      if (m) { paymentMethod = chk.pm; working = working.replace(m[0], " "); break; }
    }
    if (!paymentMethod) paymentMethod = defaultPm;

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
    let title = working
      .replace(/\b(?:i\s+)?(?:spent|paid|bought|purchased|got|ordered|sent|gave|add|expense|log|record)\b/gi, " ")
      .replace(/\b(?:for|on|via|by|using|with|through|from|at|to|in|my|a|an|the|rupees?|rs\.?|bucks)\b/gi, " ")
      .replace(/[.,!?₹:;]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    title = title ? title.charAt(0).toUpperCase() + title.slice(1) : (CAT_MAP[category]?.label || "Expense");

    return { amount, title, paymentMethod, category, date, raw: original };
  }

  function buildSampleExpenses() {
    const now = new Date();
    const curY = now.getFullYear(), curM = now.getMonth(), curD = now.getDate();
    const cmDay = (offset) => toISODate(new Date(curY, curM, Math.max(1, curD - offset)));
    const prevMDate = (day) => toISODate(new Date(curY, curM - 1, Math.min(day, new Date(curY, curM, 0).getDate())));

    const rows = [
      { title: "Swiggy Lunch Bowl", amount: 340, category: "Food", paymentMethod: "UPI", date: cmDay(0), note: "Office lunch" },
      { title: "Chai & Samosa", amount: 75, category: "Food", paymentMethod: "Cash", date: cmDay(0), note: "Evening break" },
      { title: "Auto to Metro", amount: 50, category: "Transport", paymentMethod: "Cash", date: cmDay(0), note: "" },
      { title: "Blinkit Vegetables & Milk", amount: 685, category: "Groceries", paymentMethod: "UPI", date: cmDay(1), note: "Weekly essentials" },
      { title: "Metro Card Recharge", amount: 500, category: "Transport", paymentMethod: "UPI", date: cmDay(1), note: "" },
      { title: "IndianOil Petrol", amount: 1850, category: "Transport", paymentMethod: "Credit Card", date: cmDay(2), note: "Full tank" },
      { title: "Apollo Pharmacy", amount: 420, category: "Health", paymentMethod: "UPI", date: cmDay(2), note: "Cold & vitamins" },
      { title: "PVR Movie Tickets", amount: 760, category: "Entertainment", paymentMethod: "Credit Card", date: cmDay(3), note: "Weekend show" },
      { title: "Dinner at Meghana Foods", amount: 1180, category: "Food", paymentMethod: "Credit Card", date: cmDay(3), note: "With friends" },
      { title: "Local Kirana Store", amount: 310, category: "Groceries", paymentMethod: "Cash", date: cmDay(4), note: "Atta & spices" },
      { title: "Airtel Broadband Bill", amount: 1179, category: "Bills", paymentMethod: "Credit Card", date: cmDay(5), note: "Monthly fiber" },
      { title: "Uber Airport Drop", amount: 890, category: "Transport", paymentMethod: "UPI", date: cmDay(6), note: "" },
      { title: "Third Wave Coffee", amount: 365, category: "Food", paymentMethod: "UPI", date: cmDay(6), note: "Client catchup" },
      { title: "Amazon USB-C Charger", amount: 1499, category: "Shopping", paymentMethod: "Credit Card", date: cmDay(7), note: "65W GaN adapter" },
      { title: "Electricity Bill", amount: 2340, category: "Bills", paymentMethod: "UPI", date: cmDay(8), note: "Monthly bill" },
      { title: "Zepto Snacks & Fruits", amount: 540, category: "Groceries", paymentMethod: "UPI", date: cmDay(9), note: "" },
      { title: "Haircut & Grooming", amount: 450, category: "Personal", paymentMethod: "Cash", date: cmDay(10), note: "Local salon" },
      { title: "Zomato Weekend Dinner", amount: 640, category: "Food", paymentMethod: "UPI", date: cmDay(11), note: "" },
      { title: "Netflix Standard Plan", amount: 499, category: "Bills", paymentMethod: "Credit Card", date: cmDay(12), note: "Auto-pay" },
      { title: "DMart Monthly Groceries", amount: 3420, category: "Groceries", paymentMethod: "Credit Card", date: cmDay(14), note: "Household stock-up" },
      { title: "Breakfast Dosa & Coffee", amount: 160, category: "Food", paymentMethod: "Cash", date: cmDay(15), note: "" },
      { title: "Myntra Casual Shirt", amount: 1899, category: "Shopping", paymentMethod: "Credit Card", date: cmDay(17), note: "" },
      { title: "Mobile Postpaid Recharge", amount: 599, category: "Bills", paymentMethod: "UPI", date: cmDay(18), note: "" },
      { title: "Rapido Bike Ride", amount: 95, category: "Transport", paymentMethod: "UPI", date: cmDay(20), note: "" },
      { title: "Fruit Vendor", amount: 220, category: "Groceries", paymentMethod: "Cash", date: cmDay(21), note: "Apples & bananas" },
      { title: "BigBasket Monthly Order", amount: 3150, category: "Groceries", paymentMethod: "Credit Card", date: prevMDate(4), note: "" },
      { title: "Electricity Bill", amount: 2180, category: "Bills", paymentMethod: "UPI", date: prevMDate(6), note: "" },
      { title: "Airtel Broadband", amount: 1179, category: "Bills", paymentMethod: "Credit Card", date: prevMDate(7), note: "" },
      { title: "Swiggy & Zomato Orders", amount: 1620, category: "Food", paymentMethod: "UPI", date: prevMDate(10), note: "" },
      { title: "HP Petrol Pump", amount: 1700, category: "Transport", paymentMethod: "Credit Card", date: prevMDate(12), note: "" },
      { title: "Netflix & Spotify", amount: 618, category: "Bills", paymentMethod: "Credit Card", date: prevMDate(14), note: "" },
      { title: "Auto & Local Transport", amount: 410, category: "Transport", paymentMethod: "Cash", date: prevMDate(16), note: "" },
      { title: "Health Checkup Lab", amount: 1500, category: "Health", paymentMethod: "Credit Card", date: prevMDate(18), note: "" },
      { title: "Weekend Outing & Lunch", amount: 1380, category: "Entertainment", paymentMethod: "UPI", date: prevMDate(21), note: "" },
      { title: "Flipkart Running Shoes", amount: 2899, category: "Shopping", paymentMethod: "Credit Card", date: prevMDate(23), note: "" },
      { title: "Vegetable Market", amount: 490, category: "Groceries", paymentMethod: "Cash", date: prevMDate(26), note: "" }
    ];

    return rows.map((r, i) => ({ id: "seed_" + i, ...r, source: "manual", createdAt: Date.now() - i * 3600000 }));
  }

  global.RupeeData = {
    PAYMENT_METHODS, PM_META, CATEGORIES, CAT_MAP, SAMPLE_VOICE_PHRASES,
    detectCategory, parseVoiceExpense, buildSampleExpenses, toISODate, addDays, todayISO
  };
})(window);
