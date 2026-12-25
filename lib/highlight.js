// Syntax highlighting for code blocks.
//
// Emits the same short CSS classes as Rouge (`k`, `s1`, `nb`, `nt`, …) so the
// grayscale theme in styles/_syntax.scss applies unchanged. Each language is a
// small state machine of regex rules, tried in order at the current position;
// adjacent tokens of the same type are merged, as Rouge does.
//
// Supported: bash/sh/shell/zsh, sql, html/xml, http. Anything else is printed
// as plain (escaped) text — still styled as a code block, just not coloured.

export const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Token types → Rouge CSS class. `null` = plain text (no <span>).
const T = {
  text: null,
  comment: "c",
  keyword: "k",
  keywordDecl: "kd",
  builtin: "nb",
  name: "n",
  variable: "nv",
  attr: "na",
  tag: "nt",
  func: "nf",
  namespace: "nn",
  exception: "nc",
  entity: "ni",
  operator: "o",
  punct: "p",
  number: "m",
  integer: "mi",
  string: "s",
  stringSingle: "s1",
  stringDouble: "s2",
  stringEscape: "se",
  stringBacktick: "sb",
  commentPreproc: "cp",
  error: "err",
};

/**
 * Run a lexer definition over `code`.
 * A rule is [regex, token | (match) => [[token, text], …], action?]
 * where action is a state name to push, "#pop", or a function(stack, match).
 */
function lex(def, code) {
  const out = [];
  const push = (type, text) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last[0] === type) last[1] += text;
    else out.push([type, text]);
  };
  const compiled = {};
  for (const [state, rules] of Object.entries(def)) {
    compiled[state] = rules.map(([re, tok, action]) => [
      new RegExp(re.source, re.flags.replace("g", "") + "y"),
      tok,
      action,
    ]);
  }
  const stack = ["root"];
  let pos = 0;
  outer: while (pos < code.length) {
    const rules = compiled[stack[stack.length - 1]];
    for (const [re, tok, action] of rules) {
      re.lastIndex = pos;
      const m = re.exec(code);
      if (!m || (m[0] === "" && !action)) continue;
      if (typeof tok === "function") for (const [t, s] of tok(m)) push(t, s);
      else push(tok, m[0]);
      pos += m[0].length;
      if (typeof action === "function") action(stack, m);
      else if (action === "#pop") { if (stack.length > 1) stack.pop(); }
      else if (action) stack.push(action);
      continue outer;
    }
    // No rule matched: emit one char as an error token, like Rouge does.
    push("error", code[pos]);
    pos += 1;
  }
  return out;
}

function format(tokens) {
  return tokens
    .map(([type, text]) => {
      const cls = T[type];
      return cls ? `<span class="${cls}">${escapeHtml(text)}</span>` : escapeHtml(text);
    })
    .join("");
}

// ── Shell (port of Rouge's Shell lexer, the parts that matter for writeups)
const SH_KEYWORDS = "if fi else while do done for then return function select continue until esac elif in".split(" ");
const SH_BUILTINS = (
  "alias bg bind break builtin caller cd command compgen complete declare dirs disown enable eval exec exit export " +
  "false fc fg getopts hash help history jobs let local logout mapfile popd pushd pwd read readonly set shift shopt " +
  "source suspend test time times trap true type typeset ulimit umask unalias unset wait cat tac nl od base32 base64 " +
  "fmt pr fold head tail split csplit wc sum cksum b2sum md5sum sha1sum sha224sum sha256sum sha384sum sha512sum sort " +
  "shuf uniq comm ptx tsort cut paste join tr expand unexpand ls dir vdir dircolors cp dd install mv rm shred link ln " +
  "mkdir mkfifo mknod readlink rmdir unlink chown chgrp chmod touch df du stat sync truncate echo printf yes expr tee " +
  "basename dirname pathchk mktemp realpath stty printenv tty id logname whoami groups users who date arch nice " +
  "nohup sleep timeout chroot env kill uname hostname factor numfmt seq"
).split(" ");
const alt = (words) => words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");

const shInterp = [
  [/\\$/, "stringEscape"],
  [/\\./, "stringEscape"],
  [/\$\(\(/, "keyword", "math"],
  [/\$\(/, "keyword", "paren"],
  [/\$\{#?/, "keyword", "curly"],
  [/\$[#$*@?!-]?\w*/, "variable"],
];
const shBasic = [
  [/#.*$/m, "comment"],
  [new RegExp(`\\b(?:${alt(SH_KEYWORDS)})\\s*\\b`), "keyword"],
  [/\bcase\b/, "keyword"],
  [new RegExp(`\\b(?:${alt(SH_BUILTINS)})\\s*\\b(?!\\.|-)`), "builtin"],
  [/[.](?=\s)/, "builtin"],
  [/(\b\w+)(=)/, (m) => [["variable", m[1]], ["operator", m[2]]]],
  [/[\[\]{}()!=>]/, "operator"],
  [/&&|\|\|/, "operator"],
  [/<<</, "operator"],
];
const shData = [
  [/\s+/, "text"],
  [/\\./, "stringEscape"],
  [/\$?"/, "stringDouble", "dq"],
  [/\$'(?:\\\\|\\[0-7]+|\\.|[^'\\])*'/, "stringSingle"],
  [/'[^']*'/, "stringSingle"],
  [/\*/, "keyword"],
  [/;/, "punct"],
  [/--?[\w-]+/, "tag"],
  [/[^=*\s{}()$"'`;\\<]+/, "text"],
  [/\d+(?= |$)/, "number"],
  [/</, "text"],
];
const SHELL = {
  root: [...shBasic, [/`/, "stringBacktick", "backticks"], ...shData, ...shInterp],
  dq: [
    [/"/, "stringDouble", "#pop"],
    [/(?:\\\\|\\[0-7]+|\\.|[^"\\$])+/, "stringDouble"],
    ...shInterp,
  ],
  curly: [
    [/\}/, "keyword", "#pop"],
    [/:-/, "keyword"],
    [/\w+/, "variable"],
    [/[^}:"'`$\\]+/, "punct"],
    [/:/, "punct"],
    ...shInterp,
  ],
  paren: [[/\)/, "keyword", "#pop"], ...shBasic, ...shData, ...shInterp],
  math: [
    [/\)\)/, "keyword", "#pop"],
    [/[-+*/%^|&!]|\*\*|\|\|/, "operator"],
    [/\d+(#\w+)?/, "number"],
    ...shBasic, ...shData, ...shInterp,
  ],
  backticks: [[/`/, "stringBacktick", "#pop"], ...shBasic, ...shData, ...shInterp],
};

// ── SQL (port of Rouge's SQL lexer)
const SQL_TYPES = new Set(
  ("BIGINT BINARY BIT BLOB BOOLEAN CHAR CHARACTER DATE DATETIME DEC DECIMAL DOUBLE FLOAT INT INTEGER INTERVAL " +
    "LONGBLOB LONGTEXT MEDIUMBLOB MEDIUMINT MEDIUMTEXT NCHAR NUMERIC NVARCHAR REAL SMALLINT TEXT TIME TIMESTAMP " +
    "TINYBLOB TINYINT TINYTEXT VARBINARY VARCHAR YEAR").split(" ")
);
const SQL_KEYWORDS = new Set(
  ("ABSOLUTE ACTION ADD AFTER ALL ALTER ANALYZE AND ANY ARE AS ASC ASSERTION AT AUTHORIZATION AUTO_INCREMENT AVG " +
    "BEFORE BEGIN BETWEEN BOTH BY CALL CASCADE CASCADED CASE CAST CATALOG CHECK CLOSE COALESCE COLLATE COLLATION " +
    "COLUMN COMMIT CONCAT CONNECT CONNECTION CONSTRAINT CONSTRAINTS CONTINUE CONVERT CORRESPONDING COUNT CREATE " +
    "CROSS CURRENT CURRENT_DATE CURRENT_TIME CURRENT_TIMESTAMP CURRENT_USER CURSOR DATABASE DATABASES DAY " +
    "DEALLOCATE DECLARE DEFAULT DEFERRABLE DEFERRED DELETE DESC DESCRIBE DESCRIPTOR DIAGNOSTICS DISCONNECT " +
    "DISTINCT DOMAIN DROP DUMPFILE ELSE END ESCAPE EXCEPT EXCEPTION EXEC EXECUTE EXISTS EXPLAIN EXTERNAL EXTRACT " +
    "FALSE FETCH FIRST FOR FOREIGN FOUND FROM FULL FUNCTION GET GLOBAL GO GOTO GRANT GROUP GROUP_CONCAT HAVING " +
    "HOUR IDENTITY IF IFNULL IGNORE IMMEDIATE IN INDEX INDICATOR INFILE INITIALLY INNER INPUT INSENSITIVE INSERT " +
    "INTERSECT INTO IS ISOLATION JOIN KEY LANGUAGE LAST LEADING LEFT LEVEL LIKE LIMIT LOAD LOCAL LOWER MATCH MAX " +
    "MIN MINUTE MODULE MONTH NAMES NATIONAL NATURAL NEXT NO NOT NULL NULLIF OCTET_LENGTH OF OFFSET ON ONLY OPEN " +
    "OPTION OR ORDER OUTER OUTFILE OUTPUT OVERLAPS PAD PARTIAL POSITION PRECISION PREPARE PRESERVE PRIMARY PRIOR " +
    "PRIVILEGES PROCEDURE PUBLIC READ REFERENCES RELATIVE REPLACE RESTRICT REVOKE RIGHT ROLLBACK ROWS SCHEMA " +
    "SCROLL SECOND SECTION SELECT SESSION SESSION_USER SET SHOW SIZE SLEEP SOME SPACE SQL SQLCODE SQLERROR " +
    "SQLSTATE SUBSTRING SUM SYSTEM_USER TABLE TABLES TEMPORARY THEN TIMEZONE_HOUR TIMEZONE_MINUTE TO TRAILING " +
    "TRANSACTION TRANSLATE TRANSLATION TRIGGER TRIM TRUE TRUNCATE UNION UNIQUE UNKNOWN UPDATE UPPER USAGE USE " +
    "USER USING VALUE VALUES VERSION VIEW WHEN WHENEVER WHERE WITH WORK WRITE ZONE").split(" ")
);
const SQL = {
  root: [
    [/\s+/, "text"],
    [/--.*/, "comment"],
    [/\/\*/, "comment", "mlc"],
    [/\d+/, "integer"],
    [/'/, "stringSingle", "sq"],
    [/"/, "variable", "dq"],
    [/`/, "variable", "bq"],
    [/\w+/, (m) => {
      const w = m[0].toUpperCase();
      return [[SQL_TYPES.has(w) ? "builtin" : SQL_KEYWORDS.has(w) ? "keyword" : "name", m[0]]];
    }],
    [/[+*/<>=~!@#%&|?^-]/, "operator"],
    [/[;:()\[\]{},.]/, "punct"],
  ],
  mlc: [[/\*\//, "comment", "#pop"], [/[^*]+|\*/, "comment"]],
  sq: [[/\\./, "stringEscape"], [/''/, "stringEscape"], [/'/, "stringSingle", "#pop"], [/[^\\']+/, "stringSingle"]],
  dq: [[/\\./, "stringEscape"], [/""/, "stringEscape"], [/"/, "variable", "#pop"], [/[^\\"]+/, "variable"]],
  bq: [[/\\./, "stringEscape"], [/``/, "stringEscape"], [/`/, "variable", "#pop"], [/[^\\`]+/, "variable"]],
};

// ── HTML / XML (simplified port of Rouge's HTML lexer)
const HTML = {
  root: [
    [/[^<&]+/, "text"],
    [/&\S*?;/, "entity"],
    [/<!DOCTYPE[\s\S]*?>/i, "commentPreproc"],
    [/<!\[CDATA\[[\s\S]*?\]\]>/, "commentPreproc"],
    [/<!--[\s\S]*?-->/, "comment"],
    [/<\?[\s\S]*?\?>/, "commentPreproc"],
    [/<\/\s*[\w:-]+\s*>/, "tag"],
    [/<\s*[\w:-]+/, "tag", "tag"],
    [/[<&]/, "text"],
  ],
  tag: [
    [/\s+/, "text"],
    [/[\w.:-]+\s*=\s*/, "attr", "attr"],
    [/[\w:-]+/, "attr"],
    [/\/?\s*>/, "tag", "#pop"],
  ],
  attr: [
    [/"[^"]*"/, "string", "#pop"],
    [/'[^']*'/, "string", "#pop"],
    [/[^\s>]+/, "string", "#pop"],
  ],
};

// ── HTTP messages (port of Rouge's HTTP lexer; bodies stay plain)
const HTTP_METHODS = "GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE|CONNECT";
const HTTP = {
  root: [
    [
      new RegExp(`(${HTTP_METHODS})( +)([^ ]+)( +)(HTTP)(/)(1\\.[01]|2|3)(\\r?\\n|$)`),
      (m) => [["func", m[1]], ["text", m[2]], ["namespace", m[3]], ["text", m[4]],
        ["keywordDecl", m[5]], ["operator", m[6]], ["number", m[7]], ["text", m[8]]],
      "headers",
    ],
    [
      /(HTTP)(\/)(1\.[01]|2|3)( +)(\d{3})( *)([^\r\n]*)(\r?\n|$)/,
      (m) => [["keywordDecl", m[1]], ["operator", m[2]], ["number", m[3]], ["text", m[4]],
        ["integer", m[5]], ["text", m[6]], ["exception", m[7]], ["text", m[8]]],
      "headers",
    ],
    [/[\s\S]+/, "text"],
  ],
  headers: [
    [
      /([^\s:]+)( *)(:)( *)([^\r\n]*)(\r?\n|$)/,
      (m) => [["attr", m[1]], ["text", m[2]], ["punct", m[3]], ["text", m[4]], ["string", m[5]], ["text", m[6]]],
    ],
    [/\r?\n/, "text", "body"],
  ],
  body: [[/[\s\S]+/, "text"]],
};

const LEXERS = {
  bash: SHELL, sh: SHELL, shell: SHELL, zsh: SHELL,
  sql: SQL,
  html: HTML, xml: HTML,
  http: HTTP,
};

/** Highlight `code` as `lang`. Returns HTML; unknown languages come back escaped. */
export function highlight(code, lang) {
  const def = LEXERS[lang];
  return def ? format(lex(def, code)) : escapeHtml(code);
}
