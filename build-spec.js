const fs = require("fs");
require("json5/lib/register");
const spec = require("./spec.json5");
const JSON5 = require("json5");

const template = fs.readFileSync("./spec-template.html", "utf-8");
let specStr = "";

const strHtml = (str) =>
  str[0] === "#"
    ? `<em><a href="${str}" class="hidden-link">${str.slice(1)}</a></em>`
    : str[0] === "."
    ? `<em>${str.slice(1)}</em>`
    : `"${str}"`;

const arrayHtml = (arr) => {
  switch (arr[0]) {
    case "oneOrMore": {
      return `( ${html(arr[1])} )<sup>+</sup>`;
    }
    case "zeroOrMore": {
      return `( ${html(arr[1])} )<sup>*</sup>`;
    }
    case "maybe": {
      return `( ${html(arr[1])} )<sup>?</sup>`;
    }

    case "brackets": {
      return `( ${html(arr[1])} )`;
    }
    case "oneOf": {
      return '<br>&nbsp;&nbsp;&nbsp;&nbsp;' + arr.slice(1).map(html).join("<br>&nbsp;&nbsp;&nbsp;&nbsp;| ");
    }
    case "inOrder": {
      return arr.slice(1).map(html).join("&ensp;");
    }
    case "descriptor": {
      return `<em style="color: initial">${arr[1]}</em>`;
    }
    case "func": {
      return `<em><a href="#${arr[1]}" class="hidden-link">${
        arr[1].split("(")[0]
      }</a>(</em>${arr.slice(2).map(html).join(", ")}<em>)</em>`;
    }
    case "word": {
      return `${strHtml(arr[1])} <em style="color: initial">${arr[2]}</em>`;
    }
    default: {
      throw "unexpected array type: " + arr[0];
    }
  }
};

const html = (value) => {
  if (typeof value === "string") {
    return strHtml(value);
  } else if (Array.isArray(value)) {
    return arrayHtml(value);
  } else {
    throw "unexpected value type";
  }
};

for (const [key, value] of Object.entries(spec)) {
  specStr += `<p><em id="${key}"><a href="#${key}" class="hidden-link">${key}</a></em> := ${html(
    value
  )}</p>`;
}

const htmlStr = template.replace("<!-- spec goes here -->", specStr);
fs.writeFileSync("./src/spec.html", htmlStr, "utf-8");

fs.writeFileSync(
  "./src/search.js",
  fs
    .readFileSync("./src/search.js", "utf-8")
    .replace(/spec = \{.+?\};/, `spec = ${JSON5.stringify(spec)};`),
  "utf-8"
);
