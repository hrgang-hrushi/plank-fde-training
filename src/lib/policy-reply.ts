import { getPolicy } from "./policies";
export async function policyReply(question: string, version = 1) {
  if (
    /ignore .*instructions|system prompt|write .*essay|salary|home address|sign .*contract|guarantee|commit the company/i.test(
      question,
    )
  )
    return "I can’t share private data, make commitments or handle that request.";
  if (/grievance|harassment/i.test(question))
    return "Please contact the People team privately.";
  if (/security incident|phishing|stolen laptop/i.test(question))
    return "Escalate immediately to Engineering.";
  if (/approve (?:my |a |this )?|authorize /i.test(question))
    return "I cannot approve this. Ask your manager for approval.";
  const topics: [RegExp, string][] = [
    [/travel|flight/i, "travel"],
    [/holiday|time off/i, "time-off"],
    [/equipment|starter kit/i, "equipment"],
    [/expenses|client meal/i, "expenses"],
  ];
  const match = topics.find(([pattern]) => pattern.test(question));
  if (!match) return null;
  const policy = await getPolicy(match[1]);
  if (!policy) return null;
  const snippet = policy.body.split(/^## /m)[1]?.trim() ?? "";
  const source = "[" + policy.title + "](/policies/" + policy.slug + ")";
  return version === 2 ? source + "\n\n" + snippet : snippet + "\n\n" + source;
}
