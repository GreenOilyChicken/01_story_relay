const WORDS = [
  "傻逼",
  "操你",
  "妈的",
  "滚蛋",
  "去死",
  "打死",
  "杀你",
  "废物",
  "蠢货",
  "白痴",
  "脑残",
  "混蛋",
  "婊子",
  "孙子",
];

function normalize(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

const NORMALIZED = WORDS.map(normalize);

export function containsSensitiveWord(text: string) {
  const value = normalize(text);
  return NORMALIZED.some((word) => word.length > 0 && value.includes(word));
}
