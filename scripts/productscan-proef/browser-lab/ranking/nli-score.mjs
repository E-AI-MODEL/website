// Laboratory rule fixed before running: rank only if an explicit fact is likely
// entailed and the alternative evidence classes are not similarly supported.
export function chooseEntailed(scores){
  if(!Array.isArray(scores)||scores.length!==4||scores.some(x=>!Number.isFinite(x[1])))return null;
  const [a,b]=[...scores].sort((a,b)=>b[1]-a[1]);
  return a[1]>=0.8&&a[1]-b[1]>=0.15?a[0]:null;
}
