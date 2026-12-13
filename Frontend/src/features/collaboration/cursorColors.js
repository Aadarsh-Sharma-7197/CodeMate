const PALETTE = [
  "#58A6FF",
  "#3FB950",
  "#D29922",
  "#BC8CFF",
  "#F78166",
  "#79C0FF",
  "#FFA657",
  "#56D364",
];

export function getUserColor(userId = "") {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}
