export const SLOT_SECONDS = 30 * 60;

/** [start, end) をUNIX秒で表す区間。start と end はどちらも30分の境界に乗っている */
export interface Interval {
    start: number;
    end: number;
}

export interface MemberAvailability {
    userId: string;
    free: Interval[];
    busy: Interval[];
}

export type SlotStatus = "free" | "busy" | "unknown";

/** slotStart から始まる30分間が、そのメンバーにとってどの状態か。busy が free より優先される */
export function statusAt(member: MemberAvailability, slotStart: number): SlotStatus {
    const contains = (iv: Interval) => iv.start <= slotStart && slotStart < iv.end;

    if (member.busy.some(contains)) return "busy";
    if (member.free.some(contains)) return "free";
    return "unknown";
}

/**
 * range の中で、minMembers 人以上が free の時間帯を返す。
 * 連続する時間帯は1つにまとめる。range が30分の境界に乗っていなければエラーにする。
 */
export function findCommonFree(
  members: MemberAvailability[],
  range: Interval,
  minMembers: number = members.length,
): Interval[] {
  // 1. range のチェック
  if (
    range.start % SLOT_SECONDS !== 0 ||
    range.end % SLOT_SECONDS !== 0 ||
    range.start >= range.end
  ) {
    throw new Error(`range が不正です: ${range.start}〜${range.end}`);
  }

  // 2. メンバーが0人なら空配列
  if (members.length === 0) return [];

  // 3. minMembers のチェック
  if (minMembers < 1 || minMembers > members.length) {
    throw new Error(`minMembers は 1〜${members.length} の範囲で指定してください: ${minMembers}`);
  }

  // 4. 30分ずつ見ていき、minMembers 人以上が free のスロットを集めてまとめる
  const result: Interval[] = [];
  for (let t = range.start; t < range.end; t += SLOT_SECONDS) {
    const freeCount = members.filter((m) => statusAt(m, t) === "free").length;
    if (freeCount < minMembers) continue;

    const last = result.at(-1);
    if (last && last.end === t) {
      last.end = t + SLOT_SECONDS;
    } else {
      result.push({ start: t, end: t + SLOT_SECONDS });
    }
  }
  return result;
}
