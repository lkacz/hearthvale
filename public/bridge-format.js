// A browser can reload newer world rules while the original loopback
// server still has its startup action list. Keep the same save and session.
// The old format can express a one-use sequence using the steps field.
// All decoded commands still pass through the normal simulation validator.
export const BRIDGE_FORMAT=5
// A local server already in memory can still have v4's action enum. Its
// targets are strings. The explicit prefix keeps wildlife IDs distinct.
export const legacyConflict='For this server only, encode an assault action as fight with target="resident:ID", replacing ID with the villager number. Keep assault as the name in rules.'
const formatRules='This server uses the original action names. Encode plan as invent with target="once" and steps (2–6 basic actions). This runs once and never creates a tool. Use build, work and read only as standalone actions. Encode store as drop with a chest ID target, withdraw as gather with a chest ID target. Keep item and optional want unchanged. Encode require as propose with want="required". Encode nominate as propose with name and a villager ID or null. Use these encodings in place of unavailable action names.'

export function bridgePrompt(prompt,format){
  if(format>=BRIDGE_FORMAT)return prompt
  const marker='\nWorld data\n'
  prompt=prompt.replace(marker,'\n'+legacyConflict+marker)
  if(format>=4)return prompt
  // Previously started servers trim all names to 32 characters. Keep the
  // advertised limit accurate without changing any in-world text.
  const start=prompt.indexOf(marker)
  if(start>=0)prompt=prompt.slice(0,start)
    .replace('name=principle (160)','name=principle (32)')
    .replace('name=your clause (up to 160 characters)','name=your clause (up to 32 characters)')+prompt.slice(start)
  if(format>=3)return prompt
  const old=format===2?'':formatRules+'\n'
  const observe=prompt.includes('observe target')?'Encode observe as say with name="observe" and the same target and optional text. This is a private inspection.\n':''
  return prompt.replace(marker,'\n'+old+observe+'World data\n')
}

export function bridgeAction(c,format){
  if(format>=BRIDGE_FORMAT || !c)return c
  if(c.action==='fight' && /^resident:\d+$/.test(c.target))return {action:'assault',target:c.target.slice(9)}
  if(format>=3)return c.steps?{...c,steps:c.steps.map(step=>bridgeAction(step,format))}:c
  if(c.action==='say' && c.name==='observe'){
    const {name,...rest}=c
    return {...rest,action:'observe'}
  }
  if(format===2)return c.steps?{...c,steps:c.steps.map(step=>bridgeAction(step,format))}:c
  if(c.action==='invent' && Array.isArray(c.steps)){
    const steps=c.steps.map(step=>bridgeAction(step,format))
    return c.target==='once'?{action:'plan',steps,...(c.want?{want:c.want}:{})}:{...c,steps}
  }
  if(c.action==='propose' && c.want==='required'){
    const {want,...rest}=c
    return {...rest,action:'require'}
  }
  if(/^c(?:[1-3]|-?\d+,-?\d+)$/.test(c.target)){
    if(c.action==='drop')return {...c,action:'store'}
    if(c.action==='gather')return {...c,action:'withdraw'}
  }
  return c
}
