const SEP = ":";
const MAX_LENGTH = 100; // Discord の上限

/** "種類:引数1:引数2" の形の customId を作る */
export function buildCustomId(kind: string, ...args: (string | number)[]): string {
  const parts = [kind, ...args.map(String)];
  if (parts.some((p) => p === "" || p.includes(SEP))) {
    throw new Error(`customId の各部分は空でなく、"${SEP}" を含まないこと: ${parts.join(" | ")}`);
  }
  const id = parts.join(SEP);
  if (id.length > MAX_LENGTH) {
    throw new Error(`customId が ${MAX_LENGTH} 文字を超えています: ${id}`);
  }
  return id;
}

/** customId を種類と引数に分ける */
export function parseCustomId(id: string): { kind: string; args: string[] } {
  const [kind = "", ...args] = id.split(SEP);
  return { kind, args };
}
