/** A small arithmetic parser: no eval, identifiers, or side effects. */
export function calculate(expression: string): number {
  let position = 0;
  const input = expression.replace(/\s+/g, "");
  function take(char: string): boolean {
    if (input[position] !== char) return false;
    position++;
    return true;
  }
  function primary(): number {
    if (take("(")) {
      const value = sum();
      if (!take(")")) throw new Error("Missing closing parenthesis.");
      return value;
    }
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(
      input.slice(position),
    );
    if (!match)
      throw new Error(`Expected a number at position ${position + 1}.`);
    position += match[0].length;
    return Number(match[0]);
  }
  function unary(): number {
    if (take("+")) return unary();
    if (take("-")) return -unary();
    return power();
  }
  function power(): number {
    const left = primary();
    return take("^") ? left ** unary() : left;
  }
  function product(): number {
    let value = unary();
    while (true) {
      if (take("*")) value *= unary();
      else if (take("/")) value /= unary();
      else if (take("%")) value %= unary();
      else break;
    }
    return value;
  }
  function sum(): number {
    let value = product();
    while (true) {
      if (take("+")) value += product();
      else if (take("-")) value -= product();
      else break;
    }
    return value;
  }
  const result = sum();
  if (position !== input.length)
    throw new Error(`Unexpected character at position ${position + 1}.`);
  if (!Number.isFinite(result))
    throw new Error("Calculation did not produce a finite number.");
  return result;
}
