// ==========================================================
// 01. ASSESSMENT CONFIGURATION
// ==========================================================

var Q = {
  phq9: {
    title: "Depression Screening",
    tool: "Depression",
    max: 24,
    col: "var(--dep)",
    grad: "#7c3aed",

    cats: [
      "Hopelessness and helplessness",
      "Feeling bad about something",
      "Less interest in pleasure",
      "Mind in a negative state"
    ],

    qs: [
      "Have you ever wanted to be on your own more",
      "Have you cried a lot lately",
      "Have you felt like you let people down",
      "Have you felt like you let yourself down",
      "Have you ever wanted to stay at home and still felt bored",
      "Have you ever not wanted to do your favourite hobbies anymore",
      "Have you ever wanted to end your life",
      "Have you wanted to harm yourself"
    ],

    bands: [
      [0, 5, "Minimal"],
      [6, 11, "Moderate"],
      [12, 17, "Severely moderate"],
      [18, 24, "Severe"]
    ]
  },

  gad7: {
    title: "Anxiety Screening",
    tool: "Anxiety",
    max: 24,
    col: "var(--anx)",
    grad: "#0369a1",

    cats: [
      "Physical shift",
      "Excessive fear and worry",
      "Panic attack",
      "Feeling restless"
    ],

    qs: [
      "Do you felt your mouth dry lately",
      "Have you had shaky hands without a reason",
      "Have you ever worried something bad will happen to yourself or someone else",
      "Have you ever not felt safe lately",
      "Have you ever had difficulty breathing",
      "Have you ever had your heart beating fast without physical activity",
      "Have you have been fidgeting a lot lately",
      "Do you found it hard to sit still"
    ],

    bands: [
      [0, 5, "Minimal"],
      [6, 11, "Moderate"],
      [12, 17, "Severely moderate"],
      [18, 24, "Severe"]
    ]
  }
};


// Definitions shown under a question (key = symptom code in SYMS)

var DEFS = {
  fidget:
    "Fidgeting means making small, repeated movements, often without noticing, especially when you feel nervous or restless. For example: tapping your fingers or feet, shaking your leg, playing with a pen or your hair, or shifting in your seat."
};


// ==========================================================
// 02. ANSWER CHOICES, COLORS & RECOMMENDATIONS
// ==========================================================

var CH = [
  "Not at all",
  "Several days",
  "More than half the days",
  "Nearly every day"
];

var PAL = [
  "#34d399",
  "#f5b031",
  "#fb923c",
  "#f8635a",
  "#f43f7a"
];

var REC = {
  Minimal:
    "Your answers suggest only mild signs. Keep up healthy routines such as regular sleep, movement and time with people you trust.",

  Moderate:
    "Symptoms at this level can affect daily life. Consider speaking with a counsellor, psychologist or doctor for a proper assessment.",

  "Severely moderate":
    "Please consider booking an appointment with a mental health professional soon to discuss how you have been feeling.",

  Severe:
    "Please reach out to a mental health professional or doctor as soon as you can. You do not have to handle this alone."
};


// ==========================================================
// 03. FORWARD-CHAINING INFERENCE ENGINE
// RULES R1-R24
// ==========================================================

var CAT = {
  dep: [
    "hopeless",
    "feelbad",
    "interest",
    "negative"
  ],

  anx: [
    "physical",
    "fear",
    "panic",
    "restless"
  ]
};

var SYMS = {
  dep: [
    "alone",
    "cried",
    "letpeople",
    "letself",
    "stayhome",
    "nohobby",
    "endlife",
    "harmself"
  ],

  anx: [
    "mouth",
    "shaky",
    "worried",
    "unsafe",
    "breath",
    "heart",
    "fidget",
    "sit"
  ]
};

var DK = {
  dep: "phq9",
  anx: "gad7"
};

var RULES = [];


// Generate R1-R4, R6-R9 and R5, R10
["dep", "anx"].forEach(function (d, di) {
  var q = Q[DK[d]];
  var b = di ? 6 : 1;

  CAT[d].forEach(function (c, i) {
    RULES.push({
      id: "R" + (b + i),

      all: [
        "sym:" + SYMS[d][2 * i],
        "sym:" + SYMS[d][2 * i + 1],
        "sum:" + c
      ],

      then: "ind:" + c,
      else: "notind:" + c,

      txt: q.cats[i] + " is indicated"
    });
  });

  RULES.push({
    id: "R" + (di ? 10 : 5),

    any: CAT[d].map(function (c) {
      return "ind:" + c;
    }),

    then: "rel:" + d,
    else: "notrel:" + d,

    txt:
      "Related to " +
      (di ? "anxiety" : "depression") +
      " symptoms"
  });
});


// R11-R13: Classification rules

RULES.push(
  {
    id: "R11",
    all: ["rel:dep"],
    then: "class:dep",
    txt: "Result classified depression related"
  },

  {
    id: "R12",
    all: ["rel:anx"],
    then: "class:anx",
    txt: "Result classified anxiety related"
  },

  {
    id: "R13",
    all: ["rel:dep", "rel:anx"],
    then: "class:both",
    txt: "Result classified both depression and anxiety related"
  }
);


// R14-R21: Severity rules

["dep", "anx"].forEach(function (d, di) {
  Q[DK[d]].bands.forEach(function (x, i) {
    RULES.push({
      id: "R" + (14 + di * 4 + i),

      any: [
        "class:dep",
        "class:anx",
        "class:both"
      ],

      all: [
        "range:" + d + ":" + x[2]
      ],

      then: "sev:" + d + ":" + x[2],

      txt:
        (di ? "Anxiety" : "Depression") +
        " severity classified as " +
        x[2]
    });
  });
});


// R22-R24: Fallback classification
// Used when no symptom category is indicated in either assessment.
// The domain with the higher total score is chosen; equal totals give both.

RULES.push(
  {
    id: "R22",
    all: ["notrel:dep", "notrel:anx", "cmp:dep"],
    then: "class:dep",
    txt: "No category indicated, depression total is higher: classified depression related"
  },

  {
    id: "R23",
    all: ["notrel:dep", "notrel:anx", "cmp:anx"],
    then: "class:anx",
    txt: "No category indicated, anxiety total is higher: classified anxiety related"
  },

  {
    id: "R24",
    all: ["notrel:dep", "notrel:anx", "cmp:eq"],
    then: "class:both",
    txt: "No category indicated, totals are equal: classified both depression and anxiety related"
  }
);


// Check rule conditions

function holds(r, W) {
  return (
    (!r.all || r.all.every(function (f) {
      return W[f];
    })) &&
    (!r.any || r.any.some(function (f) {
      return W[f];
    }))
  );
}


// Forward-chaining inference

function infer(W) {
  var done = {};
  var log = [];
  var more = true;

  while (more) {
    more = false;

    RULES.forEach(function (r) {
      if (done[r.id]) return;

      if (holds(r, W)) {
        done[r.id] = 1;
        log.push(r);

        if (!W[r.then]) {
          W[r.then] = 1;
          more = true;
        }
      } else if (r.else) {
        done[r.id] = 1;
        W[r.else] = 1;
        more = true;
      }
    });
  }

  return log;
}


// Run the inference engine

function run(a, b) {
  var W = {};
  var A = {
    dep: a,
    anx: b
  };
  var T = {};

  ["dep", "anx"].forEach(function (d) {
    var tot = 0;

    A[d].forEach(function (v, i) {
      tot += v;

      if (v >= 1) {
        W["sym:" + SYMS[d][i]] = 1;
      }
    });

    CAT[d].forEach(function (c, i) {
      if (
        A[d][2 * i] +
        A[d][2 * i + 1] >= 3
      ) {
        W["sum:" + c] = 1;
      }
    });

    Q[DK[d]].bands.forEach(function (x) {
      if (tot >= x[0] && tot <= x[1]) {
        W["range:" + d + ":" + x[2]] = 1;
      }
    });

    T[d] = tot;
  });

  if (T.dep > T.anx) {
    W["cmp:dep"] = 1;
  } else if (T.anx > T.dep) {
    W["cmp:anx"] = 1;
  } else {
    W["cmp:eq"] = 1;
  }

  var log = infer(W);


  // Determine domain results

  function dom(d) {
    var q = Q[DK[d]];
    var sev = null;

    q.bands.forEach(function (x) {
      if (W["sev:" + d + ":" + x[2]]) {
        sev = x[2];
      }
    });

    return {
      tot: T[d],
      on: !!W["rel:" + d],
      sev: sev,

      cats: CAT[d].map(function (c, i) {
        return {
          n: q.cats[i],

          s:
            A[d][2 * i] +
            A[d][2 * i + 1],

          on: !!W["ind:" + c]
        };
      })
    };
  }

  return {
    W: W,
    log: log,

    dep: dom("dep"),
    anx: dom("anx"),

    cls:
      W["class:both"]
        ? "Both depression and anxiety related"
        : W["class:dep"]
          ? "Depression related"
          : W["class:anx"]
            ? "Anxiety related"
            : "Depression related"
  };
}


// ==========================================================
// 04. MENTAL HEALTH TIPS
// ==========================================================

var TIPS = [
  "Keep a regular sleep schedule, even on weekends.",
  "Take a 10-minute walk outside each day.",
  "Write down worries, then set a time later to deal with them.",
  "Reach out to a friend or family member this week.",
  "Try slow breathing: in for 4 counts, out for 6.",
  "Limit late-night screen time and caffeine."
];


// ==========================================================
// 05. STORAGE HELPERS
// ==========================================================

var mem = {};

function ld(k, d) {
  try {
    var v = localStorage.getItem(k);

    return v === null
      ? d
      : JSON.parse(v);
  } catch (x) {
    return mem[k] !== undefined
      ? mem[k]
      : d;
  }
}

function sv(k, v) {
  mem[k] = v;

  try {
    localStorage.setItem(
      k,
      JSON.stringify(v)
    );
  } catch (x) {}
}

function esc(s) {
  return String(s).replace(
    /[&<>"]/g,
    function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;"
      }[c];
    }
  );
}


// ==========================================================
// 06. STATE & UTILITIES
// ==========================================================

var D = 86400000;
var now = Date.now();

var seed = [];

var S = {
  v: "landing",
  u: ld("dx_session", null),
  mode: "login",
  hist: [],
  type: "phq9",
  qi: 0,
  ans: [],
  rec: null,
  ask: false
};


// Load assessment history

function loadH() {
  S.hist = S.u
    ? ld("dx_hist_" + S.u.u, []).filter(function (r) {
        return !r.sample;
      })
    : [];
}


// Password hashing

async function hash(s) {
  try {
    var b = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(s)
    );

    return Array.from(
      new Uint8Array(b)
    ).map(function (x) {
      return x.toString(16).padStart(2, "0");
    }).join("");
  } catch (x) {
    return btoa(s);
  }
}


// Date formatting

function fmt(t) {
  return new Date(t).toLocaleDateString(
    undefined,
    {
      day: "numeric",
      month: "short"
    }
  );
}


// Severity band

function band(type, score, rec) {
  var b = Q[type].bands;

  for (var i = 0; i < b.length; i++) {
    if (score <= b[i][1]) {
      return {
        n: b[i][2],
        i: i,
        c: PAL[
          Math.round(
            i / (b.length - 1) * 4
          )
        ]
      };
    }
  }
}


// Latest assessment

function last(type) {
  return S.hist
    .filter(function (r) {
      return r.type == type;
    })
    .sort(function (a, b) {
      return b.t - a.t;
    })[0];
}


// ==========================================================
// 07. CHART & MINI SUMMARY
// ==========================================================

function chart() {
  var W = window.innerWidth < 600 ? 380 : 780;
  var H = 280;
  var L = 44;
  var R = 16;
  var T = 16;
  var B = 34;

  // One column per screening (depression and anxiety share it),
  // evenly spaced so screenings done close together do not overlap
  var keys = [];
  var groups = {};

  S.hist.slice().sort(function (a, b) {
    return a.t - b.t;
  }).forEach(function (r) {
    var g = r.g || r.id;

    if (!groups[g]) {
      groups[g] = { t: r.t };
      keys.push(g);
    }

    groups[g][r.type] = r.score;
  });

  keys = keys.slice(-8);

  if (keys.length < 2) {
    return '<p class="mu sm">Complete at least two assessments to see a trend.</p>';
  }

  var X = function (i) {
    return L + 14 + i / (keys.length - 1) * (W - L - R - 28);
  };

  var Y = function (s) {
    return H - B - s / 24 * (H - T - B);
  };

  var o =
    '<svg class="ch" viewBox="0 0 ' + W + ' ' + H +
    '" role="img" aria-label="Score trend over time"><defs>' +
    '<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">' +
    '<circle cx="2" cy="2" r="1.2" fill="#9aa3bb" opacity=".22"/></pattern>';

  ["phq9", "gad7"].forEach(function (k) {
    o +=
      '<linearGradient id="f-' + k + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" style="stop-color:' + Q[k].col + '" stop-opacity=".38"/>' +
      '<stop offset="1" style="stop-color:' + Q[k].col + '" stop-opacity=".03"/>' +
      '</linearGradient>';
  });

  o +=
    '</defs><rect x="' + L + '" y="' + T + '" width="' + (W - L - R) +
    '" height="' + (H - T - B) + '" fill="url(#dots)"/>';

  [0, 8, 16, 24].forEach(function (g) {
    o +=
      '<line class="gl" x1="' + L + '" x2="' + (W - R) +
      '" y1="' + Y(g) + '" y2="' + Y(g) + '"/>' +
      '<text class="ax" x="8" y="' + (Y(g) + 5) + '">' + g + '</text>';
  });

  keys.forEach(function (g, i) {
    if (keys.length > 5 && W < 600 && i % 2) return;

    o +=
      '<text class="ax" text-anchor="middle" x="' + X(i) +
      '" y="' + (H - 8) + '">' + fmt(groups[g].t) + '</text>';
  });

  var dots = "";

  ["phq9", "gad7"].forEach(function (k) {
    var pts = [];

    keys.forEach(function (g, i) {
      var s = groups[g][k];

      if (s === undefined) return;

      pts.push(X(i) + "," + Y(s));

      dots +=
        '<circle cx="' + X(i) + '" cy="' + Y(s) +
        '" r="6" fill="#fff" stroke-width="3.5" style="stroke:' + Q[k].col +
        ';filter:drop-shadow(0 0 6px ' + Q[k].col + ')"><title>' +
        Q[k].tool + ": " + s + " on " + fmt(groups[g].t) +
        '</title></circle>';
    });

    if (!pts.length) return;

    o +=
      '<polygon fill="url(#f-' + k + ')" points="' +
      pts[0].split(",")[0] + "," + Y(0) + " " +
      pts.join(" ") + " " +
      pts[pts.length - 1].split(",")[0] + "," + Y(0) + '"/>' +
      '<polyline fill="none" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" style="stroke:' +
      Q[k].col + ';filter:drop-shadow(0 0 6px ' + Q[k].col + ')" points="' +
      pts.join(" ") + '"/>' +

      // moving LCD lights on top of the line
      '<polyline class="led-blocks" points="' + pts.join(" ") + '"/>' +
      '<polyline class="led-run' + (k == "gad7" ? " late" : "") +
      '" pathLength="100" style="stroke:' + Q[k].col + '" points="' + pts.join(" ") + '"/>';
  });

  return o + dots + '</svg>';
}


function mini(type) {
  var r = last(type);
  var q = Q[type];

  if (!r) {
    return '<p class="mu sm">No assessment yet.</p>';
  }

  var b = band(type, r.score, r);

  return (
    '<div class="row" style="justify-content:space-between;margin:12px 0 6px">' +
    '<b>Latest: ' + r.score + '/' + q.max + '</b>' +
    '<span class="tag" style="--c:' +
    b.c + '">' + b.n + '</span>' +
    '</div>' +

    '<div class="bar' + (type == "gad7" ? " anx" : "") + '">' +
    '<i style="width:' +
    r.score / q.max * 100 +
    '%;background:' + q.col +
    '"></i></div>' +

    '<p class="mu sm" style="margin-top:6px">' +
    fmt(r.t) +
    (r.sample ? " · sample" : "") +
    '</p>'
  );
}


// ==========================================================
// 08. LANDING PAGE
// ==========================================================

function topNav(on) {
  var link = function (key, label, action) {
    return '<button class="tl' + (on == key ? " on" : "") + '" onclick="' + action + '">' + label + '</button>';
  };

  return (
    '<header class="top"><div class="wrap">' +

    '<button class="logo" onclick="go(\'landing\')">' +
    '<span class="mark">' + mk() + '</span><span class="name">Dep<b>Anx</b></span>' +
    '</button>' +

    '<nav aria-label="Main">' +
    link("landing", "Home", "go('landing')") +
    link("about", "About", "go('about')") +
    link("faq", "FAQ", "go('faq')") +
    '</nav>' +

    '<button class="btn gh login-btn" onclick="begin()">' +
    (S.u ? "Dashboard" : "Login / Register") +
    '</button>' +

    '</div></header>'
  );
}


function vLanding() {
  var card = function (cls, title, text) {
    return (
      '<div class="sym ' + cls + '">' +
      '<span class="num">8</span>' +
      '<div><h3>' + title + '</h3><p>' + text + '</p></div>' +
      '<div class="lcd" aria-hidden="true"><i></i></div>' +
      '</div>'
    );
  };

  var chip = function (ic, text) {
    return '<span class="chip">' + icon(ic) + text + '</span>';
  };

  // Flowing lines behind the disclaimer
  var waves = "";

  for (var i = 0; i < 9; i++) {
    waves +=
      '<path d="M0 ' + (70 + i * 7) +
      'C 240 ' + (i * 9) + ', 480 ' + (190 - i * 6) + ', 720 ' + (90 + i * 4) +
      'S 1200 ' + (10 + i * 10) + ', 1440 ' + (80 + i * 6) + '"/>';
  }

  return (
    '<div class="home">' +

    topNav("landing") +

    '<main class="wrap">' +

    '<div class="intro">' +

    '<div>' +
    '<h1>Understand how you have been <span class="feel">feeling</span>.</h1>' +

    '<p class="lead">' +
    'DepAnx is a quick preliminary screening for symptoms of depression and anxiety, using a short symptom questionnaire. It takes about three minutes and your answers stay in this browser.' +
    '</p>' +

    '<button class="btn big" onclick="begin()">Get Started &rarr;</button>' +

    '<div class="chips">' +
    chip("clock", "3-Minute Screening") +
    chip("lock", "Private &amp; Confidential") +
    chip("res", "Track Score Trends over time") +
    '</div>' +
    '</div>' +

    '<div class="stage">' +

    '<div class="crop">' +
    '<div class="brain">' +
    '<img src="' + HERO + '" alt="Glowing brain with a heart inside a sphere">' +
    '<canvas id="brainfx" width="900" height="668" aria-hidden="true"></canvas>' +
    '</div>' +
    '</div>' +

    card("dep", "Depression symptoms", "Eight questions about mood and interest") +
    card("anx", "Anxiety symptoms", "Eight questions about worry and body signs") +

    '</div>' +
    '</div>' +

    '<div class="warn note">' +
    icon("about") +
    '<p><b>Disclaimer:</b> DepAnx is an academic prototype that provides preliminary screening information only. It is not a medical diagnosis. If you are worried about your health, please speak with a qualified professional.</p>' +
    '</div>' +

    '</main>' +

    '<svg class="waves" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">' +
    waves +
    '</svg>' +

    '</div>'
  );
}


function vFaq() {
  var qa = [
    ["How long does the screening take?", "About three minutes. There are 16 questions, eight on depression symptoms and eight on anxiety symptoms."],
    ["Is this a diagnosis?", "No. It gives preliminary screening information only. Only a qualified professional can diagnose a mental health condition."],
    ["Where are my answers kept?", "In this browser only. There is no server. The administrator account on this device can see your name and scores."],
    ["What if I need help now?", "Talk to someone you trust or a doctor. In Malaysia, call Befrienders KL at 03-7627 2929. In immediate danger, call emergency services."]
  ];

  return (
    '<div style="max-width:760px">' +
    '<h1>Frequently asked questions</h1>' +
    qa.map(function (x) {
      return '<div class="card" style="margin-top:14px"><h3>' + x[0] + '</h3><p class="mu" style="margin:0">' + x[1] + '</p></div>';
    }).join("") +
    '</div>'
  );
}


// Logo

var LOGO =
  "data:image/png;base64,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";


function mk() {
  return '<img src="' + LOGO + '" width="36" height="36" alt="">';
}


// ==========================================================
// 09. USER DASHBOARD
// ==========================================================

function vDash() {
  var rows = S.hist.slice().sort(function (a, b) {
    return b.t - a.t;
  });

  return (
    '<div>' +

    '<h1>Welcome' +
    (S.u ? ", " + esc(S.u.name) : "") +
    '</h1>' +

    '<p class="mu">One screening covers both depression and anxiety. Results are preliminary screening information only.</p>' +

    '<div class="card" style="margin:18px 0">' +

    '<div class="row">' +
    '<span class="ico" style="background:var(--grad)">D+A</span>' +

    '<div>' +
    '<h3>Depression and Anxiety Assessment</h3>' +
    '<span class="mu sm">16 questions on depression and anxiety symptoms · about 3 minutes</span>' +
    '</div>' +
    '</div>' +

    '<div class="grid2">' +

    '<div>' +
    '<p class="mu sm" style="margin:14px 0 0">Depression</p>' +
    mini("phq9") +
    '</div>' +

    '<div>' +
    '<p class="mu sm" style="margin:14px 0 0">Anxiety</p>' +
    mini("gad7") +
    '</div>' +

    '</div>' +

    '<div class="row" style="margin-top:16px">' +
    '<button class="btn" onclick="startQ(\'both\')">Start assessment</button>' +
    '</div>' +

    '</div>' +

    '<div class="card" style="margin-bottom:16px">' +
    '<div class="row head">' +
    '<h2>' + icon("pulse") + 'Score trend</h2>' +
    '<div class="lg">' +
    '<span><b style="background:var(--dep);color:var(--dep)"></b>Depression</span>' +
    '<span><b style="background:var(--anx);color:var(--anx)"></b>Anxiety</span>' +
    '</div>' +
    '</div>' +
    chart() +
    '</div>' +

    '<div class="card" style="margin-bottom:16px">' +

    '<div class="row" style="justify-content:space-between">' +
    '<h2>Previous assessments</h2>' +
    '<button class="btn gh sm" onclick="clearH()">Clear history</button>' +
    '</div>' +

    (
      rows.length
        ? '<div class="ov"><table>' +
          '<tr><th>Date</th><th>Assessment</th><th>Score</th><th>Severity</th><th></th></tr>' +

          rows.map(function (r) {
            var b = band(r.type, r.score, r);

            return (
              '<tr>' +
              '<td>' + fmt(r.t) + '</td>' +
              '<td>' + Q[r.type].tool + '</td>' +
              '<td>' + r.score + '/' + Q[r.type].max + '</td>' +
              '<td><span class="tag" style="--c:' + b.c + '">' + b.n + '</span></td>' +
              '<td><button class="btn gh sm" onclick="view(' + r.id + ')">View</button></td>' +
              '</tr>'
            );
          }).join("") +

          '</table></div>'

        : '<p class="mu">No assessments saved yet. Start your first assessment above.</p>'
    ) +

    '</div>' +

    '<div class="card">' +
    '<h2>Mental health tips</h2>' +
    '<ul class="tips">' +
    TIPS.map(function (t) {
      return '<li>' + t + '</li>';
    }).join("") +
    '</ul>' +
    '</div>' +

    '</div>'
  );
}


// ==========================================================
// 10. QUIZ & ASSESSMENT
// ==========================================================

function qlist() {
  return Q.phq9.qs.map(function (t) {
    return {
      t: t,
      tool: "Part 1",
      title: "Depression"
    };
  }).concat(
    Q.gad7.qs.map(function (t) {
      return {
        t: t,
        tool: "Part 2",
        title: "Anxiety"
      };
    })
  );
}


function vQuiz() {
  var L = qlist();
  var n = L.length;
  var it = L[S.qi];
  var lastQ = S.qi == n - 1;
  var def = DEFS[SYMS.dep.concat(SYMS.anx)[S.qi]];

  var done =
    S.ans.filter(function (x) {
      return x !== undefined;
    }).length == n;

  return (
    '<div style="max-width:680px">' +

    '<p class="mu sm" style="margin:0">Depression and Anxiety Assessment</p>' +

    '<div class="card" style="margin-top:10px">' +

    '<div class="row" style="justify-content:space-between">' +
    '<b>Question ' + (S.qi + 1) + ' of ' + n + '</b>' +
    '</div>' +

    '<div class="bar" style="margin-top:10px" role="progressbar" aria-valuenow="' +
    (S.qi + 1) + '" aria-valuemax="' + n + '">' +

    '<i style="width:' +
    (S.qi + 1) / n * 100 +
    '%;background:var(--grad)"></i>' +

    '</div>' +

    '<p class="mu sm" style="margin:16px 0 0">' +
    'Over the last 2 weeks, how often have you been bothered by the following problems?<br>' +
    '(Select one to indicate your answer)' +
    '</p>' +

    '<div class="' + (S.anim ? "slide" : "") + '">' +

    '<div class="q">' + it.t + '</div>' +

    (def
      ? '<p class="def"><b>What is fidgeting?</b> ' + def + '</p>'
      : "") +

    '<div class="opts">' +

    CH.map(function (c, v) {
      return (
        '<button class="opt' +
        (S.ans[S.qi] === v ? " s" : "") +
        '" aria-pressed="' + (S.ans[S.qi] === v) +
        '" onclick="pick(' + v + ')">' +

        '<b>' + v + '</b>' +
        c +

        '</button>'
      );
    }).join("") +

    '</div>' +

    '</div>' +

    vActions(lastQ, done) +

    '<p class="mu sm hint">Tip: press keys 0 to 3 to answer.</p>' +

    '</div>' +

    // pop-up sits outside the card so it can cover the whole screen
    (S.ask == "submit" ? vSubmit() : S.ask ? vCancel() : "") +
    '</div>'
  );
}


// Buttons under each question

function vActions(lastQ, done) {
  return (
    '<div class="row actions">' +

    '<button class="btn cancel" onclick="askCancel()">Cancel</button>' +

    '<div class="row">' +

    (S.qi
      ? '<button class="btn gh" onclick="prev()">Previous</button>'
      : "") +

    (
      lastQ
        ? '<button class="btn" ' +
          (done ? "" : "disabled") +
          ' onclick="askSubmit()">Submit Assessment</button>'

        : '<button class="btn" ' +
          (S.ans[S.qi] === undefined ? "disabled" : "") +
          ' onclick="next()">Next</button>'
    ) +

    '</div>' +
    '</div>'
  );
}


// Cancel confirmation

function vCancel() {
  var risk = S.ans[6] > 0 || S.ans[7] > 0;

  return (
    '<div class="overlay" onclick="if (event.target === this) keepGoing()">' +
    '<div class="popup" role="alertdialog" aria-modal="true" aria-labelledby="pt">' +
    '<h2 id="pt">Cancel this assessment?</h2>' +
    '<p class="mu">Your answers will not be saved.</p>' +

    (risk
      ? '<p class="warn">You matter. If you are having thoughts of ending your life or harming yourself, please talk to someone now. In Malaysia, call Befrienders KL at 03-7627 2929. In immediate danger, call emergency services.</p>'
      : "") +

    '<div class="row">' +
    '<button class="btn gh" id="keep" onclick="keepGoing()">Continue assessment</button>' +
    '<button class="btn cancel" onclick="cancelQ()">Yes, cancel</button>' +
    '</div>' +
    '</div>' +
    '</div>'
  );
}


// Submit confirmation pop-up

function vSubmit() {
  return (
    '<div class="overlay" onclick="if (event.target === this) keepGoing()">' +
    '<div class="popup" role="alertdialog" aria-modal="true" aria-labelledby="pt">' +
    '<h2 id="pt">Submit your assessment?</h2>' +
    '<p class="mu">You have answered all ' + qlist().length + ' questions.</p>' +
    '<div class="row">' +
    '<button class="btn gh" onclick="keepGoing()">Check answers</button>' +
    '<button class="btn" id="send" onclick="submit()">Yes, submit</button>' +
    '</div>' +
    '</div>' +
    '</div>'
  );
}


function askSubmit() {
  S.ask = "submit";
  render();

  document.getElementById("send").focus();
}


function askCancel() {
  S.ask = true;
  render();

  document.getElementById("keep").focus();
}


function keepGoing() {
  S.ask = false;
  render();
}


function cancelQ() {
  S.ask = false;
  S.ans = [];
  S.qi = 0;
  go("dash");
}


// Toggle answer summary visibility

function toggleSum(b) {
  var box = b.nextElementSibling;
  var open = box.hidden;

  box.hidden = !open;
  b.textContent = open
    ? "Hide answer summary"
    : "View answer summary";
  b.setAttribute("aria-expanded", open ? "true" : "false");
}


// ==========================================================
// 11. RESULT DISPLAY
// ==========================================================

function resBlock(r, X) {
  var q = Q[r.type];

  var d = X[
    r.type == "phq9"
      ? "dep"
      : "anx"
  ];

  var i = Math.max(
    0,
    q.bands.map(function (x) {
      return x[2];
    }).indexOf(d.sev)
  );

  var col = PAL[Math.round(i / (q.bands.length - 1) * 4)];

  var off = 327 * (1 - r.score / q.max);
  var tot = q.max + 1;


  // Severity scale

  var seg = q.bands.map(function (x, j) {
    return (
      '<i style="width:' +
      (x[1] - x[0] + 1) / tot * 100 +
      '%;background:' +
      PAL[Math.round(j / (q.bands.length - 1) * 4)] +
      '"></i>'
    );
  }).join("");

  var lbl = q.bands.map(function (x) {
    return (
      '<span style="width:' +
      (x[1] - x[0] + 1) / tot * 100 +
      '%">' +
      x[2] +
      '</span>'
    );
  }).join("");

  var scale =
    '<div class="scale">' +
    seg +
    '<em style="left:' +
    (r.score + .5) / tot * 100 +
    '%"></em></div>' +
    '<div class="sl">' +
    lbl +
    '</div>';


  // Symptom category table

  var ct =
    '<div class="ov" style="margin-top:14px">' +
    '<table>' +
    '<tr><th>Symptom category</th><th>Score</th><th>Indicated</th></tr>' +

    d.cats.map(function (c) {
      return (
        '<tr>' +
        '<td>' + c.n + '</td>' +
        '<td>' + c.s + '/6</td>' +
        '<td>' + (c.on ? "Yes" : "No") + '</td>' +
        '</tr>'
      );
    }).join("") +

    '</table></div>';


  // Answer summary

  var sum = r.ans
    ? '<div class="card" style="margin-top:12px">' +
      '<button class="btn sm" aria-expanded="false" onclick="toggleSum(this)">View answer summary</button>' +
      '<div class="sum" hidden style="margin-top:12px">' +

      q.qs.map(function (t, j) {
        return (
          '<div>' +
          '<span>' + (j + 1) + '. ' + t + '</span>' +
          '<b>' + CH[r.ans[j]] + ' (' + r.ans[j] + ')</b>' +
          '</div>'
        );
      }).join("") +

      '</div></div>'
    : "";


  // Safety message

  var flag =
    r.type == "phq9" &&
    r.ans &&
    (r.ans[6] > 0 || r.ans[7] > 0)

      ? '<div class="warn" style="margin-top:12px">' +
        '<b>You matter.</b> You indicated thoughts of ending your life or harming yourself. Please contact someone you trust, a doctor or a crisis line now. In Malaysia, call Befrienders KL at 03-7627 2929. In immediate danger, call emergency services.' +
        '</div>'

      : "";


  // Final result block

  return (
    '<div style="margin-top:22px">' +

    '<h2>' + q.title + '</h2>' +

    '<div class="card">' +

    '<div class="res">' +

    '<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="Score ' +
    r.score + ' of ' + q.max + '">' +

    '<circle class="rt" cx="60" cy="60" r="52"/>' +

    '<circle class="rg" cx="60" cy="60" r="52" transform="rotate(-90 60 60)" style="stroke:' +
    col + ';stroke-dashoffset:' + off + '"/>' +

    '<text class="rn" x="60" y="64" text-anchor="middle">' +
    r.score +
    '</text>' +

    '<text class="rs" x="60" y="80" text-anchor="middle">out of ' +
    q.max +
    '</text>' +

    '</svg>' +

    '<div>' +

    '<span class="tag" style="--c:' +
    col +
    '">' +
    d.sev +
    '</span>' +

    '<h3 style="margin-top:8px">Total score: ' +
    r.score +
    ' out of ' +
    q.max +
    '</h3>' +

    '<p class="mu">' +

    REC[d.sev] +

    '</p>' +

    '</div>' +

    '</div>' +

    scale +
    ct +

    '</div>' +

    flag +
    sum +

    '</div>'
  );
}


// ==========================================================
// 12. RESULTS PAGE
// ==========================================================

function vResult() {
  var R = S.rec && S.rec.both
    ? S.rec.both
    : null;

  if (!R) {
    var l = S.hist.slice().sort(function (a, b) {
      return b.t - a.t;
    })[0];

    if (l) {
      R = l.g
        ? S.hist.filter(function (x) {
            return x.g == l.g;
          })
        : [l];
    }
  }

  if (!R || !R.length) {
    return (
      '<div>' +
      '<h1>Results</h1>' +

      '<div class="card">' +
      '<p class="mu">No results yet. Complete the assessment to see your scores here.</p>' +

      '<button class="btn" onclick="startQ(\'both\')">Start assessment</button>' +

      '</div>' +
      '</div>'
    );
  }

  R = R.slice().sort(function (a, b) {
    return a.type < b.type
      ? 1
      : -1;
  });

  var A = function (t) {
    var x = R.filter(function (r) {
      return r.type == t;
    })[0];

    return x && x.ans
      ? x.ans
      : [0, 0, 0, 0, 0, 0, 0, 0];
  };

  var X = run(
    A("phq9"),
    A("gad7")
  );


  return (
    '<div style="max-width:760px">' +

    '<p class="mu sm" style="margin:0">Preliminary screening result · ' +
    fmt(R[0].t) +
    '</p>' +

    '<h1>Your results</h1>' +

    '<div class="card" style="margin-top:14px">' +

    '<span class="mu sm">Screening classification</span>' +

    '<h2 style="font-size:1.5rem;margin:4px 0 0">' +
    (X.dep.sev == "Minimal" && X.anx.sev == "Minimal"
      ? "Both anxiety and depression are minimal"
      : X.cls) +
    '</h2>' +

    '</div>' +

    R.map(function (r) {
      return resBlock(r, X);
    }).join("") +

    '<div class="warn" style="margin-top:22px">' +
    'This is preliminary screening information, not a medical diagnosis. Only a qualified professional can diagnose a mental health condition.' +
    '</div>' +

    '<div class="row" style="margin-top:16px">' +

    '<button class="btn" onclick="go(\'dash\')">Back to dashboard</button>' +

    '<button class="btn gh" onclick="startQ(\'both\')">Retake assessment</button>' +

    '</div>' +

    '</div>'
  );
}


// ==========================================================
// 13. ABOUT PAGE
// ==========================================================

function vAbout() {
  return (
    '<div style="max-width:760px">' +

    '<h1>About DepAnx</h1>' +

    '<p class="mu">' +
    'DepAnx is an academic prototype that shows how a preliminary mental health screening system could look and work. It is a frontend demonstration only: there is no server and nothing leaves your browser.' +
    '</p>' +

    '<div class="grid2" style="margin:16px 0">' +

    '<div class="card">' +
    '<h3>Depression</h3>' +
    '<p class="mu sm">Marked by low mood, loss of interest, low energy, and changes in sleep or appetite that last for weeks. DepAnx checks four depression symptom categories.</p>' +
    '</div>' +

    '<div class="card">' +
    '<h3>Anxiety</h3>' +
    '<p class="mu sm">Marked by persistent worry, tension, restlessness and fear that feel hard to control. DepAnx checks four anxiety symptom categories.</p>' +
    '</div>' +

    '</div>' +

    '<div class="card" style="margin-bottom:16px">' +

    '<h3>How they differ</h3>' +

    '<p class="mu sm" style="margin:0">' +
    'Depression mostly pulls mood and motivation down, while anxiety mostly raises worry and alertness. They often occur together, which is why DepAnx screens for both.' +
    '</p>' +

    '</div>' +

    '<div class="warn">' +

    '<b>Screening disclaimers</b><br>' +

    'Results are preliminary screening information, not a diagnosis or treatment advice. A symptom category counts as indicated when its two questions score 3 or more combined. If you are struggling, please contact a doctor, counsellor or crisis line. In Malaysia, Befrienders KL is available at 03-7627 2929.' +

    '</div>' +

    '</div>'
  );
}


// ==========================================================
// 14. LOGIN & REGISTRATION
// ==========================================================

var HERO =
  "data:image/jpeg;base64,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";


function vLogin() {
  var r = S.mode == "register";

  var feat = [
    ["clock", "Quick Assessment", "16 questions, about 3 minutes"],
    ["trend", "Score Trends", "Track your emotional patterns over time"],
    ["shield", "Confidential &amp; Private", "Preliminary screening insights"]
  ];

  var field = function (id, label, ic, type, ph, auto, extra) {
    return (
      '<label class="f" for="' + id + '">' + label + '</label>' +
      '<div class="field">' + icon(ic) +
      '<input class="t" id="' + id + '" type="' + type +
      '" placeholder="' + ph + '" autocomplete="' + auto + '"' + (extra || "") + '>' +
      '</div>'
    );
  };

  return (
    '<div class="login">' +

    '<button type="button" class="btn gh sm back" onclick="go(\'landing\')">&larr; Back</button>' +

    '<section class="show">' +

    '<div class="brain">' +
    '<img src="' + HERO + '" alt="DepAnx Healthcare Platform: glowing brain with a heart and a heartbeat line">' +
    '<canvas id="brainfx" width="900" height="668" aria-hidden="true"></canvas>' +
    '</div>' +

    '<h1>Understanding your mind,<br>step by step.</h1>' +
    '<p class="mu">A private, evidence-based preliminary screening platform for depression and anxiety.</p>' +

    '<div class="feats">' +
    feat.map(function (f) {
      return (
        '<div class="feat">' +
        '<span>' + icon(f[0]) + '</span>' +
        '<div><b>' + f[1] + '</b><small>' + f[2] + '</small></div>' +
        '</div>'
      );
    }).join("") +
    '</div>' +

    '</section>' +

    '<section class="side">' +

    '<div class="auth card">' +

    '<button class="logo" onclick="go(\'landing\')" aria-label="Back to start">' +
    '<span class="mark">' + mk() + '</span><span class="name">Dep<b>Anx</b></span>' +
    '</button>' +

    '<h2 style="margin-top:18px">' +
    (r ? "Create your account" : "Welcome back") +
    '</h2>' +

    '<p class="mu sm">' +
    (r
      ? "Register to save your screening results on this device."
      : "Log in to continue your screening") +
    '</p>' +

    '<div class="tabs">' +
    '<button type="button" class="' + (r ? "" : "on") + '" onclick="setMode(0)">Log in</button>' +
    '<button type="button" class="' + (r ? "on" : "") + '" onclick="setMode(1)">Register</button>' +
    '</div>' +

    '<form onsubmit="auth();return false">' +

    (r ? field("ln", "Full name", "user", "text", "Enter your full name", "name") : "") +

    field("lu", "Username", "user", "text", "Enter your username", "username", ' autocapitalize="none"') +

    field("lp", "Password", "lock", "password", "Enter your password",
      r ? "new-password" : "current-password") +

    (r
      ? ""
      : '<button type="button" class="link" onclick="forgot()">Forgot password?</button>') +

    '<div class="err" id="er" role="alert"></div>' +

    '<button class="btn" style="width:100%" type="submit">' +
    (r ? "Create account" : "Log in") +
    '</button>' +

    '</form>' +

    '<p class="mu sm" style="margin:14px 0 0">' +
    'Demo admin account: admin / admin123. Accounts are stored in this browser only, so this prototype is not secure authentication.' +
    '</p>' +

    '</div>' +
    '</section>' +
    '</div>'
  );
}


function forgot() {
  fail("This prototype cannot recover passwords. Please register a new account.");
}


// ==========================================================
// BRAIN ANIMATION (login page)
// Redraws only the brain area of the artwork. Every movement
// repeats within LOOP seconds, so the animation is seamless.
// ==========================================================

var LOOP = 8;

// Brain and heart positions on the 900 x 668 artwork
var BR = { x: 444, y: 258, rx: 150, ry: 126 };
var HT = { x: 449, y: 265, r: 82 };

// Neural light paths: start, bend, end, trips per loop, delay, colour
var NERVES = [
  [[318, 262], [345, 170], [440, 165], 2, 0.00, [60, 235, 255]],
  [[440, 162], [545, 160], [568, 250], 2, 0.45, [215, 110, 255]],
  [[330, 290], [380, 225], [430, 215], 3, 0.20, [215, 110, 255]],
  [[470, 210], [520, 190], [560, 285], 3, 0.70, [60, 235, 255]],
  [[355, 215], [420, 250], [390, 325], 2, 0.60, [60, 235, 255]],
  [[560, 300], [500, 355], [405, 325], 2, 0.10, [215, 110, 255]]
];


function startBrain() {
  var cv = document.getElementById("brainfx");

  if (!cv || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  var img = new Image();

  img.onload = function () {
    var x0 = BR.x - BR.rx;
    var y0 = BR.y - BR.ry;
    var w = BR.rx * 2;
    var h = BR.ry * 2;

    var off = document.createElement("canvas");
    off.width = 900;
    off.height = 668;

    var oc = off.getContext("2d", { willReadFrequently: true });
    oc.drawImage(img, 0, 0, 900, 668);

    var src, ctx, out;

    try {
      src = oc.getImageData(x0, y0, w, h).data;
      ctx = cv.getContext("2d");
      out = ctx.createImageData(w, h);
    } catch (e) {
      return; // the still picture stays visible
    }

    var last = 0;

    function frame(ms) {
      // stop when the user leaves the login page
      if (!cv.isConnected) return;

      requestAnimationFrame(frame);

      // about 30 frames per second is enough
      if (ms - last < 32) return;
      last = ms;

      var t = (ms / 1000) % LOOP;
      var a = t / LOOP * Math.PI * 2;
      var turn = Math.sin(a);
      var nod = Math.sin(a * 2);

      // double heartbeat, five times per loop
      var p = (t % 1.6) / 1.6;
      var beat =
        Math.exp(-Math.pow((p - 0.12) / 0.07, 2)) +
        0.6 * Math.exp(-Math.pow((p - 0.34) / 0.08, 2));

      var d = out.data;

      for (var j = 0; j < h; j++) {
        var v = (j - BR.ry) / BR.ry;

        for (var i = 0; i < w; i++) {
          var u = (i - BR.rx) / BR.rx;
          var q = 1 - u * u - v * v;
          var o = (j * w + i) * 4;

          if (q <= 0) {
            d[o + 3] = 0;
            continue;
          }

          // surface depth: the middle moves most, the edge not at all
          var z = q * (2 - q);

          var sx = i - z * (9 * turn + 1.6 * Math.sin(a * 3 + v * 5));
          var sy = j - z * (2.5 * nod + 1.4 * Math.sin(a * 2 + u * 6));

          // heartbeat: enlarge the pixels around the heart
          var hx = i + x0 - HT.x;
          var hy = j + y0 - HT.y;
          var hd = (hx * hx + hy * hy) / (HT.r * HT.r);
          var near = 0;

          if (hd < 1) {
            near = (1 - hd) * (1 - hd);
            sx -= hx * 0.11 * beat * near;
            sy -= hy * 0.11 * beat * near;
          }

          // smooth (bilinear) sampling
          var fx = Math.max(0, Math.min(w - 1.001, sx));
          var fy = Math.max(0, Math.min(h - 1.001, sy));
          var ix = fx | 0;
          var iy = fy | 0;
          var ax = fx - ix;
          var ay = fy - iy;
          var s = (iy * w + ix) * 4;
          var glow = 1 + 0.22 * beat * near;

          for (var c = 0; c < 3; c++) {
            d[o + c] = (
              (src[s + c] * (1 - ax) + src[s + 4 + c] * ax) * (1 - ay) +
              (src[s + w * 4 + c] * (1 - ax) + src[s + w * 4 + 4 + c] * ax) * ay
            ) * glow;
          }

          d[o + 3] = 255 * Math.min(1, q * 6);
        }
      }

      ctx.clearRect(0, 0, 900, 668);
      ctx.putImageData(out, x0, y0);
      drawNerves(ctx, t, turn);
    }

    requestAnimationFrame(frame);
  };

  img.src = HERO;
}


function drawNerves(ctx, t, turn) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  NERVES.forEach(function (n) {
    var head = (t / LOOP * n[3] + n[4]) % 1;
    var fade = Math.sin(head * Math.PI);

    // a short trail of soft dots behind each light
    for (var k = 0; k < 12; k++) {
      var s = head - k * 0.018;

      if (s < 0) break;

      var m = 1 - s;
      var x = m * m * n[0][0] + 2 * m * s * n[1][0] + s * s * n[2][0] + 6 * turn;
      var y = m * m * n[0][1] + 2 * m * s * n[1][1] + s * s * n[2][1];
      var r = 9 - k * 0.55;
      var col = "rgba(" + n[5].join(",") + ",";
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);

      g.addColorStop(0, col + (0.6 * fade * (1 - k / 12)) + ")");
      g.addColorStop(1, col + "0)");

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.restore();
}


// Error message

function fail(m) {
  document.getElementById("er").textContent = m;
}


// Switch login/register

function setMode(m) {
  S.mode = m ? "register" : "login";
  render();
}


// Authentication

async function auth() {
  var r = S.mode == "register";

  var u = document.getElementById("lu").value
    .trim()
    .toLowerCase();

  var p = document.getElementById("lp").value;

  var n = r
    ? document.getElementById("ln").value.trim()
    : "";

  var U = ld("dx_users", []);

  if (!u || !p || (r && !n)) {
    return fail("Please fill in every field.");
  }

  var h = await hash(p);

  if (r) {
    if (U.some(function (x) {
      return x.u == u;
    })) {
      return fail("That username is already taken.");
    }

    if (p.length < 6) {
      return fail("Use at least 6 characters for the password.");
    }

    U.push({
      u: u,
      name: n,
      h: h,
      role: "user"
    });

    sv("dx_users", U);
    sv("dx_hist_" + u, seed);

    S.u = {
      u: u,
      name: n,
      role: "user"
    };

  } else {
    var m = U.filter(function (x) {
      return x.u == u && x.h == h;
    })[0];

    if (!m) {
      return fail("Wrong username or password.");
    }

    S.u = {
      u: m.u,
      name: m.name,
      role: m.role
    };
  }

  sv("dx_session", S.u);

  loadH();

  S.v = S.u.role == "admin"
    ? "admin"
    : "dash";

  render();
}


// Logout

function logout() {
  S.u = null;

  sv("dx_session", null);

  S.hist = [];
  S.rec = null;
  S.v = "landing";

  render();
}


// ==========================================================
// 15. ADMIN DASHBOARD
// ==========================================================


// Collect records

function allRecs() {
  var o = [];

  ld("dx_users", []).forEach(function (u) {
    if (u.role != "user") return;

    ld("dx_hist_" + u.u, []).forEach(function (r) {
      if (!r.sample) {
        o.push({
          id: r.id,
          type: r.type,
          score: r.score,
          t: r.t,
          u: u.u,
          name: u.name
        });
      }
    });
  });

  return o.sort(function (a, b) {
    return b.t - a.t;
  });
}


// Delete record

function delRec(i) {
  var r = window.AR[i];

  sv(
    "dx_hist_" + r.u,

    ld("dx_hist_" + r.u, []).filter(function (x) {
      return x.id != r.id;
    })
  );

  render();
}


// Admin dashboard

function vAdmin() {
  var U = ld("dx_users", []).filter(function (x) {
    return x.role == "user";
  });

  var R = allRecs();

  window.AR = R;


  // Average score

  var av = function (k) {
    var a = R.filter(function (r) {
      return r.type == k;
    });

    return a.length
      ? (
          a.reduce(function (s, r) {
            return s + r.score;
          }, 0) / a.length
        ).toFixed(1)
      : "–";
  };


  // Statistics

  var st = [
    ["Registered users", U.length],
    ["Assessments", R.length],
    ["Average depression score", av("phq9")],
    ["Average anxiety score", av("gad7")]
  ];


  // Severity distribution

  var dist = ["phq9", "gad7"].map(function (k) {
    var q = Q[k];

    var tot = R.filter(function (r) {
      return r.type == k;
    });

    return (
      '<div class="card">' +

      '<h3>' + q.tool + ' severity</h3>' +

      q.bands.map(function (b, i) {
        var c = tot.filter(function (r) {
          return band(k, r.score).i == i;
        }).length;

        return (
          '<div class="row" style="margin-top:10px;flex-wrap:nowrap">' +

          '<span class="sm" style="width:120px;flex:none">' +
          b[2] +
          '</span>' +

          '<div class="bar" style="flex:1">' +

          '<i style="width:' +
          (tot.length ? c / tot.length * 100 : 0) +
          '%;background:' +
          PAL[Math.round(i / (q.bands.length - 1) * 4)] +
          '"></i>' +

          '</div>' +

          '<b class="sm" style="width:22px;text-align:right">' +
          c +
          '</b>' +

          '</div>'
        );
      }).join("") +

      '</div>'
    );
  }).join("");


  // Assessment table

  var tb = R.length
    ? '<div class="ov"><table>' +

      '<tr>' +
      '<th>User</th>' +
      '<th>Date</th>' +
      '<th>Assessment</th>' +
      '<th>Score</th>' +
      '<th>Severity</th>' +
      '<th></th>' +
      '</tr>' +

      R.map(function (r, i) {
        var b = band(r.type, r.score, r);

        return (
          '<tr>' +

          '<td>' + esc(r.name) + '</td>' +
          '<td>' + fmt(r.t) + '</td>' +
          '<td>' + Q[r.type].tool + '</td>' +
          '<td>' + r.score + '/' + Q[r.type].max + '</td>' +

          '<td><span class="tag" style="--c:' +
          b.c +
          '">' +
          b.n +
          '</span></td>' +

          '<td><button class="btn gh sm" onclick="delRec(' +
          i +
          ')">Delete</button></td>' +

          '</tr>'
        );
      }).join("") +

      '</table></div>'

    : '<p class="mu">No assessments yet. Register a user account and complete a screening.</p>';


  // User table

  var ut = U.length
    ? '<div class="ov"><table>' +

      '<tr>' +
      '<th>Name</th>' +
      '<th>Username</th>' +
      '<th>Assessments</th>' +
      '</tr>' +

      U.map(function (x) {
        return (
          '<tr>' +

          '<td>' + esc(x.name) + '</td>' +
          '<td>' + esc(x.u) + '</td>' +

          '<td>' +
          R.filter(function (r) {
            return r.u == x.u;
          }).length +
          '</td>' +

          '</tr>'
        );
      }).join("") +

      '</table></div>'

    : '<p class="mu">No registered users yet.</p>';


  // Admin interface

  return (
    '<div>' +

    '<h1>Admin dashboard</h1>' +

    '<p class="mu">' +
    'Screenings completed by registered users in this browser. Sample records are excluded. Results are preliminary screening information only.' +
    '</p>' +

    '<div class="stats" style="margin:16px 0">' +

    st.map(function (s) {
      return (
        '<div class="card stat">' +
        '<b>' + s[1] + '</b>' +
        '<span>' + s[0] + '</span>' +
        '</div>'
      );
    }).join("") +

    '</div>' +

    '<div class="grid2">' +
    dist +
    '</div>' +

    '<div class="card" style="margin:16px 0">' +
    '<h2>All assessments</h2>' +
    tb +
    '</div>' +

    '<div class="card">' +
    '<h2>Registered users</h2>' +
    ut +
    '</div>' +

    '</div>'
  );
}


// ==========================================================
// 16. NAVIGATION & RENDERING
// ==========================================================

var ICONS = {
  dash: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  both: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/>',
  res: '<path d="M5 20v-7M12 20V4M19 20v-11"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  login: '<path d="M14 4h5v16h-5M10 8l4 4-4 4M14 12H4"/>',
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>'
};

ICONS.admin = ICONS.dash;


function icon(k) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    ICONS[k] + '</svg>';
}


function nav() {
  var it = !S.u

    ? [
        ["login", "Log in"],
        ["about", "About"]
      ]

    : S.u.role == "admin"

      ? [
          ["admin", "Dashboard"],
          ["about", "About"],
          ["out", "Log out"]
        ]

      : [
          ["dash", "Dashboard"],
          ["both", "Assessment"],
          ["res", "Results"],
          ["about", "About"],
          ["out", "Log out"]
        ];

  return (
    '<nav class="nav" aria-label="Main">' +

    '<button class="logo" onclick="go(\'landing\')">' +
    '<span class="mark">' + mk() + '</span><span class="name">Dep<b>Anx</b></span>' +
    '</button>' +

    it.map(function (i) {
      var on =
        i[0] == S.v ||
        (S.v == "quiz" && i[0] == S.type);

      return (
        '<button class="i' +
        (on ? " on" : "") +
        '" onclick="' +

        (
          i[0] == "both"
            ? "startQ('" + i[0] + "')"
            : "go('" + i[0] + "')"
        ) +

        '">' +
        icon(i[0]) +
        i[1] +
        '</button>'
      );
    }).join("") +

    '<div class="foot">' +

    (S.u
      ? '<b>' + esc(S.u.name) + '</b> (' + S.u.role + ')<br>'
      : "") +

    'Academic prototype.' +

    '</div>' +

    '</nav>'
  );
}


// Render application

var shown = "";

function render() {
  var app = document.getElementById("app");

  var screen = S.v + (S.v == "quiz" ? S.qi : "");
  S.anim = screen != shown;
  shown = screen;

  if (
    !S.u &&
    ["dash", "admin", "quiz", "res"].indexOf(S.v) > -1
  ) {
    S.v = "login";
  }

  if (S.v == "login") {
    app.innerHTML = vLogin();
    startBrain();
    return;
  }

  if (S.v == "landing") {
    app.innerHTML = vLanding();
    startBrain();
    return;
  }

  // Visitors see About and FAQ under the same top bar as Home
  if (!S.u && (S.v == "about" || S.v == "faq")) {
    app.innerHTML =
      topNav(S.v) +
      '<main class="wrap page">' + (S.v == "faq" ? vFaq() : vAbout()) + '</main>';
    return;
  }

  var b =
    S.v == "admin"
      ? vAdmin()
      : S.v == "dash"
        ? vDash()
        : S.v == "quiz"
          ? vQuiz()
          : S.v == "res"
            ? vResult()
            : S.v == "faq"
              ? vFaq()
              : vAbout();

  app.innerHTML =
    nav() +
    '<div class="main' + (S.anim && S.v != "quiz" ? " slide" : "") + '">' +
    b +
    '</div>';

  if (S.anim) window.scrollTo(0, 0);
}


// Navigation

function go(v) {
  if (v == "out") {
    return logout();
  }

  if (v == "res") {
    S.rec = null;
  }

  if (v == "dash" && S.u && S.u.role == "admin") {
    v = "admin";
  }

  S.v = v;

  render();
}


// ==========================================================
// 17. ASSESSMENT FLOW
// ==========================================================


// Begin

function begin() {
  S.u
    ? go("dash")
    : go("login");
}


// Start quiz

function startQ(t) {
  S.type = t;
  S.qi = 0;
  S.ans = [];
  S.ask = false;
  S.v = "quiz";

  render();
}


// Select answer

function pick(v) {
  S.ans[S.qi] = v;

  render();

  var el = document.querySelector(".opt.s");
  if (el) el.focus({ preventScroll: true });
}


// Next question

function next() {
  S.ask = false;
  S.qi++;

  render();
}


// Previous question

function prev() {
  if (S.qi) {
    S.ask = false;
    S.qi--;
    render();
  } else {
    go("dash");
  }
}


// Sum answers

function sumA(a) {
  return a.reduce(function (x, y) {
    return x + y;
  }, 0);
}


// Submit assessment

function submit() {
  S.ask = false;

  var t = Date.now();
  var a = S.ans;

  var X = run(
    a.slice(0, 8),
    a.slice(8)
  );

  var p = {
    id: t,
    g: t,
    type: "phq9",
    score: sumA(a.slice(0, 8)),
    on: X.dep.on,
    t: t,
    ans: a.slice(0, 8)
  };

  var g = {
    id: t + 1,
    g: t,
    type: "gad7",
    score: sumA(a.slice(8)),
    on: X.anx.on,
    t: t,
    ans: a.slice(8)
  };

  S.hist.push(p, g);

  sv(
    "dx_hist_" + S.u.u,
    S.hist
  );

  S.rec = {
    both: [p, g]
  };

  S.v = "res";

  render();
}


// View previous result

function view(id) {
  var r = S.hist.filter(function (x) {
    return x.id == id;
  })[0];

  S.rec = {
    both: r.g
      ? S.hist.filter(function (x) {
          return x.g == r.g;
        })
      : [r]
  };

  S.v = "res";

  render();
}


// Clear assessment history

function clearH() {
  S.hist = [];

  sv(
    "dx_hist_" + S.u.u,
    []
  );

  render();
}


// Keyboard answering: keys 0-3

document.addEventListener("keydown", function (e) {
  if (S.v == "quiz" && S.ask && e.key == "Escape") return keepGoing();

  if (S.v != "quiz" || S.ask || e.ctrlKey || e.metaKey || e.altKey) return;

  if (/^[0-3]$/.test(e.key)) pick(Number(e.key));
});


// ==========================================================
// 18. INITIALIZATION
// ==========================================================

loadH();

(async function () {
  var U = ld("dx_users", []);

  if (!U.some(function (x) {
    return x.role == "admin";
  })) {
    U.push({
      u: "admin",
      name: "Administrator",
      h: await hash("admin123"),
      role: "admin"
    });

    sv("dx_users", U);
  }

  if (S.u) {
    S.v = S.u.role == "admin"
      ? "admin"
      : "dash";
  }

  render();
})();