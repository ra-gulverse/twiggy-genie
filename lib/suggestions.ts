export function mealPrompt(date: Date): [string, string] {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }).format(date),
  );
  if (hour >= 5 && hour < 11)
    return ["Breakfast ideas", "Show me breakfast options under ₹350"];
  if (hour >= 11 && hour < 16)
    return ["Lunch ideas", "Suggest a light lunch under ₹450"];
  if (hour >= 16 && hour < 19)
    return ["Evening snacks", "Find a snack under ₹200"];
  if (hour >= 19 && hour < 22)
    return ["Dinner ideas", "Find a dinner under ₹450"];
  return ["Late-night bites", "Find something under ₹300 within 30 minutes"];
}
export function normalizeRequest(text: string) {
  return text
    .replace(/\b(?:ek|aik)\b/gi, "one")
    .replace(/\b(?:do|2) (?:kar do|kardo)\b/gi, "make it two")
    .replace(/\b(?:teen|3) (?:kar do|kardo)\b/gi, "make it three")
    .replace(/\b(?:order|add) (?:kar do|kardo|karo)\b/gi, "order")
    .replace(
      /\bdo (?=(?:masala |paneer |chicken |idli|dosa|thali|biryani))/gi,
      "two ",
    )

    .replace(/\b(?:teekha|tikha|teekhi|chatpata)\b/gi, "spicy")
    .replace(
      /\b(?:bina|ke bina) (peanut|dairy|soy|egg|gluten|shellfish|tree_nut)s?\b/gi,
      "without $1",
    )
    .replace(
      /\b(peanut|dairy|soy|egg|gluten|shellfish|tree_nut)s? (?:mat dalna|ke bina|nahi chahiye)\b/gi,
      "without $1",
    )
    .replace(/\b(?:mujhe|chahiye|mangwa do)\b/gi, "I want")
    .replace(/\b(\d+) (?:rupaye |rupees )?ke (?:andar|neeche)\b/gi, "under $1")
    .replace(/\b(?:dikhao|batao|suggest karo)\b/gi, "show me");
}
