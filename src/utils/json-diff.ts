export type JsonDiffChange =
  | { path: string; type: "added"; to: unknown }
  | { path: string; type: "removed"; from: unknown }
  | { path: string; type: "changed"; from: unknown; to: unknown };

export interface JsonDiffResult {
  equal: boolean;
  changes: JsonDiffChange[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function pathKey(base: string, key: string | number): string {
  if (base === "") {
    return String(key);
  }
  return typeof key === "number" ? `${base}[${key}]` : `${base}.${key}`;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (typeof a !== typeof b) {
    return false;
  }
  if (a === null || b === null) {
    return a === b;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return false;
    }
    return a.every((item, i) => valuesEqual(item, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) {
      if (!valuesEqual(a[key], b[key])) {
        return false;
      }
    }
    return true;
  }
  return false;
}

function diffAt(
  left: unknown,
  right: unknown,
  path: string,
  changes: JsonDiffChange[],
): void {
  if (valuesEqual(left, right)) {
    return;
  }

  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    for (const key of keys) {
      const next = pathKey(path, key);
      const hasLeft = Object.prototype.hasOwnProperty.call(left, key);
      const hasRight = Object.prototype.hasOwnProperty.call(right, key);

      if (!hasLeft) {
        changes.push({ path: next, type: "added", to: right[key] });
      } else if (!hasRight) {
        changes.push({ path: next, type: "removed", from: left[key] });
      } else {
        diffAt(left[key], right[key], next, changes);
      }
    }
    return;
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    const max = Math.max(left.length, right.length);
    for (let i = 0; i < max; i++) {
      const next = pathKey(path, i);
      if (i >= left.length) {
        changes.push({ path: next, type: "added", to: right[i] });
      } else if (i >= right.length) {
        changes.push({ path: next, type: "removed", from: left[i] });
      } else {
        diffAt(left[i], right[i], next, changes);
      }
    }
    return;
  }

  changes.push({ path: path || "$", type: "changed", from: left, to: right });
}

/** Deep-compare two JSON values and return a path-based diff. */
export function diffJson(left: unknown, right: unknown): JsonDiffResult {
  const changes: JsonDiffChange[] = [];
  diffAt(left, right, "", changes);
  return {
    equal: changes.length === 0,
    changes,
  };
}
