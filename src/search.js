const cache = {};

const escapeRe = (s) => s.replaceAll(/[$^}{)(\[\]\\*+?|]/g, "\\$&");

const regex = (val) => {
  if (val === "#fraction") {
    return String.raw`((0(\.\d+)?)|\.\d+|1(\.0+)?)`;
  }
  if (typeof val === "string") {
    if (val[0] === "#") {
      const c = cache[val.slice(1)];
      if (c) return c;
      const re = regex(spec[val.slice(1)]);
      cache[val.slice(1)] = re;
      return re;
    }
    return escapeRe(val);
  } else if (Array.isArray(val)) {
    switch (val[0]) {
      case "brackets": {
        return regex(val[1]);
      }
      case "oneOf": {
        return `(${val.slice(1).map(regex).join("|")})`;
      }
      case "inOrder": {
        return val.slice(1).map(regex).join("");
      }
      case "oneOrMore": {
        return "(" + regex(val[1]) + ")+";
      }
      case "zeroOrMore": {
        return "(" + regex(val[1]) + ")*";
      }
      case "maybe": {
        return "(" + regex(val[1]) + ")?";
      }
      case "word": {
        return escapeRe(val[1]);
      }
      case "func": {
        switch (val[1]) {
          case "sequence(item,delim)": {
            const i = regex(val[2]);
            const d = regex(val[3]);
            const i2 = regex(val[2]);
            return `(${i}${d})*${i2}`;
          }
          case "bracketSequence(item,delim)": {
            const i = regex(val[2]);
            const d = regex(val[3]);
            const i2 = regex(val[2]);
            const i3 = regex(val[2]);
            return `((\\((${i}${d})+${i2}\\))|${i3})`;
          }
          default:
            throw "unknown func: " + val[1];
        }
      }
      default:
        throw "unexpected array type: " + val[0];
    }
  } else {
    throw "bad val type: " + typeof val;
  }
};

const spec = {
  label: ["func", "sequence(item,delim)", "#sublabel", "-"],
  sublabel: ["inOrder", ["oneOrMore", "#descriptor"], "#identifier"],
  identifier: [
    "oneOf",
    "gender",
    "#attraction",
    ["brackets", ["inOrder", "#attraction", ["word", "gender", ", gender"]]],
  ],
  attraction: [
    "inOrder",
    ["func", "sequence(item,delim)", "#baseAttraction", ["word", "a", ""]],
    ["maybe", ["word", "u", ""]],
    ["word", "al", ""],
  ],
  baseAttraction: [
    "oneOf",
    ["word", "rom", "romantic attraction"],
    ["word", "platon", "platonic attraction"],
    ["word", "sex", "sexual attraction"],
    ["word", "sens", "sensual attraction"],
  ],
  descriptor: [
    "inOrder",
    ["func", "sequence(item,delim)", "#qualifier", ","],
    ["maybe", ["inOrder", "(", "#condition", ")"]],
  ],
  qualifier: ["func", "bracketSequence(item,delim)", "#baseQualifier", ","],
  baseQualifier: [
    "oneOf",
    ["word", "ma", "man/men"],
    ["word", "woma", "woman/women"],
    ["word", "fin", "feminine"],
    ["word", "min", "masculine"],
    ["word", "nin", "androgynous"],
    "null",
    ["word", "enby", "non-binary"],
    ["word", "cass", ""],
    ["word", "an", "lacking/non-existent"],
    ["word", "allo", "existing"],
  ],
  condition: [
    "func",
    "sequence(item,delim)",
    ["oneOf", "#conditionModifier", "#baseCondition"],
    ",",
  ],
  baseCondition: [
    "oneOf",
    "#fraction",
    ["word", "noct", "at night"],
    ["word", "di", "during the day"],
    "spike",
    "fluid",
    "flux",
    ["word", "recipro", "when reciprocated"],
  ],
  conditionModifier: [
    "brackets",
    [
      "inOrder",
      [
        "func",
        "bracketSequence(item,delim)",
        [
          "oneOf",
          ["word", "pre", "before"],
          ["word", "peri", "during"],
          ["word", "post", "after"],
          ["word", "a", "not"],
        ],
        ",",
      ],
      [
        "func",
        "bracketSequence(item,delim)",
        ["oneOf", "#attraction", "#baseCondition"],
        ",",
      ],
    ],
  ],
  "sequence(item,delim)": [
    "inOrder",
    ["zeroOrMore", ["inOrder", ".item", ".delim"]],
    ".item",
  ],
  "bracketSequence(item,delim)": [
    "oneOf",
    [
      "brackets",
      [
        "inOrder",
        "(",
        ["oneOrMore", ["inOrder", ".item", ".delim"]],
        ")",
        ".item",
      ],
    ],
    ".item",
  ],
  fraction: ["descriptor", "Some decimal number between 0 and 1"],
};

const parseSequence = (item, delim, brackets) => (input) => {
  if (brackets) input = input.replace(/^\((.+?)\)$/, "$1");
  const re = new RegExp("(" + regex(item) + `)(?:${delim}|$)`, "gi");
  const matches = [];
  while (true) {
    const match = re.exec(input);
    if (match === null) return matches.join(delim === '-' ? ';<br>' : ", ");
    matches.push(parsePart(item, match[1]));
  }
};

const labelRe = new RegExp("^" + regex(spec.label) + "$", "i");

const parsePart = (val, input) => {
  console.log(val, input);
  if (typeof val === "string") {
    if (val[0] === "#") {
      return parsePart(spec[val.slice(1)], input);
    }
    return input;
  }
  if (!Array.isArray(val)) throw "non-array value: " + val;
  switch (val[0]) {
    case "oneOf": {
      for (const opt of val.slice(1)) {
        if (new RegExp("^" + regex(opt) + "$", "i").test(input)) {
          return parsePart(opt, input);
        }
      }
      throw "didn't match any option";
    }
    case "inOrder": {
      let out = "";
      let i = 2;
      for (const item of val.slice(1)) {
        const re = new RegExp(
          "^" + regex(item) + (i === val.length ? "$" : ""),
          "ig"
        );
        let exec = re.exec(input);
        out += parsePart(item, exec[0]) + " ";
        input = input.slice(re.lastIndex);
        i++;
      }
      return out;
    }
    case "brackets": {
      return parsePart(val[1], input);
    }
    case "oneOrMore": {
      return parseSequence(val[1], "")(input);
    }
    case "zeroOrMore": {
      if (input !== "") {
        return parseSequence(val[1], "")(input);
      }
    }
    case "func": {
      switch (val[1]) {
        case "sequence(item,delim)": {
          return parseSequence(val[2], val[3])(input);
        }
        case "bracketSequence(item,delim)": {
          return parseSequence(val[2], val[3], true)(input);
        }
      }
      throw "unknown : " + val[0];
    }
    case "word": {
      return val[2];
    }
    case "maybe": {
      if (input !== "") {
        return parsePart(val[1], input);
      }
      return "";
    }
    default:
      throw "unknown array type: " + val[0];
  }
};

export function parseLabel(label) {
  if (!labelRe.test(label)) {
    return 'Invalid SQONS label. Check <a href="/sqons/spec.html">the spec</a> for how form SQONS labels.';
  }
  return parsePart(spec.label, label)
    .replaceAll(/\s+(,|\)|;)/g, "$1")
    .replaceAll(/\(\s+/g, "(");
}
