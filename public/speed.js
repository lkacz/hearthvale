// Checked 15 Dec 2026. A listed rate does not grant access. The signed-in
// model catalogue separately determines whether Fast can be requested.
// https://learn.chatgpt.com/docs/pricing?codex-pricing-speed=fast#speed-multipliers
const includedRates={
  'gpt-6.3-astra':2,
  'gpt-6.2-astra':2,
  'gpt-6.2-sol':2,
  'gpt-6.1-sol':2.5,
  'gpt-6.1-terra':2.5,
  'gpt-6-astra':2.5,
  'gpt-6-sol':2.5,
  'gpt-6-luna':2.5,
}

export function fastRates(model,plan,at=Date.now()){
  if(!Object.hasOwn(includedRates,model))return
  // Older accounts may still use the former name of ChatGPT Business.
  const business=typeof plan==='string' && ['business','team'].includes(plan.toLowerCase())
  if(business && at<Date.UTC(2027,0,1))return {included:1,credits:1}
  return {included:includedRates[model],credits:2}
}
